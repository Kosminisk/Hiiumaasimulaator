"""Check the stretched island: dry roads and places, old saves, routes and ground pieces."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
old_save = {"x": 210, "y": 398, "stage": 5, "money": 77, "distance": 100, "best": 41, "story": 3, "gems": [10, 11],
            "carAt": [488, 452, 1.5], "spots": [1], "foot": True}
check = """() => {
    const stop = (...text) => { throw Error(text.join(' ')) }
    const near = (a, b, d = .01) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= d
    // The save was written on the small map. It moves once, and only once.
    if (s.map !== 2 || s.money !== 77 || s.story !== 3 || s.gems.join() !== '10,11' || s.best || s.distance !== 100 * WORLD_SCALE) stop('Old save')
    if (!near([s.x, s.y], worldAt(210, 398), 25) || !near(s.carAt, worldAt(488, 452))) stop('Old position', s.x, s.y, s.carAt)
    if (!JSON.parse(localStorage.hiiu1backup)) stop('No backup of the old save')
    save(); const again = readLocalState(localStorage.hiiu1)
    if (!near([again.x, again.y], [s.x, s.y]) || !near(again.carAt, s.carAt)) stop('Moved twice')
    const restored = readLocalState(JSON.stringify(validateAlbum({version: 1, game: {...s, journal: progress()}})))
    if (!near([restored.x, restored.y], [s.x, s.y]) || !near(restored.carAt, s.carAt)) stop('A restored backup moved again')
    // Kärdla stays where it was and every place keeps its size.
    if (!near(worldAt(754, 258), [754, 258], 0) || !near(worldAt(829, 246), [829, 246], 0)) stop('Kärdla moved')
    for (const [x, z] of [[210, 391], [985, 490], [602, 787], [81, 350]]) {
        const a = worldAt(x, z), b = worldAt(x + 9, z - 7)
        if (!near([b[0] - a[0], b[1] - a[1]], [9, -7])) stop('Place stretched', x, z)
    }
    const dry = (name, x, z) => { if (!dryGround(x, z)) stop(name, 'is in the sea') }
    for (const [x, z, name] of places) dry(name, x, z)
    for (const [name, x, z] of villages) dry(name, x, z)
    for (const one of [...landmarks, ...sights, ...stations]) dry(one.name, ...one.at)
    for (const story of storyDrives) for (const step of story.steps) if (Array.isArray(step.to)) dry(story.title, ...step.to)
    for (const road of roads) for (const [x, z] of road) if (ground(x, z) < SEA + .05) stop('Wet road', x, z)
    if (tokens.length !== 146) stop('Crystals are numbered along the roads', tokens.length)
    // Forest tracks are dry, free and firmer than grass. The spit can be reached.
    for (const line of tracks) line.forEach(([x, z], i) => {
        if (!dryGround(x, z) || blocked(x, z)) stop('Blocked track', x, z)
        if (i > 3 && i < line.length - 3 && offRoad(x, z) > 8 && getSurfaceAt(x, z, {}).name !== 'gravel') stop('Track surface', x, z)
    })
    if (stopSpots.length !== busStops.length || postSpots.length !== signposts.length || !queueYard) stop('Missing road sign or ferry queue')
    for (const i of gravelRoads) if (getSurfaceAt(...roads[i][Math.floor(roads[i].length / 2)], {}).name !== 'gravel') stop('Gravel road', i)
    // Ferries stay on the water all the way, and every harbour has its boat.
    const ships = scene.children.filter(o => o.name === 'Parvlaev')
    if (ships.length !== 2 || crafts.filter(c => c.kind === 'boat').length !== 3) stop('Missing ship')
    for (let n = 0; n < 800; n++) {
        trafficTick(.1)
        for (const { position: { x, z }, rotation: { y } } of ships)
            for (const a of [-3, 0, 3]) for (const b of [-11, 0, 11]) {
                const u = x + a * cos(y) + b * sin(y), v = z - a * sin(y) + b * cos(y)
                if (inside(u, v) || ground(u, v) > SEA - .3) stop('Ferry on land', u, v)
            }
    }
    // Other drivers keep to the roads, never drive into each other and never get stuck for good.
    {
        s.car = false; s.foot = true
        const still = new Map()
        let crashes = 0, frames = 0
        for (const spot of [[754, 275], worldAt(720, 342), worldAt(620, 565)]) {
            ;[s.x, s.y] = spot
            while (offRoad(s.x, s.y) < 9) { s.x += 3; s.y += 3 }
            for (let n = 0; n < 3000; n++) {
                clock += 1 / 50
                driveTraffic(1 / 50)
                for (const t of traffic) {
                    if (!t.car.visible) { still.delete(t); continue }
                    const p = t.car.position
                    frames++
                    if (offRoad(p.x, p.z) > (Math.hypot(t.off, t.offZ) > .5 ? 9 : 3)) stop('Driver off the road', p.x, p.z, t.road)
                    still.set(t, t.speed < .3 ? (still.get(t) || 0) + 1 / 50 : 0)
                    if (still.get(t) > 20) stop('Driver stuck', p.x, p.z)
                }
                if (n % 10 === 0) for (const a of traffic) for (const b of traffic) if (a !== b && a.car.visible && b.car.visible && vehicleContact(vehicleFootprint(a.car), vehicleFootprint(b.car))) crashes++
            }
        }
        if (frames < 9000 || crashes > 40) stop('Traffic', frames, crashes)
        // A car left standing on the lane is overtaken, and a hit driver stops for a while.
        const t = traffic[0], others = traffic.splice(1), path = smoothRoads[0]
        Object.assign(t, { road: 0, at: t.total / 2 - 40, way: 1, speed: 12, side: lane, turn: null, stall: 0, hit: 0, waits: 0, pass: 0, off: 0, offZ: 0 })
        const [x, z, dx, dz] = along(path, t.total / 2)
        s.carAt = [x - dz * lane, z + dx * lane, 0]
        ;[s.x, s.y] = [x + dz * 30, z - dx * 30]
        const from = t.at
        for (let n = 0; n < 1500 && t.at < from + 70; n++) { clock += 1 / 50; driveTraffic(1 / 50) }
        if (t.at < from + 70) stop('No overtaking', t.at - from, t.side)
        driverHit(t.car, 12)
        for (let n = 0; n < 100; n++) { clock += 1 / 50; driveTraffic(1 / 50) }
        if (t.speed > .3) stop('Driver ignores a crash', t.speed)
        for (let n = 0; n < 700; n++) { clock += 1 / 50; driveTraffic(1 / 50) }
        if (t.speed < 5) stop('Driver never leaves', t.speed)
        traffic.push(...others)
        s.carAt = carStart.slice()
    }
    // The way across the whole island is found quickly.
    ;[s.x, s.y] = [754, 270]
    let slow = 0
    for (const i of [4, 5, 6, 7, 8]) { const t = performance.now(); findRoute(...places[i]); slow = Math.max(slow, performance.now() - t); if (!route.length) stop('No way to', places[i][2]) }
    route = []
    if (slow > 300) stop('Slow route', slow)
    // Ground pieces follow the player and give their buffers back.
    const before = renderer.info.memory.geometries, main = roads[0]
    let most = 0
    for (let k = 0; k < 3; k++) for (const [x, z] of main) {
        showGround(x, z, 125, 470)
        const here = chunks.filter(c => Math.hypot(c.x - x, c.z - z) < 125)
        if (here.some(c => !c.fine?.visible)) stop('Hole in the ground', x, z)
        if (chunks.some(c => c.fine?.visible && c.coarse?.visible)) stop('Ground drawn twice')
        most = Math.max(most, chunks.filter(c => c.fine || c.coarse).length)
    }
    if (most > 420) stop('Too much ground in memory', most)
    return {length: Math.round(segments.reduce((n, one) => n + one[4], 0)), slow: Math.round(slow), most}
}"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 640, "height": 400})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("if(!localStorage.hiiu1){localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2});"
                         "localStorage.hiiu1=" + json.dumps(json.dumps(old_save)) + "}")
    page.goto((root / "Hiiumaa.html").as_uri(), timeout=120000)
    page.wait_for_function("typeof scene !== 'undefined' && !!scene", timeout=120000)
    result = page.evaluate(check)
    assert not errors, errors
    browser.close()
print(f"{result['length']} m of road, slowest route {result['slow']} ms, at most {result['most']} pieces of ground, island ok")
