"""Nolan's Join as a desktop app.

    python3 play.py              in its own window if pywebview is installed, otherwise in your browser
    python3 play.py --browser    always in your browser
    python3 play.py --check      opens the window, runs a real query and stops (used to test the builds)

The career is saved in "Nolan's Join" in your home folder, so it survives updates.
From the source, the game needs Python 3.8 or newer and nothing else.
"""
import json
import os
import sys
import tempfile
import threading
import time
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

NAME = "Nolan's Join"
PORT = 8770
PACKAGED = getattr(sys, "frozen", False)
PUBLIC = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent)) / "public"   # PyInstaller unpacks to _MEIPASS
CHECK = """window.checked = '';
one(1, 'SELECT COUNT(*) FROM items').then(n => checked = 'items ' + n, e => checked = 'error ' + e.message);"""


class Game(ThreadingHTTPServer):
    """Serves the game to this computer only, and keeps the career in a file."""
    daemon_threads = True
    allow_reuse_address = os.name != "nt"                        # on Windows this would let two programs share a port

    def __init__(self, port, home):
        super().__init__(("127.0.0.1", port), Handler)
        self.career, self.lock = home / "career.json", threading.Lock()
        self.last_seen, self.show = 0, lambda: None

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):   # a closed page is not a problem
            super().handle_error(request, client_address)

    def load(self):
        try:
            return json.loads(self.career.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None

    def store(self, career):
        with self.lock:                                          # written beside it first, so a crash never leaves half a career
            new = self.career.with_suffix(".new")
            new.write_text(json.dumps(career), encoding="utf-8")
            os.replace(new, self.career)


class Handler(SimpleHTTPRequestHandler):
    # Some Windows computers report the wrong type for scripts, and browsers then refuse them.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript",
                      ".wasm": "application/wasm", ".json": "application/json", ".css": "text/css"}

    def __init__(self, *args):
        super().__init__(*args, directory=str(PUBLIC))

    def ours(self):
        """Refuses other websites that point their own name at this computer."""
        port = self.server.server_port
        self.server.last_seen = 0
        if self.headers.get("Host") in (f"127.0.0.1:{port}", f"localhost:{port}"):
            return True
        self.send_error(403)
        return False

    def reply(self, text, kind="text/plain"):
        body = text.encode()
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self.ours():
            return
        path = self.path.split("?")[0]
        if path == "/hello":
            self.reply(NAME)
        elif path in ("/", "/index.html"):
            career = json.dumps(self.server.load()).replace("<", "\\u003c")
            page = (PUBLIC / "index.html").read_text(encoding="utf-8")
            self.reply(page.replace("<script ", f"<script>window.CAREER={career}</script>\n<script ", 1), "text/html")
        else:
            super().do_GET()

    def do_PUT(self):
        if not self.ours():
            return
        try:
            if self.path == "/career":
                self.server.store(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            elif self.path == "/show":
                self.server.show()
            else:
                return self.send_error(404)
        except (ValueError, TypeError):
            return self.send_error(400)
        self.reply("ok")

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")            # after an update, the new files are used at once
        super().end_headers()

    def log_message(self, *args):
        pass


def start(home):
    """Always the same port if possible. Another program may have it."""
    for port in (PORT, PORT + 1, PORT + 2, 0):
        try:
            game = Game(port, home)
        except OSError:
            continue
        threading.Thread(target=game.serve_forever, daemon=True).start()
        return game
    raise SystemExit("No free network port on this computer.")


def already_running():
    """Two games at once would overwrite each other's career, so the second one shows the first."""
    url = f"http://127.0.0.1:{PORT}/"
    try:
        with urllib.request.urlopen(url + "hello", timeout=1) as answer:
            if answer.read(50).decode(errors="replace") != NAME:
                return None
        urllib.request.urlopen(urllib.request.Request(url + "show", data=b"", method="PUT"), timeout=2).close()
        return url
    except OSError:
        return None


def check(window, result):
    """Asks the game inside the window to build a warehouse and count something in it."""
    for _ in range(90):
        time.sleep(1)
        try:
            if window.evaluate_js("typeof one") != "function" or not window.evaluate_js("!!M"):
                continue
            answer = window.evaluate_js("'checked' in window ? checked : null")   # undefined isn't None in every window
            if answer is None:
                window.evaluate_js(CHECK)
            elif answer:
                result.append(answer)
                break
        except Exception as problem:                             # the page is still loading
            print(f"Waiting: {problem}", flush=True)
    window.destroy()


def in_window(url, game, home, checking):
    import webview

    window = webview.create_window(NAME, url, width=1360, height=900, min_size=(400, 560), text_select=True)
    game.show = lambda: (window.restore(), window.show())
    result = []
    webview.start(*((check, (window, result)) if checking else ()), private_mode=False, storage_path=str(home / "window"))
    if checking:
        print(f"Checked: {result or 'no answer from the game'}", flush=True)
        raise SystemExit(0 if result == ["items 200"] else 1)


def in_browser(url, game):
    game.show = lambda: webbrowser.open(url)
    print(f"{NAME} is running at {url}", flush=True)
    webbrowser.open(url)
    if not PACKAGED:
        print("Press Ctrl+C to stop.", flush=True)
    try:
        while not PACKAGED or game.last_seen < 180:              # the installed app has no Ctrl+C: stop when the page is closed
            time.sleep(5)
            game.last_seen += 5
    except KeyboardInterrupt:
        print()


def main():
    checking = "--check" in sys.argv
    home = Path(tempfile.mkdtemp()) if checking else Path(os.environ.get("NOLANS_JOIN_HOME") or Path.home() / NAME)
    home.mkdir(parents=True, exist_ok=True)
    if sys.stdout is None or sys.stderr is None:                 # windowed builds have no terminal
        sys.stdout = sys.stderr = open(home / "game.log", "a", buffering=1, encoding="utf-8")
    if not checking and already_running():
        return
    game = start(home)
    url = f"http://127.0.0.1:{game.server_port}/"
    if "--browser" not in sys.argv:
        try:
            return in_window(url, game, home, checking)
        except Exception as problem:                             # no window on this computer: the browser does the same job
            if checking:
                raise
            if not isinstance(problem, ImportError):
                print(f"No window available ({problem}).", flush=True)
    in_browser(url, game)


if __name__ == "__main__":
    main()
