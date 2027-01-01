"""Mõõda Hiiumaad 1920 × 1080 sisemise renderdusega päris GPU-l.

python tests/joudlus.py --foto ../pleo-gfx-foto/tests/foto.py --output /tmp/joudlus.json
"""
import argparse
import hashlib
import importlib.util
import json
import math
import os
from pathlib import Path
from statistics import mean, median

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SIZE = {"width": 1920, "height": 1080}
SETUP = """() => {
    const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    if (!name || /swiftshader|llvmpipe|software|basic render|warp/i.test(name))
        throw Error("Päris GPU puudub: " + name);
    const stockSize = [renderer.domElement.width, renderer.domElement.height];
    renderer.setSize(1920, 1080, false);
    resizePost(1920, 1080);
    const buffer = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    if (frameTarget.width !== 1920 || frameTarget.height !== 1080 || buffer.join() !== "1920,1080")
        throw Error("Renderduspuhver ei ole 1920 × 1080");
    renderer.info.autoReset = false;
    return {gpu:name, stockSize, buffer, three:T.REVISION, browser:navigator.userAgent};
}"""

SAMPLE = """async ({seconds, drive, disabled, syncOnly}) => {
    const gl = renderer.getContext();
    const previous = animatePlayer;
    const eye = camera.position.clone(), rotation = camera.quaternion.clone();
    if (!drive) {
        animatePlayer = dt => {
            previous(dt);
            camera.position.copy(eye);
            camera.quaternion.copy(rotation);
            camera.updateMatrixWorld(true);
        };
        const facing = camera.getWorldDirection(new T.Vector3());
        camYaw = yaw = Math.atan2(facing.x, -facing.z);
    }
    const saved = {fog:prefs.fog, bloom:prefs.bloom, reflections:prefs.reflections,
        shadows:renderer.shadowMap.enabled};
    if (disabled === "shadows") renderer.shadowMap.enabled = false;
    else if (disabled) prefs[disabled] = false;
    const start = [s.x, s.y], frames = [];
    let distance = 0, lastX = s.x, lastZ = s.y;
    let began, last;
    try {
        await new Promise((resolve, reject) => {
            function tick(now) {
                try {
                    if (began === undefined) began = last = now;
                    const elapsed = now-began, gap = now-last;
                    if (gap > 0) {
                        const dt = Math.min(0.1,gap/1000);
                        clock += dt;
                        if (drive) for(let i=0;i<3;i++) update(dt/3);
                        distance += Math.hypot(s.x-lastX,s.y-lastZ);
                        lastX=s.x; lastZ=s.y;
                        const begin = performance.now();
                        renderer.info.reset();
                        if (syncOnly) {
                            reflectSea();
                            presentView();
                            gl.finish();
                        } else renderWorld(dt);
                        const {calls,triangles} = renderer.info.render;
                        if (elapsed >= 1100) frames.push([gap, calls, triangles, performance.now()-begin]);
                    }
                    last = now;
                    if (elapsed >= 1100 + 1000*seconds) resolve();
                    else window.measureFrame(tick);
                } catch (error) { reject(error); }
            }
            window.measureFrame(tick);
        });
    } finally {
        animatePlayer = previous;
        Object.assign(prefs, {fog:saved.fog,bloom:saved.bloom,reflections:saved.reflections});
        renderer.shadowMap.enabled = saved.shadows;
    }
    if (document.hidden || lite) throw Error("Vahekaart peitus või detailne režiim lülitus välja");
    return {frames, start, end:[s.x,s.y], distance};
}"""

START_DRIVE = """() => {
    const from = places[0], to = places[4];
    const at = roadSpot(from[0],from[1]);
    Object.assign(s,{x:at[0],y:at[1],foot:false,car:true,ride:false,scooter:false,damage:{},fuel:{}});
    resetCarMotion();
    prefs.season = 0;
    setWeatherMode(2);
    wetness.value = 0;
    s.islandSeconds = ((12-15-1/3+24)%24)*120;
    atmosphereTick(0);
    go(to[0],to[1]);
    if (!route.length) throw Error("Selveri ja Kõpu vaheline marsruut puudub");
    const next = route.at(-1);
    camYaw = yaw = Math.atan2(next[0]-s.x,s.y-next[1]);
    return myCar.userData.look[2] || "e36";
}"""


def load_foto(path):
    module = importlib.util.spec_from_file_location("hiiumaa_foto", path)
    if not module or not module.loader:
        raise RuntimeError(f"Fototööriista ei leitud: {path}")
    foto = importlib.util.module_from_spec(module)
    module.loader.exec_module(foto)
    return foto


def summarize(sample):
    frames = sample["frames"]
    if not frames or min(frame[1] for frame in frames) <= 0:
        raise RuntimeError("Renderdatud kaadrite andmed puuduvad")
    frame_times, calls, triangles, wall = zip(*frames)
    worst = sorted(frame_times, reverse=True)[:max(1, math.ceil(len(frames) * .01))]
    return {"fps": 1000 / mean(frame_times), "low_1pct": 1000 / mean(worst),
            "calls": mean(calls), "triangles": mean(triangles), "median_ms": median(wall),
            "samples": len(frames), "distance": sample["distance"], "end": sample["end"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--foto", type=Path, default=ROOT / "tests/foto.py")
    parser.add_argument("--game", type=Path, default=ROOT / "Hiiumaa.html")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--seconds", type=float, default=5)
    parser.add_argument("--drive-seconds", type=float, default=60)
    args = parser.parse_args()
    if min(args.seconds, args.drive_seconds) <= 0:
        parser.error("Mõõtmise kestus peab olema suurem kui 0")
    foto = load_foto(args.foto)
    game = args.game.resolve()
    results = {"sha256": hashlib.sha256(game.read_bytes()).hexdigest(), "views": {},
               "seconds_per_view": args.seconds, "drive_seconds": args.drive_seconds}
    with sync_playwright() as pw:
        executable = os.getenv("CHROMIUM")
        with pw.chromium.launch(executable_path=executable, channel=None if executable else "chromium",
                                args=["--enable-gpu", "--disable-software-rasterizer"]) as browser:
            page = foto.load_game(browser, game, SIZE,
                                  "window.measureFrame = window.requestAnimationFrame.bind(window);")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            results["device"] = page.evaluate(SETUP)
            print(results["device"], flush=True)

            def sample(seconds, drive=False, disabled=None, sync_only=False):
                return summarize(page.evaluate(SAMPLE, {"seconds": seconds, "drive": drive,
                                                       "disabled": disabled, "syncOnly": sync_only}))

            def view(item):
                _, _, eye, target, local = item
                page.evaluate(foto.SET_VIEW, dict(eye=eye, target=target, local=local,
                                                 hour=12, weather=2, season=0))

            for item in foto.VIEWS:
                view(item)
                key, name, *_ = item
                results["views"][key] = {"name": name, **sample(args.seconds)}
                print(name, results["views"][key], flush=True)
            view(foto.VIEWS[0])
            results["repeat_first_view"] = sample(args.seconds)
            print("Esimene vaade kordusel", results["repeat_first_view"], flush=True)
            model = page.evaluate(START_DRIVE)
            results["drive"] = {"car": model, **sample(args.drive_seconds, drive=True)}
            if results["drive"]["distance"] < args.drive_seconds * 6:
                raise RuntimeError(f"Auto ei läbinud mõõtesõitu: {results['drive']}")
            print("Sõit", results["drive"], flush=True)
            item = max(foto.VIEWS, key=lambda row: results["views"][row[0]]["median_ms"])
            page.evaluate("route=[];resetCarMotion();velocity=0;keys={};")
            results["profile"] = {"view": item[1]}
            # Use blocking submission + GPU completion for ablations. These
            # medians characterize the frame cost, not presentation FPS.
            for disabled in (None, "shadows", "reflections", "fog", "bloom"):
                view(item)
                key = disabled or "full"
                results["profile"][key] = sample(2.5, disabled=disabled, sync_only=True)
                print(key, results["profile"][key], flush=True)
            if errors:
                raise RuntimeError("\n".join(errors))
    args.output.parent.mkdir(exist_ok=True, parents=True)
    args.output.write_text(json.dumps(results, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
