"""Exercise a driver approaching real lane obstacles in dry, wet and rush-hour traffic."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"]) as browser:
        page = browser.new_page()
        page.add_init_script('localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2}); requestAnimationFrame=()=>0')
        page.goto(game.as_uri(), timeout=120000)
        data = page.evaluate("""() => {
            if (!roadLengths) measureRoads();
            traffic.splice(1);
            parked.length = walkers.length = people.length = 0;
            const t = traffic[0], car = t.car;
            const track = driveLines[0], position = [110, 150, 195, 240].find(at => {
                const b = poseOn(track, at, {}), next = poseOn(track, at + 22, {});
                return Math.abs(angleGap(b.h, next.h)) < .07;
            }) || 150;
            const {x,z,h} = poseOn(track, position, {});
            const dx=sin(h), dz=-cos(h), px=x+lane*cos(h), pz=z+lane*sin(h);
            const test = (hour, rain, object) => {
                Object.assign(s,{car:false,foot:true,x:px-125*dx,y:pz-125*dz,carAt:[px-85*dx,pz-85*dz,h],
                    islandSeconds:((hour-15-1/3+24)%24)*120});
                Object.assign(t,{car,road:0,at:position,way:1,side:lane,speed:14,slip:0,turn:h,
                    plan:{start:position+300,pace:15},arc:null,pass:0,waits:0,behind:0});
                wetness.value=rainAmount.value=rain;
                route=[]; walkers.length=people.length=0;
                const rolling = typeof runaway === "undefined" ? (window.runaway ??= {}) : runaway;
                rolling.v=0;
                if (["walker", "verge", "town"].includes(object)) {
                    const offset = object === "verge" ? 5 : 0;
                    const person = {visible:true, position:{x:px+12*dx-offset*dz,z:pz+12*dz+offset*dx}};
                    if (object === "town") people.push({g:person});
                    else walkers.push({obj:person, g:person});
                }
                if(object==="parked" || object==="away" || object==="towards"){
                    Object.assign(s,{carAt:[px+12*dx,pz+12*dz,h]});
                    Object.assign(rolling,{at:s.carAt,v:object==="away"?5:object==="towards"?-6:0});
                    placeCar(myCar,...s.carAt);
                }
                driveTraffic(.1);
                return t.speed;
            };
            return {dry:test(12,0,""),wet:test(12,1,""),rush:test(8,0,""),evening:test(17,0,""),
                walker:test(12,0,"walker"),town:test(12,0,"town"),verge:test(12,0,"verge"),parked:test(12,0,"parked"),
                away:test(12,0,"away"),towards:test(12,0,"towards")};
        }""")
print(data)
assert data["wet"] < data["dry"] and data["rush"] < data["dry"] and data["evening"] < data["dry"], data
assert data["walker"] < data["dry"] - 2 and data["town"] == data["walker"] and data["verge"] == data["dry"], data
assert data["parked"] < data["away"] < data["dry"] and data["towards"] <= data["parked"], data
