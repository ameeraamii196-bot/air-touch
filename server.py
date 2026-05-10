"""Simple Python 3.12 static server for the Air Mouse app.

This script uses the standard library by default and can optionally use aiohttp if installed.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

try:
    from aiohttp import web
    AIOHTTP_AVAILABLE = True
except ImportError:
    AIOHTTP_AVAILABLE = False


def run_http_server(root: Path, host: str, port: int) -> None:
    import http.server
    import socketserver

    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(root), **kwargs)

        def log_message(self, format: str, *args: object) -> None:
            return

    with socketserver.TCPServer((host, port), QuietHandler) as httpd:
        print(f"Serving {root} at http://{host}:{port}/ using http.server")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("Shutting down server...")


async def aiohttp_handler(request: web.Request) -> web.StreamResponse:
    path = request.match_info.get("path", "index.html")
    file_path = request.app["root"] / path
    if file_path.is_dir():
        file_path = file_path / "index.html"
    if not file_path.exists():
        raise web.HTTPNotFound()
    return web.FileResponse(file_path)


def run_aiohttp(root: Path, host: str, port: int) -> None:
    app = web.Application()
    app["root"] = root
    app.router.add_get("/{path:.*}", aiohttp_handler)

    print(f"Serving {root} at http://{host}:{port}/ using aiohttp")
    web.run_app(app, host=host, port=port)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run a local Python server for the Air Mouse app.")
    parser.add_argument("--host", default="127.0.0.1", help="Host to bind to")
    parser.add_argument("--port", type=int, default=8000, help="Port to serve on")
    parser.add_argument("--root", default=".", help="Directory to serve")
    parser.add_argument("--prefer-aiohttp", action="store_true", help="Use aiohttp if available")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    root = Path(args.root).resolve()
    if not root.exists() or not root.is_dir():
        print(f"Error: root directory does not exist: {root}")
        sys.exit(1)

    if args.prefer_aiohttp and AIOHTTP_AVAILABLE:
        run_aiohttp(root, args.host, args.port)
        return

    if AIOHTTP_AVAILABLE and args.prefer_aiohttp:
        print("aiohttp is not installed, falling back to builtin http.server")

    run_http_server(root, args.host, args.port)


if __name__ == "__main__":
    main()
