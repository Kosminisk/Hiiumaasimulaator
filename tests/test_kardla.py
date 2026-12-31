"""Run with python3 tests/test_kardla.py after packing the game."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


CHECK = """
() => {
    const failures = [];
    const check = (ok, detail) => { if (!ok) failures.push(detail); };
    const close = (x, z) => x >= 445 && x <= 760 && z >= 0 && z <= 305;
    const free = (x, z) => dryGround(x, z) && !blocked(x, z);
    const scenery = [...treeCells.values(), ...stoneCells.values()].flat()
        .filter(t => close(t.x, t.z));
    const hitsScenery = (x, z) => scenery.some(t => Math.hypot(x - t.x, z - t.z) < trunkRadius(t));

    // Sample between the usual three asphalt lanes as well as along them.
    const roadsBlocked = new Set();
    for (const [name, ...path] of townStreets) {
        for (let i = 1; i < path.length; i++) {
            const [x, z] = path[i - 1], [a, b] = path[i];
            const length = Math.hypot(a - x, b - z);
            for (let n = 0; n <= length; n += .25) for (let edge = -3; edge <= 3; edge += .25) {
                const u = x + (n * (a - x) - edge * (b - z)) / length;
                const v = z + (n * (b - z) + edge * (a - x)) / length;
                if ((!free(u, v) || hitsScenery(u, v)) && !roadsBlocked.has(name)) {
                    roadsBlocked.add(name);
                    failures.push('Tee kinni: ' + name + ' (' + u.toFixed(2) + ', ' + v.toFixed(2) + ')');
                }
            }
        }
    }

    for (const [index, story] of storyDrives.entries()) for (const step of story.steps) {
        if (step.to === undefined) continue;
        const [x, z] = spotOf(step.to);
        if (!close(x, z)) continue;
        check(free(x, z) && !hitsScenery(x, z),
              'Loo ' + (index + 1) + ' sihtpunkt kinni (' + x + ', ' + z + ')');
    }

    mapOpen = false;
    const place = (car, x, z, direction) => {
        s.car = car;
        s.foot = !car;
        s.ride = false;
        s.x = x;
        s.y = z;
        yaw = camYaw = direction;
        gait.yaw = null;
        velocity = 0;
        resetCarMotion();
        route = [];
        keys = {};
    };
    for (const car of [false, true]) {
        const mode = car ? 'Autoga' : 'Jalgsi';
        // Fixed visual landmark: the back of Hiiu Konsum, not a sampled collision box.
        place(car, 634, 121, Math.PI);
        if (free(s.x, s.y)) {
            keys = {w:true};
            for (let n = 0; n < 180; n++) update(1 / 60);
            check(s.y > 122 && s.y < 126 && !blocked(s.x, s.y),
                  mode + ' ei peatunud Konsumi tagaseina ees: ' + s.x + ', ' + s.y);
        } else {
            check(false, mode + ' Konsumi tagaseina juurdepääs kinni (634, 121)');
        }

        // Exercise the real pathfinder and progression from the square to Uus.
        place(car, ...squareStop, 0);
        const goal = [660, 146];
        go(...goal);
        for (let n = 0; n < 1800 && route.length; n++) update(1 / 60);
        check(Math.hypot(s.x - goal[0], s.y - goal[1]) < 1,
              mode + ' ei pääse Keskväljakult Uuele tänavale: ' + s.x + ', ' + s.y);
    }
    return failures;
}
"""


def main():
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(
                    executable_path=os.environ.get("CHROMIUM"),
                    args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
                )
                page = browser.new_page(viewport={"width": 640, "height": 400})
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.add_init_script(
                    "localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2});"
                )
                page.goto(f"http://127.0.0.1:{server.server_port}/Hiiumaa.html", timeout=120000)
                page.wait_for_function(
                    "typeof myCar !== 'undefined' && !!myCar && !!renderer && obstacles.length > 0",
                    timeout=120000,
                )
                findings = page.evaluate(CHECK)
                assert not findings and not errors, "\n".join(findings + errors)
                browser.close()
        finally:
            server.shutdown()
    print("Kärdla: tänavad, loo sihtpunktid, seinakontakt ja väljapääs korras")


if __name__ == "__main__":
    main()
