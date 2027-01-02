"""Boot and reload five historical save layouts and a save inside the garage in isolated browser contexts."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import perf_counter

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


# Historical schemas, not player data. Keep the omitted fields absent: loading
# these through the packed page catches errors before the scripts initialise.
def check_save_generations(browser, url):
    # Frozen expected coordinates and distances, independent of widerSave().
    base = dict(x=754, y=270, stage=5, seen=[0, 1, 2], foot=True,
                carAt=[-575, 611.5, 0.6], carLook=[0x145bb9, "346 HII", "e46"],
                bmws=["e36", "e46"], jobs=3, distance=250)
    saves = {
        "v1.0.0 old map": dict(base, x=210, y=398, distance=100, carAt=[214, 397, 0.6],
                               money=134, story=4),
        "289b50e1 fuel and fleet": dict(base, carAt=[214, 397, 0.6], distance=100,
                                        money=279, story=8, bmws=["e36", "e46", "passat"],
                                        fuel={"346 HII": 17, "190 VW": 23}),
        "283d0a99 prison": dict(base, map=2, x=926, y=596.25, jail=50,
                                  money=451, story=12, tune=2),
        "4ae5df09 workshop": dict(base, map=2, money=563, story=16, tune=3, builds={
            "346 HII": {"tyres": 2, "brakes": 3, "rims": 2}, "336 HII": {"low": 1}}),
        # A journal mission saves completed rounds. An in-memory drive is not a save field.
        "e944f99c mid-mission": dict(base, map=2, money=698, story=20, jobs=11,
                                      trials={"kopu": {"time": 83.5, "medal": 2}},
                                      jumps={"1": 16}, journal={
            "task": 3, "round": 2, "seconds": 41, "finished": [21, 32, 43],
            "pins": 3, "paint": 0}),
        # The garage is one block while loading, which used to push the player outside.
        "saved inside the garage": dict(base, map=2, x=210.75, y=370.75),
    }
    for name, fixture in saves.items():
        start = perf_counter()
        print(f'Island: starting {name}', flush=True)
        expected = dict(fixture, map=2, distance=250, carAt=base["carAt"], arrived=True)
        if "map" not in fixture and fixture["x"] == 210:
            expected.update(x=-579, y=612.5)
        errors = []
        page = browser.new_page(viewport={"width": 640, "height": 400})
        page.on("pageerror", lambda e: errors.append(str(e)))
        # Pause at the real menu: no sentence countdown or journal time drift.
        raw = json.dumps(fixture)
        page.add_init_script("""if (location.search === '?historical') {
            localStorage.hiiuSettings = JSON.stringify({opening:false,menu:true,quality:2});
            localStorage.hiiu1 = """ + json.dumps(raw) + ";}")
        try:
            page.goto(url + "?historical", timeout=120000)
            for phase in ("first load", "after save"):
                page.wait_for_selector("#start[open]", timeout=60000)
                assert page.evaluate("!!renderer"), (name, phase, "3D startup failed")
                actual = page.evaluate("s")
                for key, value in expected.items():
                    assert actual.get(key) == value, (name, phase, key, actual.get(key), value)
                assert page.evaluate("myCar.userData.look[1] === '346 HII' && "
                                     "myCar.userData.kit === dealerFleet.e46"), (name, phase)
                if fixture.get("jail"):
                    assert page.evaluate("dist(...myCell) < 0.01 && !s.car && s.foot"), (name, phase)
                if "map" not in fixture:
                    assert page.evaluate("localStorage.hiiu1backup") == raw, (name, phase)
                assert not errors, (name, phase, errors)
                if phase == "first load":
                    assert page.evaluate("save()"), name
                    page.evaluate("history.replaceState(null, '', location.pathname)")
                    page.reload(timeout=120000)
            # A save from before the ferry arrival goes straight on, without the crossing.
            page.click('#start [data-do="play"]')
            assert page.evaluate("!intro"), name
        finally:
            page.close()
            print(f'Island: {name} ran for {perf_counter() - start:.1f} s', flush=True)


class QuietGameHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


# Stable HTTP origin for storage, rather than Chromium's unspecified file:// storage.
handler = partial(QuietGameHandler, directory=root)
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/Hiiumaa.html"
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    check_save_generations(browser, url)
    browser.close()
