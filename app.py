import os, hmac, hashlib, json, time, re
import urllib.request
from contextlib import closing
from urllib.parse import parse_qsl
import psycopg2
from flask import Flask, request, jsonify, abort, send_file

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 20_000
TOKEN = os.environ["BOT_TOKEN"]
DB = os.environ["DATABASE_URL"]


def query(sql, args=()):
    with closing(psycopg2.connect(DB)) as conn, conn, conn.cursor() as cur:
        cur.execute(sql, args)
        return cur.fetchone() if cur.description else None


query("CREATE TABLE IF NOT EXISTS save (id BIGINT PRIMARY KEY, data JSONB)")


def telegram_user_id():
    """Validate Telegram Web App initData and return the authenticated user id."""
    fields = dict(parse_qsl(request.headers.get("X-Init-Data", ""), keep_blank_values=True))
    supplied_hash = fields.pop("hash", "")
    if not supplied_hash:
        abort(403)
    data_check = "\n".join(f"{key}={value}" for key, value in sorted(fields.items()))
    secret = hmac.new(b"WebAppData", TOKEN.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, data_check.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(supplied_hash, expected):
        abort(403)
    try:
        auth_date = int(fields.get("auth_date", "0"))
        user_id = int(json.loads(fields.get("user", "{}"))["id"])
    except (ValueError, KeyError, TypeError, json.JSONDecodeError):
        abort(403)
    if user_id <= 0 or time.time() - auth_date > 86400 or auth_date > time.time() + 60:
        abort(403)
    owner = os.environ.get("OWNER_ID")
    if owner and user_id != int(owner):
        abort(403)
    return user_id


@app.get("/")
def index():
    response = send_file(os.path.join(app.root_path, "index.html"))
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return response


@app.get("/game.js")
def js():
    response = send_file(os.path.join(app.root_path, "game.js"))
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return response


@app.get("/<any(player,girl1,girl2,girl3,girl4,girl5,girl6):name>.glb")
def model(name):
    path = os.path.join(app.root_path, name + ".glb")
    if not os.path.isfile(path):
        abort(404)
    return send_file(path, mimetype="model/gltf-binary")


@app.route("/api/save", methods=["GET", "POST"])
def save():
    user_id = telegram_user_id()
    if request.method == "POST":
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            abort(400)
        query("INSERT INTO save VALUES (%s,%s) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data",
              (user_id, json.dumps(data)))
        return jsonify(ok=True)
    row = query("SELECT data FROM save WHERE id=%s", (user_id,))
    return jsonify(row[0] if row else None)


# Персонажи: все взрослые. Возраст и характер задаёт сервер, а не клиент.
GIRLS = {"Алиса": (24, "дерзкая, любит уверенных"), "Марина": (29, "спокойная, работает в клинике"),
         "Вика": (26, "весёлая, выступает со стендапом"), "Диана": (31, "сдержанная, владеет галереей"),
         "Соня": (23, "мечтательная, пишет стихи"), "Кира": (28, "спортивная, открывает свой зал")}
GIRLS.update({n: (22 + i, "посетительница ночного клуба с живым характером") for i, n in
              enumerate(["Лера", "Ника", "Ева", "Мила", "Яна", "Злата", "Арина", "Кристина"])})


@app.post("/api/chat")
def chat():
    user_id = telegram_user_id()
    owner = os.environ.get("OWNER_ID")
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not owner or not key:  # платный ключ доступен только владельцу
        abort(503)
    if user_id != int(owner):
        abort(403)
    try:
        data = request.get_json()
        name, love = data["name"], int(data["love"])
        age, trait = GIRLS[name]
        history = [{"role": "assistant" if m["role"] == "assistant" else "user",
                    "content": str(m["content"])[:600]} for m in data["history"][-9:]]
        while history and history[0]["role"] != "user":
            history.pop(0)
    except (KeyError, ValueError, TypeError):
        abort(400)
    system = (f"Ты играешь {name}, взрослую женщину {age} лет в игре о ночном городе. Характер: {trait}. "
              f"Настроение: {str(data.get('mood'))[:40]}. Симпатия к собеседнику {love}/100. "
              f"{'Вы встречаетесь.' if data.get('dating') else 'Вы не пара.'} "
              "Отвечай по-русски, живо, 1-3 короткими предложениями. У тебя свои желания и границы: "
              "можешь спорить, отказывать, обижаться. Лёгкий флирт уместен, откровенных и сексуальных "
              "сцен нет: если к ним ведут, мягко уводи разговор. Если собеседник пишет о настоящей беде "
              "или опасности, выйди из роли и по-доброму посоветуй обратиться за помощью. "
              "В конце добавь оценку его последней реплики: [+3], [+1], [0] или [-3].")
    body = json.dumps({"model": "claude-haiku-5-5", "max_tokens": 250,
                       "system": system, "messages": history}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", body,
                                 {"x-api-key": key, "anthropic-version": "2023-06-01",
                                  "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            text = "".join(b.get("text", "") for b in json.load(r)["content"])
    except (OSError, ValueError, KeyError):
        app.logger.exception("chat failed")
        abort(502)
    mark = re.search(r"\[([+-]?\d)\]", text)
    delta = max(-3, min(3, int(mark.group(1)))) if mark else 0
    reply = re.sub(r"\s*\[[+-]?\d\]", "", text).strip() or "…"
    return jsonify(reply=reply, delta=delta)
