"""Check the drift pad approach, safety blocks, practice points and save."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/Hiiumaa.html"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(viewport={"width": 960, "height": 620})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(
        "localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})"
    )
    page.goto(url, timeout=200000)
    scores = page.evaluate("""() => {
        const check = (condition, name) => { if (!condition) throw Error(name); };
        check(renderer && scene.getObjectByName('Driftiplats'), 'Missing 3D drift pad');
        const pin = atlas().find(one => one.name === 'Driftiplats');
        check(pin?.at.join() === '780,286', 'Drift pad search pin');
        const [x, z, width, depth] = driftPad;
        const panels = scene.getObjectByName('Driftiplats').children.filter(one => one.name === 'Driftiplatsi väravasilt');
        check(panels.length===2 && panels.some(p=>p.rotation.y===0) && panels.some(p=>p.rotation.y===Math.PI),
              'The gate should show readable signs from both directions');
        check(width*2===64 && depth*2===58, 'Expected 64 by 58 metre practice area');
        for (const side of [-1, 1]) for (let a = -depth + 4; a < depth - 4; a += 2)
            check(dryGround(x + side * (width - 3), z + a) && paved(x + side * (width - 3), z + a),
                  'Incomplete paved extension at ' + a);
        const sampleStep = storyDrives.find(plan => plan.title === "Kivi taevast").steps.find(step => step.hide);
        const mark = spotOf(sampleStep.to), cover = hidingPlace(mark);
        check(cover && !blocked(...cover) && routePart(mark, cover, false)?.length,
              "The Paluküla sample has no reachable hiding spot beside the pad");
        for (let v=264; v<299; v++) {
            check(dryGround(x,v) && paved(x,v) && !blocked(x,v), 'Blocked approach at '+v);
        }
        check(routePart([x,264],pin.at,false)?.length, 'GPS route to the pad');
        check(!trunkHit(x,278,x,286,Math.PI,0.9,2), 'A solid object blocks the entrance');
        check(trunkHit(x,z+depth-6,x,z+depth+2,Math.PI,0.9,2), 'Safety blocks do not stop a car');
        check(trunkHit(x-13,z-11,x-13,z,Math.PI,0.9,2), 'Infield tyres have no contact');
        Object.assign(s,{x, y:265, car:true, foot:false, ride:false, scooter:false, carAt:[x,265,Math.PI], damage:{}, fuel:{}});
        keys={w:true}; route=[]; yaw=Math.PI; velocity=0; resetCarMotion();
        for (let i=0;i<420 && s.y<287;i++) update(1/60);
        check(s.y>=287 && Math.abs(s.x-x)<2 && carDamage()===0, 'Could not drive through the entrance');

        const slide = () => {
            resetCarMotion();
            Object.assign(s,{x:759,y:285,damage:{},fuel:{}});
            yaw=Math.PI/2; velocity=21; keys={w:true,d:true}; route=[];
            for (let i=0;i<15;i++) update(1/60);
            keys[' ']=true;
            for (let i=0;i<42;i++) update(1/60);
            check(onDriftPad(s.x,s.y) && ride.points>0 && carDamage()===0, 'Course could not register an actual handbrake slide');
            return Math.round(ride.points);
        };
        const summerSlide=slide();
        const sample = (a,b) => {
            resetCarMotion(); s.x=a; s.y=b; velocity=8; ride.side=2.6;
            for(let i=0;i<120;i++) driftScore(1/60);
            const points=ride.points;
            velocity=0; ride.side=0;
            for(let i=0;i<95;i++) driftScore(1/60);
            return points;
        };
        s.drift=0;
        const money=s.money, outside=sample(700,z);
        check(outside>0 && s.drift===0,'Short public-road slide became a record');
        const summer=sample(x,z), first=s.drift;
        check(summer>=100 && first===Math.round(summer),'Practice score was not recorded');
        check(s.money===money,'Unexpected economy change');
        prefs.season=1; atmosphereTick(0);
        const winterSlide=slide(), winter=sample(x,z);
        check(snowNow[0]===1 && winter===summer && s.drift===first,'Winter drift score changed or record lost');
        return {summerSlide,winterSlide,summer:Math.round(summer),winter:Math.round(winter),record:first};
    }""")
    page.reload(timeout=200000)
    assert page.evaluate("s.drift") == scores["record"], "Drift record lost after reload"
    assert not errors, errors
    print(f"Drift pad access, contacts and record OK: {scores}")
