"""Võrdluspildid. Vajab Playwrighti, Chromiumi ja Pillow'd.

python tests/foto.py --output /tmp/enne
python tests/foto.py --game /tmp/Hiiumaa.html --output /tmp/parast --before /tmp/enne
"""
import argparse
import hashlib
import json
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
URL = "http://hiiumaa.test/Hiiumaa.html"
VIEWPORT = {"width": 1280, "height": 720}
# Eye and target in map units, except Kärdla's local metres.
VIEWS = (
    ("selver", "Selver", (766, 263), (754, 246.5), True),
    ("keskvaljak", "Kärdla keskväljak", (659, 158), (639, 142), True),
    ("palade", "Palade küla", (879, 335), (872, 330), False),
    ("metsatee", "Tubala metsatee", (674, 390), (665, 415), False),
    ("maantee", "Maantee Kõpu poole", (300, 372), (287, 376), False),
    ("kruusatee", "Sarve kruusatee", (1014, 507), (1022, 512), False),
    ("rand", "Sääretirbi rand", (808, 685), (811, 699), False),
    ("sadam", "Kärdla sadam", (669, 11), (671, -7), True),
)
SCENES = (
    ("paev", "Päev", 12, 2, 0),
    ("hamarus", "Õhtuhämarus", 20.7, 2, 0),
    ("oo", "Öö", 23, 2, 0),
    ("vihm", "Vihm", 12, 1, 0),
    ("talv", "Talv", 12, 2, 1),
)

SET_VIEW = """({eye, target, local, hour, weather, season}) => {
    if (!renderer || lite) throw Error("Detailne WebGL-vaade puudub");
    const [x,z] = local ? eye : worldAt(...eye);
    const [a,b] = local ? target : worldAt(...target);
    Object.assign(s, {x,y:z,foot:true,ride:false,car:false,
        islandSeconds:((hour - 15 - 1/3 + 24)%24)*120});
    prefs.season = season;
    setWeatherMode(weather);
    wetness.value = 0;
    clock = 42;
    for (const mesh of clusters) {
        const area = mesh.boundingSphere;
        mesh.visible = Math.hypot(x-area.center.x,z-area.center.z) < 260+area.radius;
    }
    camera.position.set(x, Math.max(SEA,ground(x,z)) + 3.6, z);
    camera.lookAt(a, Math.max(SEA,ground(a,b)) + 1.2, b);
    camera.updateMatrixWorld(true);
    const sun = scene.userData.sun;
    const sx = Math.round(x / 4) * 4, sz = Math.round(z / 4) * 4;
    sun.target.position.set(sx, Math.round(ground(sx,sz)), sz);
    sun.position.copy(SUN).multiplyScalar(95).add(sun.target.position);
    // Apply the target weather immediately. The second update clears rain's
    // camera drift after teleporting, so both versions use the same rain view.
    atmosphereTick(0);
    atmosphereTick(0);
    updateLook();
    return {eye:camera.position.toArray(), angles:camera.quaternion.toArray(),
        hour:islandHour(), rain:rainAmount.value, winter:snowNow[0]};
}"""

DRAW = """() => {
    reflectSea();
    presentView();
}"""


def load_game(browser, game, viewport=VIEWPORT, init_script=""):
    page = browser.new_page(viewport=viewport, device_scale_factor=1, reduced_motion="reduce")
    page.route("**/*", lambda route: route.fulfill(path=game, content_type="text/html; charset=utf-8")
               if route.request.url == URL else route.abort())
    page.add_init_script(
        init_script + '\nwindow.requestAnimationFrame = () => 0; '
        'localStorage.hiiuSettings = JSON.stringify({opening:false,menu:false,quality:1,weather:2});'
    )
    page.goto(URL, timeout=180000)
    page.evaluate("""() => {
        if (!renderer || lite) throw Error("Detailne WebGL-vaade puudub");
        canvas.style.visibility = "hidden";
    }""")
    return page


def sheet_font(size):
    for family in ("DejaVuSans.ttf", "arial.ttf", "LiberationSans-Regular.ttf", "Helvetica.ttc"):
        try:
            return ImageFont.truetype(family, size)
        except OSError:
            continue
    raise RuntimeError("Lisa süsteemi DejaVu Sans või Arial, et eestikeelsed sildid oleksid loetavad.")


def contact_sheet(output, before):
    tile_w, tile_h, row_label = 384, 216, 158
    padding, header = 10, 48
    row_h = tile_h * (2 if before else 1) + padding
    size = (row_label + len(SCENES) * (tile_w + padding), header + len(VIEWS) * row_h + padding)
    sheet = Image.new("RGB", size, "#111b22")
    draw = ImageDraw.Draw(sheet)
    bold = sheet_font(20)
    small = sheet_font(14)
    for column, (_, label, *_rest) in enumerate(SCENES):
        x = row_label + column * (tile_w + padding)
        draw.text((x, 13), label, font=bold, fill="#ecf2f3")
    for row, (key, name, *_rest) in enumerate(VIEWS):
        y = header + row * row_h
        draw.text((12, y + 11), name, font=small, fill="#ecf2f3")
        versions = ((before, "Enne"), (output, "Pärast")) if before else ((output, ""),)
        for column, (scene, *_scene) in enumerate(SCENES):
            x = row_label + column * (tile_w + padding)
            for idx, (folder, label) in enumerate(versions):
                top = y + idx * tile_h
                with Image.open(folder / f"{key}-{scene}.png") as frame:
                    sheet.paste(frame.convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS), (x, top))
                if label:
                    draw.rectangle((x, top, x + 72, top + 23), fill="#111b22")
                    draw.text((x + 5, top + 3), label, font=small, fill="#ecf2f3")
    sheet.save(output / "vordluspildid.jpg", quality=89, optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game", type=Path, default=ROOT / "Hiiumaa.html")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--before", type=Path)
    parser.add_argument("--hardware", action="store_true", help="Käivita Chromiumi riistvarakiirendusega.")
    args = parser.parse_args()
    game = args.game.resolve()
    output = args.output.resolve()
    before = args.before.resolve() if args.before else None
    expected_names = {f"{key}-{scene}" for key, *_ in VIEWS for scene, *_ in SCENES}
    baseline = None
    if before:
        if before == output or not (before / "foto.json").is_file() or not all(
            (before / f"{name}.png").is_file() for name in expected_names
        ):
            parser.error("--before peab olema teine kaust kõigi 40 pildi ja foto.json failiga")
        baseline = json.loads((before / "foto.json").read_text(encoding="utf-8"))
    output.mkdir(parents=True, exist_ok=True)
    angles = {}
    with sync_playwright() as pw:
        flags = ["--enable-gpu", "--disable-software-rasterizer"] if args.hardware else ["--enable-unsafe-swiftshader"]
        with pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                channel="chromium" if args.hardware and not os.getenv("CHROMIUM") else None,
                                args=flags) as browser:
            page = load_game(browser, game)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            for key, name, eye, target, local in VIEWS:
                for scene, _, hour, weather, season in SCENES:
                    state = page.evaluate(SET_VIEW, dict(eye=eye, target=target, local=local,
                                                         hour=hour, weather=weather, season=season))
                    if (abs(state["hour"] - hour) > .001 or state["winter"] != season
                            or (state["rain"] > .8) != (weather == 1)):
                        raise RuntimeError(f"Vale aeg või ilm: {name}, {scene}, {state}")
                    label = f"{key}-{scene}"
                    angles[label] = state
                    if baseline and state != baseline["frames"].get(label):
                        raise RuntimeError(f"Kaamera või ilm muutus võrreldes lähtepildiga: {label}")
                    page.evaluate(DRAW)
                    page.evaluate(DRAW)
                    page.screenshot(path=output / f"{label}.png")
                print(name, flush=True)
            if errors:
                raise RuntimeError("\n".join(errors))
    data = {"sha256": hashlib.sha256(game.read_bytes()).hexdigest(), "viewport": VIEWPORT, "frames": angles}
    (output / "foto.json").write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    contact_sheet(output, before)
    print(output / "vordluspildid.jpg")


if __name__ == "__main__":
    main()
