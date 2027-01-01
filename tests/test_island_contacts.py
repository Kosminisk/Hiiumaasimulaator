"""Run after tools/pack.py: python3 tests/test_island_contacts.py.

Inventory the rendered world independently of obstacles. This is a static test of
the point predicate used by update(), not a high-speed or swept-body test.
"""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


audit = r"""() => {
    if (!clusters.length) throw Error("Need the built 3D world");
    const counts = {}, failures = [], rails = new Set();
    // Test both modes on the same scene. Do not treat a parked car as a wall.
    const parkedWalls = new Set(parked.map(c => c.userData.wall).filter(Boolean));
    const saved = obstacles.slice(), car = s.car, foot = s.foot;
    function probe(kind, x, z, want = true) {
        if (!Number.isFinite(x + z)) throw Error("Invalid " + kind);
        counts[kind] = (counts[kind] || 0) + 1;
        const misses = [];
        for (const drive of [false, true]) {
            s.car = drive; s.foot = !drive;
            if (!!blocked(x, z) !== want) misses.push(drive ? "auto" : "jalgsi");
        }
        if (misses.length) failures.push([kind, +x.toFixed(3), +z.toFixed(3),
            want ? "puuduv takistus" : "kontrolli takistuse ulatust", ...misses]);
    }
    function houseBody(x, z, w, d) {
        probe("maja", x, z);
        for (const f of [-1, 1]) {
            // Sample the inside of each face. Houses deliberately have a margin.
            probe("sein", x + f * (w - .1), z);
            probe("sein", x, z + f * (d - .1));
        }
    }
    try {
        for (let i = obstacles.length - 1; i >= 0; i--)
            if (parkedWalls.has(obstacles[i])) obstacles.splice(i, 1);
        // house() has a concrete foundation; buildHome() places a stone one.
        // Instance matrices already contain the quarter turn applied by fixed().
        const m = new T.Matrix4(), tint = new T.Color();
        for (const mesh of clusters) {
            if (mesh.geometry !== cube && mesh.geometry !== homeShapes.stone) continue;
            for (let i = 0; i < mesh.count; i++) {
                mesh.getMatrixAt(i, m);
                const e = m.elements, x = e[12], z = e[14];
                if (mesh.geometry === homeShapes.stone) {
                    probe("kiviaed", x, z);
                    continue;
                }
                mesh.getColorAt(i, tint);
                const color = tint.getHex(), h = Math.abs(e[5]);
                const w = (Math.abs(e[0]) + Math.abs(e[8])) / 2;
                const d = (Math.abs(e[2]) + Math.abs(e[10])) / 2;
                if ((color === 0x9a968c && Math.abs(h - .44) < .001) ||
                    (mesh.material === surfaces.stone && Math.abs(h - .9) < .001 && Math.min(w,d) > 2))
                    houseBody(x, z, w, d);
                if ((color === 0x8d7a62 || color === 0x8a6847) && h < .2) {
                    // A rail at several heights is one footprint.
                    const key = [x, z, w, d].join();
                    if (rails.has(key)) continue;
                    rails.add(key);
                    for (const f of [-.9, 0, .9])
                        probe("piire", x + (w > d ? w * f : 0), z + (d > w ? d * f : 0));
                }
            }
        }
        const {from, to, width} = selverAccess;
        for (let z = from[1]; z <= to[1]; z += .25) for (const edge of [-width + .3, 0, width - .3]) {
            const x = from[0] + edge;
            probe("Selveri parklatee", x, z, false);
            if (!dryGround(x, z) || !paved(x, z) && offRoad(x, z) > 3.3)
                failures.push(["Selveri parklatee", x, z, "asfalt katkes"]);
        }
        // The parking lot and access meshes must meet at the same height across the opening.
        const parking = scene.getObjectByName("Selveri parkla");
        const access = scene.getObjectByName("Selveri sissesõit");
        if (!parking || !access || parking.material !== access.material) throw Error("Selveri asfalt on eri pindadest");
        const ray = new T.Raycaster(), point = new T.Vector3(), down = new T.Vector3(0, -1, 0);
        scene.updateMatrixWorld(true);
        const top = (mesh, x, z) => {
            ray.set(point.set(x, ground(x, z) + 2, z), down);
            return ray.intersectObject(mesh)[0]?.point.y;
        };
        for (const edge of [-width + .1, -width / 2, 0, width / 2, width - .1]) {
            const x = from[0] + edge, z = from[1];
            const a = top(parking, x, z - .02), b = top(access, x, z + .02);
            if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > .02)
                failures.push(["Selveri parklatee", x, z, "pind katkeb parklaserval"]);
        }
        // Check the turn and the open doorway using the building's own coordinates.
        for (const u of [-4, 4]) probe("Selveri esisein", ...shop.at(u, 4.2));
        s.car = false;
        if (blocked(...shop.at(0, 4.2)) || !inShop(...shop.at(0, 3.7)))
            failures.push(["Selveri uks", shop.x, shop.z, "uks on kinni või vales kohas"]);
        // Material and mesh distinguish the loose Sääretirp stones from junipers.
        for (const obj of scene.children)
            if (obj.geometry === round && obj.material?.color?.getHex() === 0x8c8a83)
                probe("rändkivi", obj.position.x, obj.position.z);
        if (!busStops.length || stopSpots.length !== busStops.length) throw Error("Missing bus shelter");
        stopSpots.forEach(({x, z, turn}, i) => {
            const c = Math.cos(turn), t = Math.sin(turn);
            const test = (u, v, solid) => probe("peatus " + busStops[i][0],
                x + u*c + v*t, z - u*t + v*c, solid);
            test(0, -.72, true); // back panel
            for (const side of [-1, 1]) test(side * 1.6, 0, true);
            // In front of the open side, beyond even the slab (+1.1 m).
            test(0, 1.5, false);
            test(0, 0.75, false); // inside the entrance, ahead of the bench
        });
    } finally {
        s.car = car; s.foot = foot;
        obstacles.length = 0;
        for (const wall of saved) obstacles.push(wall);
    }
    return {counts, failures};
}"""


def main():
    html = (Path(__file__).resolve().parents[1] / "Hiiumaa.html").read_bytes()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 640, "height": 400})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        # Fresh local storage; serve the packed game entirely from memory.
        url = "http://localhost/Hiiumaa.html"
        page.route(url, lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=html))
        page.add_init_script("localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})")
        page.goto(url, timeout=120000)
        page.wait_for_function("typeof clusters !== 'undefined' && clusters.length > 0", timeout=120000)
        result = page.evaluate(audit)
        browser.close()
    print(json.dumps(result, indent=1, ensure_ascii=False))
    assert not errors, errors
    for kind in ("maja", "piire", "kiviaed", "rändkivi"):
        assert result["counts"].get(kind), f"No samples: {kind}"
    assert any(k.startswith("peatus ") for k in result["counts"]), "No shelters"
    assert not result["failures"], f"{len(result['failures'])} failed points; see coordinates above"


if __name__ == "__main__":
    main()
