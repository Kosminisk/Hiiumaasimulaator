"""Check both workshop exhaust upgrades, the flash trigger and the local feed."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(viewport={"width": 1000, "height": 650})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""localStorage.hiiuSettings = JSON.stringify({
        opening:false, menu:false, quality:2
    }); requestAnimationFrame = () => 0;""")
    page.goto(game.as_uri(), timeout=200000)
    assert page.evaluate("!!renderer")
    page.evaluate("""() => {
        const {at} = atlas().find(pin => pin.name === "Pompsude garaaž");
        Object.assign(s, {x:at[0], y:at[1], car:true, foot:false, ride:false,
            scooter:false, carAt:[at[0],at[1],0], money:1200});
        resetCarMotion();
        route = []; velocity = 0;
    }""")
    page.keyboard.press("j")
    page.keyboard.press("ArrowUp")
    assert page.evaluate("workshop.open && workshopRows[workshop.row].id === 'exhaust'")
    page.keyboard.press("ArrowRight")
    assert page.evaluate("partLevel('exhaust') === 0 && s.money === 1200")
    page.keyboard.press("Enter")
    assert page.evaluate("partLevel('exhaust') === 1 && s.money === 900")
    page.keyboard.press("Enter")
    assert page.evaluate("s.money === 900")
    page.keyboard.press("Escape")
    assert not page.evaluate("workshop.open")

    def exercise(level, expected):
        assert page.evaluate("""({level, expected}) => {
            if (partLevel("exhaust") !== level) return false;
            const dt = 1/60;
            resetCarMotion();
            velocity = 19;
            motor.car = null;
            keys = {w:true};
            let loaded = 0;
            for (let frame=0; frame<180 && loaded<.18; frame++) {
                driveCar(0,1,dt);
                tickExhaustFlash(dt);
                const high = telemetry.rpm >= telemetry.maxRpm*.59 && !motor.change;
                loaded = high ? loaded+dt : 0;
            }
            if (loaded<.18 || pipeFlash.mesh?.visible) return false;
            keys = {};
            driveCar(0,0,dt);
            tickExhaustFlash(dt);
            if (!!pipeFlash.mesh?.visible !== expected) return false;
            if (expected) {
                const {shell,outlet} = myCar.userData;
                const actual = pipeFlash.mesh.position;
                if (pipeFlash.mesh.parent!==shell || Math.abs(actual.z-outlet.z)>.03 ||
                    Math.abs(actual.x-outlet.x)>.01 || carDamage()) return false;
                for(let i=0;i<12;i++) tickExhaustFlash(dt);
                if (pipeFlash.mesh.visible) return false;
            }
            velocity = 0;
            return true;
        }""", {"level": level, "expected": expected}), f"Flash behavior for level {level}"

    exercise(1, False)
    page.keyboard.press("j")
    page.keyboard.press("ArrowUp")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Enter")
    assert page.evaluate("partLevel('exhaust') === 2 && s.money === 600")
    page.keyboard.press("Escape")
    exercise(2, True)
    page.evaluate("""() => {
        const plate = myCar.userData.look[1], factory = s.builds[plate], dt = .1;
        const check = (pass, label) => {if(!pass) throw Error(label)};
        const run = () => {for(let n=0;n<24;n++) community.tick(dt)};
        Object.assign(s, {x:places[0][0], y:places[0][1], islandSeconds:0});
        Object.assign(telemetry,{throttle:1,rpm:4700,maxRpm:6600});
        velocity = 14; motor.car = myCar;
        community.tick(0);
        const first = s.feed[0].text;
        s.builds[plate] = {...factory, exhaust:0};
        run();
        check(s.feed[0].text===first && !s.quietUntil, "Stock exhaust generated a complaint");
        s.builds[plate] = {...factory, exhaust:1};
        run();
        check(s.feed[0].text!==first && s.quietUntil===100 && s.unread>0, "No loud exhaust complaint");
        const message = s.feed[0].text;
        run();
        check(s.feed[0].text===message, "Noise cooldown did not prevent duplicate complaint");
        community.open();
        check(community.panel.querySelector("article p").textContent===message, "Local feed omitted complaint");
        community.close();
        s.builds[plate] = factory;
        save();
    }""")
    page.reload(timeout=200000)
    assert page.evaluate("""partLevel("exhaust") === 2 && s.money === 600 &&
        s.quietUntil === 100 && s.feed[0].text.startsWith("Kärdla Selver ·")""")
    assert not errors, errors
    browser.close()

print("Exhaust kit purchase, throttle-lift flash, local noise complaint and save OK")
