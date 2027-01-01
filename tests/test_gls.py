"""Check buying, saving and using the GLS suspension recovery mode."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"
url = "http://localhost/Hiiumaa.html"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(viewport={"width": 1000, "height": 650})
    # Give the save/reload test a stable origin across browser versions.
    page.route(url, lambda route: route.fulfill(path=game, content_type="text/html; charset=utf-8"))
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""localStorage.hiiuSettings=JSON.stringify({
        opening:false,menu:false,quality:2
    }); requestAnimationFrame=()=>0;""")
    page.goto(url, timeout=200000)
    assert page.evaluate("""() => {
        if (!renderer) return false;
        Object.assign(s, {x:dealerDesk[0],y:dealerDesk[1],foot:true,car:false,
            ride:false,scooter:false,money:100000});
        route=[]; velocity=0;
        return nearDesk();
    }""")
    page.keyboard.press("e")
    page.keyboard.press("ArrowLeft")
    assert page.evaluate("bmwOpen && bmwShop[bmwStudio.at].kind === 'gls'")
    page.keyboard.press("Enter")
    assert page.evaluate("""() => {
        const {look, wheels, shell, size} = myCar.userData;
        return !s.car && !bmwOpen && s.money===12000 && s.bmws.includes('gls') &&
            look[2]==='gls' && wheels.length===4 && carSpec().drive==='a' &&
            fuelLeft()===90 && size.originalCabin && shell.children.some(mesh => mesh.userData.whole);
    }""")
    saved = page.evaluate("() => { const {carLook, bmws, money} = JSON.parse(localStorage.hiiu1); return [carLook[2], bmws, money]; }")
    assert saved == ["gls", ["gls"], 12000], saved
    # Chromium sometimes gives a reloaded file:// page old storage, so hand the save over ourselves.
    page.add_init_script("localStorage.hiiu1=" + json.dumps(page.evaluate("save(), localStorage.hiiu1")))
    page.reload(timeout=200000)
    restored = page.evaluate("[myCar.userData.look[2], s.bmws, s.money]")
    assert restored == saved, restored
    page.evaluate("""() => {
        resetCarMotion();
        Object.assign(s,{x:300,y:495,car:true,foot:false,ride:false,scooter:false,damage:{},fuel:{}});
        keys={}; route=[]; velocity=0; yaw=0;
        placeCar(myCar,s.x,s.y,yaw);
    }""")
    page.keyboard.press("5")
    motion = page.evaluate("""() => {
        let low=Infinity, high=-Infinity;
        for(let i=0;i<100;i++){
            clock+=1/60;
            update(1/60);
            updateCars(1/60);
            const y=myCar.userData.shell.position.y;
            low=Math.min(low,y);
            high=Math.max(high,y);
        }
        return {low,high,x:s.x,z:s.y,velocity,damage:carDamage()};
    }""")
    assert motion["high"] - motion["low"] > .045 and motion["damage"] == 0, motion
    assert abs(motion["x"] - 300) < .02 and abs(motion["z"] - 495) < .02, motion
    page.keyboard.press("5")
    assert page.evaluate("""() => {
        for(let i=0;i<60;i++){
            clock+=1/60;
            update(1/60);
            updateCars(1/60);
        }
        return Math.abs(myCar.userData.shell.position.y)<.01;
    }""")
    assert not errors, errors
    browser.close()

print("GLS dealer, ownership, reload and stationary suspension recovery OK")
