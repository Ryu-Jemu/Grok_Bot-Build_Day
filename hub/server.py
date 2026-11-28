"""합성 예제를 위한 읽기 전용 로컬 HTTP 서버."""

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
LOCALHOST = "127.0.0.1"
PAGES = {
    "/": "index.html",
    "/hub/": "hub/index.html",
    "/kok/": "kok/index.html",
}
ASSETS = frozenset({
    "index.html",
    "hub/index.html",
    "hub/app.css",
    "hub/app.js",
    "hub/config.json",
    "hub/meta.json",
    "hub/study-notes.md",
    "hub/tex2mml.js",
    "kok/index.html",
    "kok/lab.html",
    "kok/clip.json",
    "kok/example_result.json",
    "kok/lib/three.LICENSE.txt",
    "kok/lib/three.min.js",
})


class DemoHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.serve_asset()

    def do_HEAD(self):
        self.serve_asset()

    def serve_asset(self):
        path = urlsplit(self.path).path
        if path in ("/hub", "/kok"):
            self.send_response(301)
            self.send_header("Location", path + "/")
            self.end_headers()
            return

        asset = PAGES.get(path, path.removeprefix("/"))
        if asset not in ASSETS:
            self.send_error(404)
            return
        file = ROOT / asset
        try:
            if file.resolve() != file:
                self.send_error(404)
                return
            data = file.read_bytes()
        except OSError:
            self.send_error(404)
            return

        mime = mimetypes.guess_type(asset)[0] or "application/octet-stream"
        if file.suffix == ".md":
            mime = "text/plain"
        if file.suffix in {".html", ".css", ".js", ".json", ".md"}:
            mime += "; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8626, help="포트 번호 (기본 8626)")
    args = parser.parse_args()
    with ThreadingHTTPServer((LOCALHOST, args.port), DemoHandler) as server:
        print(f"http://{LOCALHOST}:{server.server_port}/", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
