"""Fuel, petrol stations, crashes, repairs and towing. A player without money must never be stuck."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
check = """() => {
    update = () => {}; renderWorld = () => {}
    const stop = (...text) => { throw Error(text.join(' ')) }
    const plate = () => myCar.userData.look[1]
    const sit = (x, z) => { Object.assign(s, {x, y: z, car: true, foot: false, ride: false, scooter: false}); resetCarMotion(); velocity = 0; keys = {}; route = []; stars = 0; drive = null; intro = null; aid.open = false; phone = false; mapOpen = false }
    const road = roads[0][1]
    // Prices: later stories pay more, and a dearer car is a better car.
    if (storyDrives.some(d => d.pay < 80 || d.pay > 1500) || storyDrives[0].pay > 150) stop('Story pay')
    const total = storyDrives.reduce((n, d) => n + d.pay, 0)
    if (total < 30000 || total > 70000) stop('Story total', total)
    // Old saves have no fuel field: every car starts full. Broken values are dropped.
    if (Object.keys(savedFuel(undefined)).length || Object.keys(savedFuel({A: -1, B: 'x', C: 1e9})).length || savedFuel({A: 12.5}).A !== 12.5) stop('Saved fuel')
    sit(...road); s.fuel = {}; s.damage = {}; s.money = 500
    const tank = carClass().tank
    if (fuelLeft() !== tank) stop('Full tank')
    // Full throttle burns more than idling, and a tank lasts a sensible time.
    fuelTick(1); const idle = tank - fuelLeft()
    velocity = 20; keys = {w: true}
    const run = seconds => { for (let n = 0; n < seconds * 60; n++) { driveCar(0, 1, 1 / 60); fuelTick(1 / 60) } }
    run(5); const from = fuelLeft(); run(30)
    const minutes = tank / ((from - fuelLeft()) * 2)
    if (!(idle > 0) || minutes < 8 || minutes > 30) stop('Tank lasts', minutes)
    if (driveSave(s).fuel[plate()] !== s.fuel[plate()]) stop('Fuel backup')
    // Empty: the engine dies, the brakes still work, and help comes without money.
    setFuel(0.0001); fuelTick(1); velocity = 10
    for (let n = 0; n < 60; n++) driveCar(0, 1, 1 / 60)
    if (!outOfFuel() || velocity >= 10 || motorRevs()) stop('Engine runs without fuel')
    for (let n = 0; n < 300; n++) driveCar(0, -1, 1 / 60)
    if (velocity) stop('Brakes without fuel', velocity)
    s.money = 0; openAid(); if (!aid.open) stop('Help closed'); aidKey('1')
    if (Math.abs(fuelLeft() - 10) > .01 || s.money || aid.open) stop('Free canister')
    velocity = 0; driveCar(0, 1, .1); if (velocity <= 0) stop('Restart')
    // Every station can be reached by car, and the pump charges per litre.
    const paid = []
    for (const one of stations) {
        if (blocked(...one.at) || !paved(...one.at)) stop('Station blocked', one.name)
        ;[s.x, s.y] = places[0]; s.car = false; s.foot = true; go(...one.at)
        if (!route.length) stop('No way to', one.name)
        sit(...one.at); if (atPump() !== one) stop('Pump out of reach', one.name)
        setFuel(10); s.money = 500; openAid(); aidKey('1')
        const cost = Math.round((tank - 10) * economy.fuel)
        if (fuelLeft() !== tank || s.money !== 500 - cost) stop('Refuel', one.name, fuelLeft(), s.money)
        setFuel(10); s.money = 18; openAid(); aidKey('1')
        if (Math.abs(fuelLeft() - 20) > .01 || s.money) stop('Refuel for the last money')
        paid.push(one.name + ' ' + cost)
        // Drive in from the road and out again.
        for (const along of [-6.5, 0, 6.5]) if (blocked(...one.spot(along, 5.9))) stop('Lane', one.name)
    }
    // Crashes: walking pace is free, one crash counts once, and no single wall wrecks a car.
    sit(...road); s.damage = {}; clock += 5
    crashCar(5); if (carDamage()) stop('Parking bump')
    crashCar(14); const once = carDamage(); crashCar(14)
    if (once < 8 || once > 20 || carDamage() !== once) stop('Crash', once)
    clock += 5; s.damage = {}; crashCar(60); if (carDamage() !== 55) stop('Hard crash')
    // A crash dents the body where it hit, never too deep, and a repair makes it whole again.
    const dent = (right, forward) => {
        s.damage = {}; showDents(); clock += 5; crashCar(20, [right, forward]); showDents()
        const deep = [0, 0, 0, 0]
        for (const m of myCar.userData.shell.children) {
            if (!m.userData.whole || m.geometry === m.userData.whole) continue
            const p = m.geometry.attributes.position, q = m.userData.whole.attributes.position
            for (let i = 0; i < p.count; i++) {
                const d = Math.hypot(p.getX(i) - q.getX(i), p.getZ(i) - q.getZ(i)), {L, W} = myCar.userData.size
                if (!(d < .301)) stop('Dent too deep', d)
                const side = Math.abs(q.getX(i)) / W > Math.abs(q.getZ(i)) / L ? (q.getX(i) > 0 ? 1 : 3) : (q.getZ(i) < 0 ? 0 : 2)
                deep[side] = Math.max(deep[side], d)
            }
        }
        return deep.indexOf(Math.max(...deep)) + (Math.max(...deep) > .05 ? '' : ' flat')
    }
    const dents = [dent(0, 1), dent(1, 0), dent(0, -1), dent(-1, 0)].join()
    if (dents !== '0,1,2,3') stop('Dents front, right, back, left', dents)
    s.damage = {}; showDents()
    if (myCar.userData.shell.children.some((m) => m.userData.whole && m.geometry !== m.userData.whole)) stop('Repair leaves dents')
    s.damage = {[plate()]: 55}
    // Towing costs a fee, moves the car to the garage and keeps the fuel usable.
    setFuel(0); s.money = 1000; openAid(); aidKey('2')
    if (!inGarageBay() || s.money !== 850 || fuelLeft() !== 5 || blocked(s.x, s.y)) stop('Tow')
    const price = repairPrice(); openAid(); aidKey('3')
    if (carDamage() || s.money !== 850 - price || price < 50) stop('Garage repair', price)
    s.damage[plate()] = 80; s.money = Math.round(repairPrice() / 2); openAid(); aidKey('3')
    if (s.money || carDamage() < 38 || carDamage() > 42) stop('Half a repair', carDamage())
    // Towing for nothing, and the car brought to a player in the woods.
    sit(...road); s.money = -20; openAid(); aidKey('2'); if (s.money !== -20 || !inGarageBay()) stop('Tow in debt')
    Object.assign(s, {car: false, foot: true, x: worldAt(488, 452)[0], y: worldAt(488, 452)[1], money: 200, carAt: [...worldAt(81, 350), 0]}); openAid(); aidKey('1')
    if (s.money !== 50 || dist(...s.carAt) > 60 || blocked(...s.carAt)) stop('Bring the car', s.carAt, s.money)
    // A two-wheeler needs no petrol.
    s.car = true; const mine = myCar; myCar = parked.find(c => c.userData.kit?.bike); fuelTick(1); if (outOfFuel()) stop('Bike fuel'); myCar = mine
    newGame(); if (Object.keys(s.fuel).length) stop('New game keeps fuel')
    return {total, minutes: Math.round(minutes), paid}
}"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 640, "height": 360})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})")
    page.goto((root / "Hiiumaa.html").as_uri(), timeout=120000)
    page.wait_for_function("typeof myCar !== 'undefined' && !!myCar && !!roadGap", timeout=120000)
    page.wait_for_timeout(1000)
    print(page.evaluate(check))
    assert not errors, errors
    browser.close()
print("economy ok")
