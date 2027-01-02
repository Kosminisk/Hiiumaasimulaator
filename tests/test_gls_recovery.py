"""Run after tools/pack.py: python tests/test_gls_recovery.py."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


audit = r"""() => {
    const assert = (ok, message) => { if (!ok) throw Error(message); };
    const dt = 1/60;
    const gls = dealerFleet.gls && carBodies.gls;
    myCar = vehicle([0x23252a, "600 TST", gls ? "gls" : "pickup"]);
    // The existing AWD rig also isolates the mode from the new Blender export.
    myCar.userData.look[2] = "gls";
    s.car = true;
    s.foot = false;
    const spots = {};
    for (let x = MAP.x + 30; x < MAP.x + MAP.w - 30; x += 20) {
        for (let z = MAP.z + 30; z < MAP.z + MAP.h - 30; z += 20) {
            const { name } = getSurfaceAt(x, z);
            if (name === "grass" && !Array.from({length: 8}, (_, i) => z - 2 * i).every(p =>
                getSurfaceAt(x, p).name === "grass" && !blocked(x, p) && ground(x, p) > SEA + 0.4 &&
                Math.abs(ground(x, p) - ground(x, z)) < 0.5)) continue;
            if (!spots[name] && ground(x, z) > SEA + 0.4 && !blocked(x, z) &&
                !rampHeight(x, z) && !trunkHit(x, z, x, z - 15, 0, 1.1, 2.5)) spots[name] = [x, z];
        }
        if (spots.asphalt && spots.grass) break;
    }
    assert(spots.grass && spots.asphalt, "No test sites for GLS recovery");
    const key = () => {
        for (const type of ["keydown", "keyup"]) {
            const event = new KeyboardEvent(type, { key: "5", code: "Digit5" });
            window.dispatchEvent(event);
        }
    };
    const prepare = (spot) => {
        resetCarMotion();
        motor.car = null;
        [s.x, s.y] = spot;
        placeCar(myCar, s.x, s.y, 0);
        velocity = yaw = 0;
        route = [];
        keys = {};
    };
    const run = (spot, active) => {
        prepare(spot);
        if (active) key();
        keys.w = true;
        for (let i = 0; i < 20; i++) {
            driveCar(0, 0.8, dt);
            tickGlsRecovery(dt);
            assert(!ride.air && !ride.vy, "Suspension changed the physical flight state");
        }
        return velocity;
    };
    const normal = run(spots.grass, false), assist = run(spots.grass, true);
    assert(assist > normal + 0.08 && assist < normal + 0.42, "Unexpected grass assistance");
    const paved = run(spots.asphalt, false), pavedMode = run(spots.asphalt, true);
    assert(Math.abs(paved - pavedMode) < 1e-8, "Applied recovery traction to asphalt");

    prepare(spots.grass);
    key();
    keys.w = true;
    let lift = 0, peak = 0;
    for (let i = 0; i < 180; i++) {
        clock += dt;
        update(dt);
        updateCars(dt);
        lift = Math.max(lift, myCar.userData.shell.position.y);
        peak = Math.max(peak, Math.hypot(velocity, ride.side));
        assert(glsRecovery.left > 0, "Full throttle turned recovery off before reaching firm ground");
        assert(!ride.air, "Pulsing suspension took tyres off the ground");
    }
    const distance = Math.hypot(s.x - spots.grass[0], s.y - spots.grass[1]);
    assert(lift > 0.21 && lift < 0.26, "Unexpected body travel");
    assert(distance > 6 && peak > 2.8 && peak < 3.8, "Recovery did not keep a steady crawl");

    prepare(spots.grass);
    key();
    assert(glsRecovery.left > 0, "Recovery did not start via the keyboard");
    key();
    assert(!glsRecovery.left, "Recovery did not stop via the keyboard");
    key();
    velocity = 5.3;
    tickGlsRecovery(dt);
    assert(!glsRecovery.left, "Recovery did not stop at speed");

    velocity = 0;
    key();
    for (let i = 0; i < 481; i++) tickGlsRecovery(dt);
    assert(!glsRecovery.left, "Recovery missed its timeout");
    myCar.userData.look[2] = "pickup";
    key();
    assert(!glsRecovery.left, "Non-GLS vehicle accepted recovery");
    myCar.userData.look[2] = "gls";

    prepare(spots.grass);
    key();
    const [x, z] = spots.grass;
    const wall = [x, z - 4.5, 12, 0.15];
    obstacles.push(wall);
    keys.w = true;
    for (let i = 0; i < 120; i++) {
        tickGlsRecovery(dt);
        update(dt);
    }
    obstacles.splice(obstacles.indexOf(wall), 1);
    assert(s.y > z - 4.5, "Recovery went through the wall");
    leaveCar();
    assert(!glsRecovery.left && !glsRecovery.blend, "Recovery survived leaving the car");
    const parkedAt = s.carAt.slice();
    s.x = parkedAt[0] + 8;
    s.y = parkedAt[1];
    key();
    assert(!glsRecovery.left, "Distant player started recovery");
    s.x = parkedAt[0] + 2;
    runaway.at = s.carAt;
    runaway.v = 1;
    key();
    assert(!glsRecovery.left, "Started recovery while the parked car was rolling");
    runaway.v = 0;
    key();
    assert(glsRecovery.left > 0, "Recovery did not start from beside the parked GLS");
    let parkedLift = 0;
    for (let i = 0; i < 90; i++) {
        clock += dt;
        updateCars(dt);
        parkedLift = Math.max(parkedLift, myCar.userData.shell.position.y + (myCar.userData.drop || 0));
        assert(!s.car && s.carAt.every((value, i) => value === parkedAt[i]), "Parked recovery moved the car");
    }
    assert(parkedLift > .21 && parkedLift < .26, "Parked GLS did not bounce");
    key();
    assert(!glsRecovery.left, "Could not stop recovery from beside the GLS");
    return {normal, assist, lift, peak, distance, parkedLift, chassis: gls ? "gls" : "pickup fixture"};
}"""


def main():
    html = (Path(__file__).resolve().parents[1] / "Hiiumaa.html").read_bytes()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 640, "height": 400})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("http://localhost/Hiiumaa.html",
                   lambda route: route.fulfill(content_type="text/html; charset=utf-8", body=html))
        page.add_init_script(
            "requestAnimationFrame=()=>0; "
            "localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})"
        )
        page.goto("http://localhost/Hiiumaa.html", timeout=120000)
        assert page.evaluate("!!renderer"), "3D startup failed"
        print(page.evaluate(audit))
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
