import os, hmac, hashlib, json, time
from contextlib import closing
from urllib.parse import parse_qsl
import psycopg2
from flask import Flask, request, jsonify, abort, send_file

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 20_000
TOKEN, OWNER, DB = os.environ["BOT_TOKEN"], int(os.environ["OWNER_ID"]), os.environ["DATABASE_URL"]

def query(sql, args=()):
    with closing(psycopg2.connect(DB)) as c, c, c.cursor() as cur:
        cur.execute(sql, args)
        return cur.fetchone() if cur.description else None

query("CREATE TABLE IF NOT EXISTS save (id BIGINT PRIMARY KEY, data JSONB)")

def check_owner():
    d = dict(parse_qsl(request.headers.get("X-Init-Data", "")))
    sign = d.pop("hash", "")
    text = "\n".join(f"{k}={v}" for k, v in sorted(d.items()))
    key = hmac.new(b"WebAppData", TOKEN.encode(), hashlib.sha256).digest()
    good = hmac.new(key, text.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sign.encode(), good.encode()): abort(403)
    if time.time() - int(d.get("auth_date", 0)) > 86400: abort(403)
    if json.loads(d.get("user", "{}")).get("id") != OWNER: abort(403)

@app.get("/")
def index(): return send_file("index.html")

@app.get("/game.js")
def js(): return send_file("game.js")

@app.get("/<any(player,girl1,girl2,girl3,girl4,girl5,girl6):name>.glb")
def model(name):
    if not os.path.isfile(os.path.join(app.root_path, name + ".glb")): abort(404)
    return send_file(name + ".glb", mimetype="model/gltf-binary")

@app.route("/api/save", methods=["GET", "POST"])
def save():
    check_owner()
    if request.method == "POST":
        query("INSERT INTO save VALUES (%s,%s) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data",
              (OWNER, json.dumps(request.get_json())))
        return jsonify(ok=True)
    row = query("SELECT data FROM save WHERE id=%s", (OWNER,))
    return jsonify(row[0] if row else None)
