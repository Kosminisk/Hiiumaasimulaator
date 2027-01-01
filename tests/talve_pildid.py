"""Capture matching Hiiumaa views for a visual comparison.

python tests/talve_pildid.py --output before
python tests/talve_pildid.py --output after --before before --game path/to/Hiiumaa.html
"""
import argparse
from html import escape
import json
import os
from pathlib import Path
from urllib.parse import quote

from playwright.sync_api import sync_playwright


# Camera and target pairs are fixed in map units, except Kärdla's local metres.
SITES = (
    ("palade", "Palade küla", (879, 335), (872, 330), False),
    ("kardla", "Kärdla linn", (654, 139), (631, 140), True),
    ("tubala", "Tubala mets", (680, 385), (669, 400), False),
    ("maantee", "Maantee Kõpu poole", (300, 372), (287, 376), False),
    ("sarve", "Sarve kruusatee", (1014, 507), (1022, 512), False),
    ("saaretirp", "Sääretirbi rand", (808, 685), (811, 699), False),
    ("lehtma", "Lehtma paadisild", (681, 123), (683, 122), False),
    ("nurste", "Nurste põld", (538, 646), (530, 640), False),
)
TIMES = ((12, "Päev"), (23, "Öö"))
FRAME = """({eye, target, local, hour}) => {
    const [x,z] = local ? eye : worldAt(...eye);
    const [a,b] = local ? target : worldAt(...target);
    Object.assign(s, {x,y:z,foot:true,ride:false,car:false,
        islandSeconds:((hour - 15 - 1/3 + 24)%24)*120});
    if (Math.abs(islandHour() - hour) > .001) throw Error("Unexpected island hour");
    for (const mesh of clusters) {
        const area=mesh.boundingSphere;
        mesh.visible=Math.hypot(x-area.center.x,z-area.center.z)<260+area.radius;
    }
    camera.position.set(x,ground(x,z)+3.6,z);
    camera.lookAt(a,ground(a,b)+1.2,b);
    const sun = scene.userData.sun;
    const sx = Math.round(x / 4) * 4, sz = Math.round(z / 4) * 4;
    sun.target.position.set(sx, Math.round(ground(sx,sz)), sz);
    sun.position.copy(SUN).multiplyScalar(95).add(sun.target.position);
    atmosphereTick(0);
    updateLook();
    reflectSea();
    presentView();
}"""


def sheet(output, before):
    sections = []
    for key, name, *_ in SITES:
        figures = []
        for hour, label in TIMES:
            file = f"{key}-{hour}.png"
            versions = [(before / file, "Enne"), (output / file, "Pärast")] if before else [
                (output / file, "")
            ]
            for image, version in versions:
                href = quote(Path(os.path.relpath(image, output)).as_posix())
                figures.append(f'<figure><img src="{href}" alt="{escape(name)}">'
                               f'<figcaption>{escape(label + " " + version)}</figcaption></figure>')
        sections.append(f"<section><h2>{escape(name)}</h2><div>{''.join(figures)}</div></section>")
    (output / "index.html").write_text(
        '<!doctype html><html lang="et"><meta charset="utf-8"><title>Hiiumaa võrdluspildid</title>'
        '<style>body{background:#171a1d;color:#f0f3f5;font:16px system-ui;margin:2rem}'
        'section div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}'
        'figure{margin:0}img{display:block;width:100%;height:auto}figcaption{padding:.35rem 0}'
        '</style><h1>Hiiumaa võrdluspildid</h1>' + "".join(sections), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", type=Path, default=Path(__file__).resolve().parents[1] / "Hiiumaa.html")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--before", type=Path)
    parser.add_argument("--settings", default="{}", help="Extra game preferences as a JSON object")
    args = parser.parse_args()
    output = args.output.resolve()
    before = args.before.resolve() if args.before else None
    if before and (before == output or not all((before / f"{key}-{hour}.png").is_file()
                                               for key, *_ in SITES for hour, _ in TIMES)):
        parser.error("--before must name a different capture directory with all 16 images")
    prefs = json.loads(args.settings)
    if not isinstance(prefs, dict):
        parser.error("--settings must be a JSON object")
    prefs = {"weather": 2, **prefs, "opening": False, "menu": False, "quality": 2}
    html = args.game.read_bytes()
    output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 960, "height": 600}, device_scale_factor=1)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/Hiiumaa.html", lambda route: route.fulfill(
            content_type="text/html; charset=utf-8", body=html))
        page.add_init_script("window.requestAnimationFrame = () => 0;"
                             f"localStorage.hiiuSettings = JSON.stringify({json.dumps(prefs)});")
        page.goto("http://localhost/Hiiumaa.html", timeout=120000)
        assert page.evaluate("!!renderer"), "3D rendering is required"
        for key, name, eye, target, local in SITES:
            for hour, _ in TIMES:
                page.evaluate(FRAME, {"eye": eye, "target": target, "local": local, "hour": hour})
                page.locator("canvas").first.screenshot(path=str(output / f"{key}-{hour}.png"))
            print(name, flush=True)
        assert not errors, errors
        browser.close()
    sheet(output, before)
    print(output / "index.html")


if __name__ == "__main__":
    main()
