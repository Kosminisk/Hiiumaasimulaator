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
        page.goto(url, timeout=120000)
        assert page.evaluate("!!renderer") == ("disable" not in mode), errors
        if "disable" not in mode:
            assert page.evaluate("!classicMode && !book.open")
            page.keyboard.press("F9")
        # Free play must be available on a clean save, before the first quest.
        page.keyboard.press("v")
        assert page.locator("#trips button").count() == 11
        page.evaluate("""() => {
            for (const level of [0,1,2]) {
                for (let i=0;i<11;i++) {
                    book.querySelectorAll('#modes button')[level].click()
                    book.querySelectorAll('#trips button')[i].click()
                    if (!book.querySelector('#playfield').childElementCount ||
                        !book.querySelector('#guide').textContent) throw Error('Game '+i)
                    book.querySelector('footer button').click()
                }
            }
        }""")
        page.keyboard.press("Escape")
        assert page.evaluate("!book.open && s.stage===0 && progress().task===0")
        if "disable" not in mode:
            page.keyboard.press("F9")
            assert page.evaluate("!classicMode")
            page.wait_for_function("renderer.info.render.frame > 1")
            print("Draw stats", page.evaluate("renderer.info.render"))
            page.keyboard.press("m")
            assert page.evaluate("mapOpen")
            assert page.evaluate("(()=>{const x=s.x;keys.d=true;update(.1);keys={};return s.x===x})()"), "Map must pause the world"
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
                // Straight ahead from the parking space must lead to the road, not into the sea.
                if(!s.car)throw Error('car')
                keys.w=true
                for(let i=0;i<60;i++)update(.02)
                if(offRoad(s.x,s.y)>8&&!paved(s.x,s.y))throw Error('Car faces the wrong way')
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
                // Hitting a wall at an angle slides along it instead of sticking.
                mountBike();s.foot=true;[s.x,s.y]=[773.6,226];yaw=.9;keys.w=true
                const from=s.x
                for(let i=0;i<60;i++)update(.02)
                keys={};velocity=0
                if(s.x-from<1)throw Error('Stuck on the shore')
                // Leaving the car puts you on foot; the bike comes back with B.
                if(!s.foot)throw Error('foot')
                mountBike()
                s.x=754;s.y=270
                quality(true)
            }""")
            # Every story mission can be finished and pays what it promises.
            page.evaluate("""() => {
                const real=s
                s={...state(),carAt:s.carAt.slice()}
                const open=(x,z)=>inside(x,z)&&!blocked(x,z)
                for(const plan of storyDrives){
                    if(s.car)leaveCar()
                    const spot=giverSpot(),before=s.money
                    if(!open(...spot))throw Error('Start '+plan.title)
                    ;[s.x,s.y]=spot
                    if(!startStory())throw Error('No start '+plan.title)
                    for(let n=0;drive&&n<60;n++){
                        const step=drive.steps[drive.step],goal=driveTarget()
                        if(step.take){
                            if(s.car)leaveCar()
                            ;[s.x,s.y]=goal
                            takeCar(nearCar())
                        }else if(goal){
                            if(!open(...goal))throw Error('Blocked goal: '+step.text)
                            go(...goal)
                            if(!route.length&&dist(...goal)>6)throw Error('No way to: '+step.text)
                            route=[]
                            ;[s.x,s.y]=goal
                        }
                        if(step.car&&!s.car){
                            s.carAt=[s.x,s.y,0]
                            takeCar({car:myCar,x:s.x,z:s.y,kind:'own'})
                        }
                        if(step.lose){
                            if(stars<step.stars)throw Error('stars')
                            clearPolice()
                        }
                        velocity=0;updateMissions(.02)
                    }
                    if(drive||s.money!==before+plan.pay)throw Error('Unfinished: '+plan.title)
                    clearPolice()
                }
                if(s.story!==storyDrives.length||giverSpot())throw Error('Story end')
                // A journal backup keeps the money and the stories.
                progress()
                const copy=validateAlbum({version:1,game:{...s}})
                if(copy.money!==s.money||copy.story!==s.story)throw Error('Backup')
                // Side jobs pick random places: every target must be reachable, and time can run out.
                for(const kind of Object.keys(sideDrives))for(let n=0;n<10;n++){
                    sideJob(kind)
                    for(const step of drive.steps)if(!open(...spotOf(step.to)))throw Error(kind+' '+step.text)
                    drive.left=.01
                    ;[s.x,s.y]=places[9]
                    updateMissions(.02)
                    if(drive)throw Error('Time limit')
                }
                // Stopping beside a patrol costs a fine; hiding far away clears the stars.
                if(s.car)leaveCar()
                stars=1;s.money=25;velocity=0
                Object.assign(cops[0],{on:true,x:s.x+5,z:s.y,speed:0})
                for(let n=0;n<200&&stars;n++)updatePolice(.02)
                if(stars||s.money!==15)throw Error('Fine '+s.money)
                if(officer.off||!inside(officer.x,officer.z)||blocked(officer.x,officer.z))throw Error('Officer')
                stars=1
                for(let n=0;n<600&&stars;n++){
                    if(cops[0].on)Object.assign(cops[0],{x:s.x+100,z:s.y})
                    updatePolice(.02)
                }
                if(stars||s.money!==15)throw Error('Escape')
                // Map clicks land where they are drawn at any zoom, and the way is found.
                Object.assign(view,{zoom:3,x:700,y:300})
                const {k,cx,cy}=mapFrame(),[u,v]=toLand(cx+(754-700)*k,cy+(258-300)*k)
                if(Math.hypot(u-754,v-258)>.01)throw Error('Map')
                view.zoom=1;moveView(0,0)
                setWaypoint(210,398)
                if(!gps?.path.length)throw Error('GPS')
                newGame()
                if(myCar.userData.look[1]!=='036 HIU'||s.story||waypoint)throw Error('New game')
                if(classicMode)throw Error('Expected open world')
                s.foot=true
                const funds=s.money
                for(let i=0;i<10;i++){
                    islandKey('v')
                    const [x,z]=waypoint
                    go(x,z)
                    if(!route.length)throw Error('No route to repair '+i)
                    route=[];s.x=x;s.y=z;keys.e=true
                    for(let j=0;j<30;j++)roadside.tick(.1)
                    if(s.repairs!==i+1||s.money!==funds+35*(i+1))throw Error('Repair '+i)
                    keys={};roadside.tick(9)
                }
                s.foot=false;s.car=true
                for(let i=0;i<5;i++)islandKey('j')
                if(s.tune!==4||s.money!==funds+230)throw Error('Upgrade limit')
                newGame()
                if(s.tune||s.repairs)throw Error('Reset')
                scooterKey('o')
                if(!route.length)throw Error('Dealer GPS')
                for(let n=0;route.length&&n<500;n++)update(.03)
                scooterKey('o')
                if(!shopping)throw Error('Dealer unreachable')
                s.money=0
                scooterKey('enter')
                if(!shopping||s.garage.length)throw Error('Free scooter')
                s.money=1000
                for(const spec of scooters){
                    selection=spec.style
                    const before=s.money
                    scooterKey('enter')
                    if(ridingScooter()!==spec||s.money!==before-spec.price)throw Error(spec.name)
                    scooterKey('o')
                    scooterKey('enter')
                    if(s.money!==before-spec.price)throw Error('Duplicate charge')
                    scooterKey('o')
                }
                scooterKey('escape')
                if(driveSave(s).garage.length!==5||driveSave(s).chosen!==4)throw Error('Garage backup')
                s.stage=3;keys={w:true,shift:true};yaw=Math.PI
                for(let i=0;i<20;i++)update(.03)
                if(velocity<5||s.power)throw Error('Scooter throttle or dynamo')
                keys={' ':true}
                for(let i=0;i<20;i++)update(.03)
                if(velocity)throw Error('Scooter brake')
                keys={};scooterKey('l');scooterKey('l')
                if(!ridingScooter())throw Error('Recall')
                newGame()
                if(s.garage.length||s.scooter)throw Error('Garage reset')
                s=real;s.carLook=null;s.x=754;s.y=270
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
        if "disable" not in mode:
            # A borrowed car survives a reload, exists once, and the red one is not lost.
            page.evaluate("s.carLook=[0x20242b,'777 EST'];s.carAt=[773.6,247.8,0];save()")
        page.reload()
        if "disable" not in mode:
            plates = page.evaluate("[myCar,...parked,...traffic.map(t=>t.car)].map(c=>c.userData.look[1])")
            assert plates[0] == "777 EST" and len(plates) == len(set(plates)) == 8, plates
        assert page.evaluate("s.stage===5&&s.seen.length===10&&s.power===100")
        assert not errors, errors
        print("OK", mode)
        browser.close()
