import os, hmac, hashlib, json, time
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
