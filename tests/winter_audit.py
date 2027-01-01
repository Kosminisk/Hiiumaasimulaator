"""Audit winter handling using the packed game at a fixed 60 Hz."""
import json
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(viewport={"width": 720, "height": 440})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""localStorage.hiiuSettings = JSON.stringify({
        opening:false, menu:false, quality:2, season:1
    });""")
    page.goto(f"http://127.0.0.1:{server.server_port}/Hiiumaa.html", timeout=200000)
    page.wait_for_function("() => !!renderer && snowNow[0] === 1", timeout=60000)
    result = page.evaluate(Path(__file__).with_suffix(".js").read_text(encoding="utf-8"))
    assert not errors, errors
    print(json.dumps(result, indent=2, ensure_ascii=False))
