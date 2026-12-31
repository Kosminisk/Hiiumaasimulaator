"""Twenty simulated minutes of driving, changing cars, walking and opening panels."""
import os
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright


def test_endurance():
    game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"
    start = monotonic()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM"),
            args=["--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
        )
        page = browser.new_page(viewport={"width": 320, "height": 200})
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.add_init_script("""{
            window.requestAnimationFrame = () => 0;
            localStorage.hiiuSettings = JSON.stringify({opening:false, menu:false, quality:2});
            // Count real scheduled sources, including loops, without retaining nodes.
            window.sources = {started:0, ended:0};
            for (const type of [OscillatorNode, AudioBufferSourceNode, ConstantSourceNode]) {
                const start = type.prototype.start;
                type.prototype.start = function(...args) {
                    start.apply(this, args);
                    sources.started++;
                    this.addEventListener("ended", () => sources.ended++, {once:true});
                };
            }
        }""")
        url = "http://localhost/Hiiumaa.html"
        page.route(url, lambda route: route.fulfill(path=game, content_type="text/html"))
        page.goto(url, timeout=300000)
        ev, press = page.evaluate, page.keyboard.press
        assert ev("!!renderer && !mapOpen && lite"), errors
        print("Loaded", round(monotonic()-start, 1), "s", flush=True)
        ev("""() => {
            // Two owned cars on opposite ends of Kärdla's runway. Only the
            // initial setup places anything directly. Repeat the same views
            // so streaming new scenery doesn't look like leaking GPU resources.
            for (const [kind, x, direction] of [["e46",835,1], ["passat",965,-1]]) {
                const {colour, plate} = bmwShop.find(a => a.kind === kind);
                s.bmws.push(kind);
                parkCar(vehicle([colour,plate,kind]), x, runway[1], direction * Math.PI / 2);
            }
            Object.assign(s, {x:838, y:runway[1], foot:true});
            window.trip = {ticks:0, driven:0, walked:0};
            window.advanceTrip = ([ticks, draw]) => {
                for (let n=0; n<ticks || (route.length && n<ticks*3); n++) {
                    if (optionsPanel.open || mapOpen || book.open || workPanel || s.jail)
                        throw Error("Unexpected pause at tick " + trip.ticks);
                    clock += .1;
                    const x=s.x, z=s.y;
                    for (let j=0; j<3; j++) update(1/30);
                    trip[s.car ? "driven" : "walked"] += Math.hypot(s.x-x, s.y-z);
                    trip.ticks++;
                    const done = n+1 >= ticks && !route.length;
                    // Sample vehicle, avatar and audio updates once per second
                    // and full GPU frames for each driver and the phone view.
                    if (done || n%10 === 0) {
                        if (draw && done) renderWorld(.1);
                        else {
                            updateCars(.1);
                            animatePlayer(.1);
                            updateGps();
                        }
                        vehicleSounds.tick();
                        ambience.tick();
                    }
                }
            };
        }""")

        def travel(x, ticks, draw=False):
            ev("x => setWaypoint(x, runway[1])", x)
            ev("go(...waypoint)")
            assert ev("route.length > 0"), (x, ev("[s.x, s.y, message]"))
            ev("advanceTrip", [ticks, draw])
            assert ev("x => !route.length && dist(x,runway[1]) < 1", x), (
                x, ev("[s.x,s.y,route.length,message]"))

        samples = []
        for lap in range(12):
            for kind, home, other, sign in [("e46", 835, 965, 1), ("passat", 965, 835, -1)]:
                press("g")
                assert ev("s.car && myCar.userData.look[2]") == kind
                if lap == 0:
                    page.keyboard.down("w")
                    ev("advanceTrip", [15, True])
                    page.keyboard.up("w")
                    assert ev("Math.abs(velocity) > 1")
                press("h")
                for run in range(3):
                    travel(other - sign*20, 60)
                    travel(home, 60, draw=run == 2)
                press("g")
                assert ev("s.foot && !s.car")
                # Short walking waypoints stay by the runway. A single distant
                # waypoint sends the pedestrian into passing road traffic.
                for offset in (32, 64, 96, 126):
                    travel(home + sign*offset, 40)
            press("p")
            assert ev("phone")
            ev("advanceTrip", [5, True])
            press("m")
            assert ev("mapOpen && !phone")
            ev("drawIsland()")
            press("m")
            assert ev("!mapOpen")
            press("Escape")
            assert ev("optionsPanel.open")
            press("Escape")
            assert ev("!optionsPanel.open")
            assert not errors, errors
            sample = ev("""() => {
                const {geometries,textures} = renderer.info.memory;
                if (renderer.getContext().isContextLost() || audioCtx.state !== "running")
                    throw Error("Lost WebGL or audio context");
                return {geometries,textures,sounds:sources.started-sources.ended};
            }""")
            samples.append(sample)
            print(lap+1, sample, round(monotonic()-start, 1), "s", flush=True)

        trip = ev("({...trip,...sources})")
        print(trip)
        assert trip["ticks"] >= 12000 and trip["driven"] > 14000 and trip["walked"] > 2900
        assert trip["ended"] >= 40, "Short bell sounds failed to stop"
        # Allow lazy loading during the first four laps, then bound growth
        # across eight further repetitions, including transient sound effects.
        for key, allowance in {"geometries": 8, "textures": 4, "sounds": 4}.items():
            baseline = max(sample[key] for sample in samples[:4])
            peak = max(sample[key] for sample in samples[4:])
            assert 0 < baseline and peak <= baseline + allowance, (key, baseline, peak)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    test_endurance()
