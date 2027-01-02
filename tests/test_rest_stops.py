"""Check that the new rest stops are findable, accessible and have working secrets."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


def main():
    html = (Path(__file__).resolve().parents[1] / "Hiiumaa.html").read_bytes()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
        )
        page = browser.new_page(viewport={"width": 1120, "height": 700})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("http://localhost/Hiiumaa.html", lambda route: route.fulfill(
            content_type="text/html; charset=utf-8", body=html
        ))
        page.add_init_script(
            "requestAnimationFrame=()=>0;"
            "localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2,weather:2});"
        )
        page.goto("http://localhost/Hiiumaa.html", timeout=120000)
        print(page.evaluate("""() => {
            const check = (ok, message) => { if (!ok) throw Error(message); };
            check(restStops.length === 12, "Missing stops: " + restStopAreas.map(([name]) => name)
                .filter(name => !restStops.some(stop => stop.name === name)));
            finder.kind = "Peatus";
            check(results().length === 12, "The stop filter did not list all stops");
            const [sample] = results();
            finder.text = sample.name;
            check(results().length === 1 && results()[0] === sample, "A stop was not searchable by name");
            Object.assign(finder,{kind:"",text:"",open:false});
            mapOpen = false;
            for (const {name, at, road} of restStops) {
                const place = atlas().find(p => p.name === name);
                check(place?.at === at && place.kind === "Peatus", "Missing map pin: " + name);
                check(dryGround(...at) && !blocked(...at) && paved(...at), "Parking is blocked: " + name);
                check(dryGround(...road) && offRoad(...road) < 1.8 && routePart(road, at, false),
                    "No GPS access: " + name);
                for (const season of [0,1]) for (const [from,to] of [[road,at],[at,road]]) {
                    prefs.season = season; atmosphereTick(0);
                    Object.assign(s,{x:from[0],y:from[1],car:true,foot:false,ride:false,scooter:false,damage:{},fuel:{}});
                    resetCarMotion();
                    const dx=to[0]-from[0], dz=to[1]-from[1], length=Math.hypot(dx,dz);
                    yaw=Math.atan2(dx,-dz); velocity=0; route=[]; keys={w:true};
                    const remaining=()=>((to[0]-s.x)*dx+(to[1]-s.y)*dz)/length;
                    for(let n=0;n<360&&remaining()>.4;n++){
                        update(1/60);
                        check(!ride.stuck && !carDamage(),
                            name + " stopped the car in " + (season ? "winter" : "summer") + " at " + s.x + "," + s.y);
                    }
                    check(remaining() <= .4 && dist(...to)<1.5, "Could not drive to the end at " + name);
                }
            }
            const eggs=restStops.filter(p=>p.secret);
            check(eggs.length===3&&new Set(eggs.map(p=>p.secret)).size===3, "Missing or duplicate easter eggs");
            for (const {name, secret, secretAt, road} of eggs) {
                Object.assign(s,{x:road[0],y:road[1],foot:true,car:false});
                check(!readRestStopEgg(), "Found from the road at " + name);
                check(!atlas().find(p=>p.name===name).note.includes(secret), "Map revealed the secret at " + name);
                s.x=secretAt[0];s.y=secretAt[1];
                check(readRestStopEgg()&&message===secret, "Easter egg did not respond at " + name);
                s.car=true;
                check(!readRestStopEgg(), "Easter egg activated while in the car at " + name);
            }
            return {stops:restStops.length, drives:restStops.length*4, eggs:eggs.length};
        }"""))
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
