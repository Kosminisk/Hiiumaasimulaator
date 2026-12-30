"""Play through the packed game in 3D and in the 2D fallback."""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


root = os.path.dirname(os.path.abspath(__file__))
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/Hiiumaa.html"
with sync_playwright() as pw:
    for mode in ("--enable-unsafe-swiftshader", "--disable-webgl"):
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=[mode])
        page = browser.new_page(viewport={"width": 960, "height": 627})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url)
        assert page.evaluate("!!renderer") == ("disable" not in mode), errors
        if "disable" not in mode:
            page.wait_for_function("renderer.info.render.frame > 1")
            print("Draw stats", page.evaluate("renderer.info.render"))
            page.keyboard.press("m")
            assert page.evaluate("mapOpen")
            page.keyboard.press("m")
            page.keyboard.press("t")
            assert page.evaluate("!!race")
            # Drive each straight leg with the same acceleration and steering as WASD.
            page.evaluate("""() => {
                keys.w = true
                for(const [a,b] of circuit.slice(1)){
                    let n=0
                    while(dist(a,b)>1 && ++n<600){
                        yaw=Math.atan2(a-s.x,s.y-b)
                        update(.02);raceUpdate()
                    }
                    if(n>=600)throw Error('Blocked at '+s.x+','+s.y)
                }
                keys={};velocity=0
                if(race || !s.best)throw Error('Finish failed')
                s.x=754;s.y=270
                // The car: get in, drive, get out. Riding a car must not charge the battery.
                s.x=s.carAt[0];s.y=s.carAt[1]
                toggleCar()
                if(!s.car)throw Error('car')
                yaw=Math.PI;keys.w=true
                for(let i=0;i<60;i++)update(.02)
                if(velocity<5||s.power)throw Error('drive '+velocity)
                keys={};toggleCar()
                if(s.car||Math.hypot(s.x-s.carAt[0],s.y-s.carAt[1])>4)throw Error('exit')
                // A man outside the shop takes one euro and never more than you have.
                const man=beggars[0],before=s.money
                s.x=man.body.g.position.x+1;s.y=man.body.g.position.z+1
                act()
                if(s.money!==before-1)throw Error('coin')
                s.money=0;act()
                if(s.money!==0||s.stage!==0)throw Error('empty pocket')
                s.x=754;s.y=270
                quality(true)
            }""")
        result = page.evaluate("""() => {
            const visit=i=>{
                go(...places[i])
                let n=0
                while(route.length&&n++<2000)update(.03)
                if(nearest()!==i||n>=2000) throw Error("failed "+i+" "+s.x+" "+s.y)
                act()
            }
            for(let i of [0,1,2,4,8,5,9,3])visit(i)
            if(!s.ride)throw Error('horse')
            visit(6);visit(7);visit(0)
            return s
        }""")
        if "disable" not in mode:
            assert len(result["gems"]) >= 5
        page.reload()
        assert page.evaluate("s.stage===5&&s.seen.length===10&&s.power===100")
        assert not errors, errors
        print("OK", mode)
        browser.close()
