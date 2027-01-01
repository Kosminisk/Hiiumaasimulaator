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
        browser.close()
    print(json.dumps(result, indent=2))
    assert not errors, errors
    assert result["counts"]["walls"] and result["counts"]["climbed"], result["counts"]
    assert not result["unsafe"], result["unsafe"]


if __name__ == "__main__":
    main()
