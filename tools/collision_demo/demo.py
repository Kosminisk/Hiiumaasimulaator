"""Run one isolated collision example against the real packed game."""
import argparse
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
demo = (root / "tools/collision_demo/demo.js").read_text(encoding="utf-8")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("target", choices=("tree", "dummy"), nargs="?", default="tree")
parser.add_argument("--check", action="store_true", help="Run both fixtures headlessly")
args = parser.parse_args()

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        headless=args.check, executable_path=os.environ.get("CHROMIUM"),
        args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] if args.check else [],
    )
    for target in (["tree", "dummy"] if args.check else [args.target]):
        # A fresh nonpersistent context per run, never the player's browser profile.
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script("localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})")
        page.goto((root / "Hiiumaa.html").as_uri(), timeout=120000)
        page.wait_for_function("typeof myCar !== 'undefined' && !!myCar && treeCells.size > 0", timeout=120000)
        run = page.evaluate_handle(demo, target)
        if args.check:
            print(run.evaluate("check => check()"))
            page.close()
        else:
            print("W: sõida kollase ringi poole. Lõpetamiseks sulge mänguaken.")
            page.wait_for_event("close", timeout=0)
        if errors:
            raise RuntimeError(errors)
    browser.close()
