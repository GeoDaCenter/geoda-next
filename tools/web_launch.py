"""Serve the bundled Web build from the ZIP or its extracted folder."""
import argparse
import hashlib
import json
import mimetypes
import sys
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

types = {".wasm": "application/wasm", ".js": "text/javascript", ".geojson": "application/geo+json",
         ".gda": "application/octet-stream", ".html": "text/html; charset=utf-8", ".css": "text/css"}


def start(read, port, launch):
    assets = json.loads(read("web-files.json"))
    # The URL is only a lookup key. Files added next to the unpacked app
    # are never included, and no endpoint accepts edits or uploads.
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.headers.get("Host") != address:
                return self.send_error(403)
            key = unquote(urlsplit(self.path).path).removeprefix("/") or "index.html"
            if key not in assets:
                return self.send_error(404)
            try:
                data = read("Web/" + key)
            except (OSError, KeyError, zipfile.BadZipFile):
                return self.send_error(500, "Missing or damaged resource")
            if hashlib.sha256(data).hexdigest() != assets[key]:
                return self.send_error(500, "Resource changed")
            mime = types.get(Path(key).suffix) or mimetypes.guess_type(key)[0] or "application/octet-stream"
            self.send_response(200)
            self.send_header("Content-Type", mime)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            if self.command == "GET":
                self.wfile.write(data)

        do_HEAD = do_GET

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", port), Handler) as server:
        address = "127.0.0.1:" + str(server.server_port)
        home = "http://" + address + "/"
        print("GeoDa Next 0.1 Teaching Preview", home, flush=True)
        print("NYC gallery", home + "NYC.html", flush=True)
        print("Keep this window open. Press Ctrl+C to stop.", flush=True)
        if launch:
            webbrowser.open(home)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--open", action="store_true", help="Open the default browser")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Invalid port")
    try:
        if zipfile.is_zipfile(sys.argv[0]):
            with zipfile.ZipFile(sys.argv[0]) as archive:
                start(archive.read, args.port, args.open)
        else:
            root = Path(__file__).resolve().parent
            start(lambda name: (root / name).read_bytes(), args.port, args.open)
    except OSError as error:
        sys.exit(f"{error}. If the port is in use, try --port 0.")
