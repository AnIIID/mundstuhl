"""Eigene Vorschau, ohne den Studio-Server, seine GPU oder private Exporte."""
from http.client import HTTPConnection, HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path
import socket
import os
import sys
import webbrowser

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ADDR = ("127.0.0.1", 8776)
HOST = "%s:%s" % ADDR
URL = "http://" + HOST + "/"
FILES = {"/": HERE / "index.html"}
for name in ("labor.css", "labor.mjs", "artikulation.mjs"):
    FILES["/" + name] = HERE / name
for name in ("daten/nora.js", "daten/lautabgleich.js", "daten/lautdaten.js",
             "web/laute.js", "web/schaedel.js", "web/nora.js", "web/kopf.js",
             "web/live.js", "quelle/ghoul-lederjacke.png"):
    FILES["/" + name] = ROOT / name
for name in ("motion.json", "Diego0.wav", "Diego1.wav", "Diego2.wav", "Gereon0.wav", "Carolin0.wav"):
    FILES["/labor/" + name] = ROOT / "_tools/riglabor/ghoul" / name


class Preview(BaseHTTPRequestHandler):
    server_version = "Schaedellabor/1"

    def do_GET(self):
        path = FILES.get(self.path.partition("?")[0])
        if self.headers.get("Host") != HOST or not path or not path.is_file():
            return self.send_error(404)
        kind = mimetypes.guess_type(str(path))[0]
        if path.suffix in (".mjs", ".js"):
            kind = "text/javascript"
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", kind or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(data)

    do_HEAD = do_GET


class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = False

    def server_bind(self):
        if os.name == "nt":
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def available():
    conn = HTTPConnection(*ADDR, timeout=1)
    try:
        conn.request("HEAD", "/")
        reply = conn.getresponse()
        return reply.status == 200 and reply.getheader("Server", "").startswith(Preview.server_version + " ")
    except (OSError, HTTPException):
        return False
    finally:
        conn.close()


if __name__ == "__main__":
    launch = "--open" in sys.argv
    if available():
        if launch:
            webbrowser.open(URL)
        sys.exit()
    with LocalServer(ADDR, Preview) as server:
        print("Schädellabor", URL, flush=True)
        if launch:
            webbrowser.open(URL)
        server.serve_forever()
