"""The walk-in car salon: door, walls, show cars, sales desk and delivery outside."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM"),
        args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(viewport={"width": 1000, "height": 650})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""localStorage.hiiuSettings=JSON.stringify({
        opening:false,menu:false,quality:2
    }); requestAnimationFrame=()=>0;""")
    page.goto(game.as_uri(), timeout=200000)
    page.evaluate("""() => {
        window.stand = (u, v, du = 0, dv = -1) => {
            intro = null; keys = {}; route = []; velocity = 0;
            Object.assign(s, {stage:5, foot:true, car:false, ride:false, scooter:false});
            [s.x, s.y] = shopPlan.at(u, v);
            const [a, b] = shopPlan.at(u + du, v + dv);
            yaw = camYaw = Math.atan2(a - s.x, s.y - b);
        };
        // Where the hero stands, in the shop's own directions.
        window.spot = () => [shopPlan.x - s.x, shopPlan.z - s.y];
        window.run = seconds => {
            for (let i = 0; i < seconds * 60; i++) {
                clock += 1 / 60;
                update(1 / 60);
                animateSalon(1 / 60);
            }
        };
        s.money = 100000;
    }""")

    def walk(u, v, du, dv, seconds=3):
        page.evaluate("([u,v,du,dv]) => stand(u, v, du, dv)", [u, v, du, dv])
        page.keyboard.down("w")
        page.evaluate("n => run(n)", seconds)
        page.keyboard.up("w")
        return page.evaluate("spot()")

    # The closed door stops the hero; Ä only sets the way there.
    assert walk(0, 4.6, 0, -1)[1] > 3.5 and page.evaluate("!inSalon()")
    page.evaluate("stand(0, 4.4)")
    page.keyboard.press("'")
    assert page.evaluate("!bmwOpen && !!waypoint")
    # E opens it and W walks in.
    page.keyboard.press("e")
    page.evaluate("run(1)")
    page.keyboard.down("w")
    page.evaluate("run(1.5)")
    page.keyboard.up("w")
    assert page.evaluate("inSalon() && !bmwOpen")
    # Walls, show cars and the desk block.
    assert walk(0, 1, 0, -1)[1] > -2.0      # desk
    assert walk(0, 0, -1, 0)[0] > -2.7      # left car
    assert walk(0, 0, 1, 0)[0] < 2.7        # right car
    assert walk(2, -2.6, 0, -1)[1] > -3.0   # back wall
    assert walk(2, 2, 0, 1)[1] < 3.0        # front window
    assert walk(5.2, 1, 1, 0)[0] < 5.9      # side wall
    assert walk(0, 0, 0, 1)[1] > 3.5        # the way out is open from inside
    assert page.evaluate("salon.cars.length === 2 && salon.cars.every(c => !c.userData.driver.visible && !parked.includes(c))")
    # Buying happens at the desk, and the car waits outside on a free spot.
    page.evaluate("stand(0, -1.4)")
    page.keyboard.press("e")
    assert page.evaluate("bmwOpen")
    page.keyboard.press("Enter")
    assert page.evaluate("""() => !bmwOpen && !s.car && inSalon() && s.bmws.length === 1
        && ownedAuto(myCar) && !inSalon(...s.carAt) && !blocked(s.carAt[0], s.carAt[1])""")
    page.evaluate("[s.x, s.y] = s.carAt")
    page.keyboard.press("g")
    assert page.evaluate("s.car && ownedAuto(myCar)")
    # A game saved inside loads beside the house, not stuck in it.
    page.evaluate("() => { leaveCar(); stand(0, 0); save(); }")
    # Chromium sometimes gives a reloaded file:// page old storage, so hand the save over ourselves.
    page.add_init_script("localStorage.hiiu1=" + json.dumps(page.evaluate("save(), localStorage.hiiu1")))
    page.reload(timeout=200000)
    assert page.evaluate("!blocked(s.x, s.y) && s.bmws.length === 1")
    assert not errors, errors
    browser.close()

print("Salon door, collisions, desk purchase and delivery OK")
