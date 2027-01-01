"""Audit both faces of each climbable wall in the packed game."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

AUDIT = r"""() => {
    Object.assign(s, {foot:true, car:false, ride:false, scooter:false});
    const walls = obstacles.filter(wall => wall.low);
    const counts = {walls: walls.length, faces: 0, climbed: 0, unavailable: 0, refused: 0};
    const findings = [], unsafe = [];
    const free = (x, z) => {
        if (!dryGround(x, z) || blocked(x, z)) return false;
        const [a, b] = passTrunks(x, z, .25, 0);
        return x === a && z === b && heroFallClear(x, z);
    };
    for (const [x, z, w, d] of walls) {
        const normals = w === d ? [[0, 1, d], [1, 0, w]] :
            w > d ? [[0, 1, d]] : [[1, 0, w]];
        for (const [nx, nz, half] of normals) for (const side of [-1, 1]) {
            counts.faces++;
            const ax = nx * side, az = nz * side;
            const px = x + ax * (half + .35), pz = z + az * (half + .35);
            const face = {wall:[x, z, w, d], approach:[px, pz]};
            if (!free(px, pz)) {
                counts.unavailable++;
                findings.push({...face, reason:"no standing room at midpoint"});
                continue;
            }
            Object.assign(s, {x:px, y:pz});
            yaw = Math.atan2(-ax, az);
            hop = 0;
            heroFall = null;
            if (!startClimb()) {
                counts.refused++;
                findings.push({...face, reason:"midpoint climb declined"});
                continue;
            }
            counts.climbed++;
            stepHeroFall(.91);
            const lx = s.x, lz = s.y;
            // Seek a clear 1 m walking line in eight directions on the landing side.
            const escape = Array.from({length:8}, (_, i) => i * Math.PI / 4).some(angle => {
                const dx = Math.sin(angle), dz = Math.cos(angle);
                return [.25, .5, .75, 1].every(step => free(lx + dx * step, lz + dz * step));
            });
            if (heroFall || (lx - x) * ax + (lz - z) * az >= -half ||
                !free(lx, lz) || !escape) unsafe.push({...face, landing:[lx, lz], escape});
        }
    }
    return {counts, findings, unsafe};
}"""


ROAD = r"""() => {
    Object.assign(s, {foot:true, car:false, ride:false, scooter:false});
    // A real, straight joint beside the Kärdla road, close to the scooter shop.
    const q = [...stoneCells.values()].flat().find(t => t.wall?.inverse &&
        Math.hypot(t.x + t.wall.dx / 2 - 679.896, t.z + t.wall.dz / 2 - 240.751) < .1);
    if (!q) throw Error("Missing roadside wall near Kärdla");
    const {dx, dz} = q.wall, length = Math.hypot(dx, dz);
    const x = q.x + dx / 2, z = q.z + dz / 2;
    for (const side of [-1, 1]) {
        const nx = side * dz / length, nz = -side * dx / length;
        const across = (a, b) => (a - x) * nx + (b - z) * nz;
        for (const lift of [0, .5]) {
            const [a, b] = passTrunks(x + nx * .52, z + nz * .52, .25, lift);
            if (across(a, b) < .649) throw Error("Feet entered stone joint at " + [x,z,lift]);
        }
        Object.assign(s, {x:x + nx * .8, y:z + nz * .8});
        yaw = Math.atan2(-nx, nz);
        hop = hopSpeed = 0;
        heroFall = null;
        // An obstructed landing must not teleport the player past the obstruction.
        obstacles.push([x - .8 * nx, z - .8 * nz, .45, .45]);
        try {
            if (startClimb()) throw Error("Climbed through a blocked landing");
        } finally {
            obstacles.pop();
        }
        jump();
        if (heroFall?.phase !== "climb" || hop) throw Error("Missed roadside climb");
        stepHeroFall(.91);
        const [a, b] = passTrunks(s.x, s.y, .25, 0);
        if (heroFall || across(s.x, s.y) > -.649 || !heroFallClear(s.x, s.y) ||
            a !== s.x || b !== s.y) throw Error("Unsafe stone landing at " + [s.x, s.y]);
    }
    return [x,z];
}"""


def main():
    html = (Path(__file__).resolve().parents[1] / "Hiiumaa.html").read_bytes()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 640, "height": 400})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/Hiiumaa.html", lambda route: route.fulfill(
            content_type="text/html; charset=utf-8", body=html))
        page.add_init_script("""window.requestAnimationFrame = () => 0;
            localStorage.hiiuSettings = JSON.stringify({opening:false,menu:false,quality:2});""")
        page.goto("http://localhost/Hiiumaa.html", timeout=120000)
        assert page.evaluate("!!renderer")
        result = page.evaluate(AUDIT)
        result["stoneJoint"] = page.evaluate(ROAD)
        browser.close()
    print(json.dumps(result, indent=2))
    assert not errors, errors
    assert result["counts"]["walls"] and result["counts"]["climbed"], result["counts"]
    assert not result["unsafe"], result["unsafe"]


if __name__ == "__main__":
    main()
