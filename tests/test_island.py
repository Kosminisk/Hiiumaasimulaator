"""Check the stretched island: dry roads and places, old saves, routes and ground pieces."""
import json
import os
import sys
import traceback
from time import perf_counter
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

def annotate_failure(error_type, error, tb):
    # The public workflow view hides logs, but it does show failure annotations.
    detail = "".join(traceback.format_exception(error_type, error, tb))[-6000:]
    detail = detail.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
    print(f"::error title=Island save regression::{detail}", flush=True)
    sys.__excepthook__(error_type, error, tb)


if os.environ.get("GITHUB_ACTIONS") == "true":
    sys.excepthook = annotate_failure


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
    const konsum = townPins.find(([name]) => name === 'Hiiu Konsum').slice(1,3)
    if (!(konsum[1] < squareStop[1] && squareStop[0] < places[1][0] && places[1][1] < places[0][1])) stop('Kärdla layout')
    for (const [name,x,z] of [...townPins, ['Keskväljak',...squareStop], ['Samaaria',...clothingStop], ...islandPins.map(p=>[p.name,...p.at])]) {
        dry(name,x,z)
        if (blocked(x,z)) stop('Blocked entrance',name)
    }
    for (const b of beggars) {
        if (!near([b.x,b.z],konsum,5) || blocked(b.x,b.z)) stop('Away from Hiiu Konsum',b.name)
    }
    // Selver has a forecourt: the asphalt does not reach its front.
    for (let u = -8.5; u <= 8.5; u += 1) if (offRoad(...shop.at(u, 8)) < 3.3) stop('Road runs into Selver forecourt', u)
    for (const [x, z, name] of places) dry(name, x, z)
    for (const [name, x, z] of villages) dry(name, x, z)
    // On a steeper plot one end of a building hangs in the air.
    for (const [x, z, w, d] of obstacles) if (w > 2 && d > 2) {
        const h = [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => ground(x + a * w, z + b * d)))
        if (Math.max(...h) - Math.min(...h) > 1.1) stop('Building on a slope', x, z, Math.max(...h) - Math.min(...h))
    }
    for (const one of [...landmarks, ...sights, ...stations]) dry(one.name, ...one.at)
    for (const story of storyDrives) for (const step of story.steps) if (Array.isArray(step.to)) dry(story.title, ...step.to)
    for (const road of roads) for (const [x, z] of road) if (ground(x, z) < SEA + .05) stop('Wet road', x, z)
    if (tokens.length !== 146) stop('Crystals are numbered along the roads', tokens.length)
    // Forest tracks are dry, free and firmer than grass. The spit can be reached.
    for (const line of tracks) line.forEach(([x, z], i) => {
        if (!dryGround(x, z) || blocked(x, z)) stop('Blocked track', x, z)
        if (i > 3 && i < line.length - 3 && offRoad(x, z) > 8 && getSurfaceAt(x, z, {}).name !== 'gravel') stop('Track surface', x, z)
    })
    // Village homes face their road, stand on level dry land and a car can drive from the road into the yard.
    if (lots.length < 50) stop('Few homes', lots.length)
    for (const one of lots) {
        const {w, d, gate} = homeKinds[one.kind], [fx, fz] = one.at(0, d / 2), [bx, bz] = one.at(0, -d / 2)
        if (offRoad(fx, fz) >= offRoad(bx, bz) && offRoad(bx, bz) < 39) stop('Back to the road', one.kind, one.x, one.z)
        for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
            const [x, z] = one.at(a * w / 2, b * d / 2), y = ground(x, z)
            dry('Home', x, z)
            if (y > one.level + .3 || y < one.level - 1.4) stop('Home on a slope', one.kind, x, z, one.level - y)
        }
        for (let v = d / 2 + 3; v <= one.road; v++) for (const u of [-1, 1]) if (blocked(...one.at(gate + u, v))) stop('Blocked yard', one.kind, one.x, one.z)
        if (offRoad(...one.at(gate, one.road)) > 3.3) stop('Driveway misses the road', one.x, one.z)
    }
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
        const still = new Map(), chance = Math.random
        let seed = 7919
        Math.random = () => (seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff) / 0x7fffffff
        let crashes = 0, frames = 0
        const last = new Map()
        for (const spot of [[754, 275], worldAt(720, 342), worldAt(620, 565)]) {
            ;[s.x, s.y] = spot
            last.clear() // The player was moved, so cars left behind are placed anew.
            while (offRoad(s.x, s.y) < 9) { s.x += 3; s.y += 3 }
            for (let n = 0; n < 3000; n++) {
                clock += 1 / 50
                driveTraffic(1 / 50)
                for (const t of traffic) {
                    if (!t.car.visible) { still.delete(t); last.delete(t); continue }
                    const p = t.car.position, was = last.get(t)
                    // Lanes, bends, junctions and dead ends are driven, never jumped.
                    if (was && Math.hypot(p.x - was[0], p.z - was[1]) > Math.max(t.speed, was[3]) / 50 + .15) stop('Driver jumped', p.x, p.z, was, t.road)
                    if (was && Math.abs(angleGap(t.car.rotation.y, was[2])) > 3 / 50) stop('Driver spun', p.x, p.z, t.road)
                    last.set(t, [p.x, p.z, t.car.rotation.y, t.speed])
                    frames++
                    if (offRoad(p.x, p.z) > (t.arc ? 4 : 3)) stop('Driver off the road', p.x, p.z, t.road)
                    still.set(t, t.speed < .3 ? (still.get(t) || 0) + 1 / 50 : 0)
                    if (still.get(t) > 20) stop('Driver stuck', p.x, p.z)
                }
                if (n % 10 === 0) for (const a of traffic) for (const b of traffic) if (traffic.indexOf(a) < traffic.indexOf(b) && a.car.visible && b.car.visible && vehicleContact(vehicleFootprint(a.car), vehicleFootprint(b.car))) crashes++
            }
        }
        Math.random = chance
        if (frames < 9000 || crashes > 40) stop('Traffic', frames, crashes)
        // A dead end takes a three-point turn on the road, in steps the eye can follow.
        {
            const one = traffic.splice(1), t = traffic[0], end = driveLines[8].length, at = driveLines[8].x.length - 1
            ;[s.x, s.y] = [driveLines[8].x[at], driveLines[8].z[at]]
            Object.assign(t, { road: 8, at: end - 45, way: 1, speed: 8, side: lane, turn: null, stall: 0, hit: 0, waits: 0, pass: 0 })
            let n = 0, reversed = false, turned = 0, x, z, h
            for (; n < 1500 && !(t.way < 0 && !t.arc); n++) {
                clock += 1 / 50; driveTraffic(1 / 50)
                const p = t.car.position, turn = -t.car.rotation.y
                if (n && Math.hypot(p.x - x, p.z - z) > .35) stop('Jump in a dead end', p.x, p.z)
                if (n) { turned += angleGap(turn, h); if ((p.x - x) * sin(turn) - (p.z - z) * cos(turn) < -.01) reversed = true }
                ;[x, z, h] = [p.x, p.z, turn]
            }
            const bend = poseOn(driveLines[8], t.at, {}).h - poseOn(driveLines[8], end - 45, {}).h
            if (n >= 1500 || !reversed || Math.abs(turned - bend + pi) > .3 || Math.abs(t.at - end) > 80) stop('No turn at a dead end', n, reversed, turned, t.at)
            // A GPS ride that is stuck in front of the turning car must not make both wait forever.
            const {x: gx, y: gy, car: driving} = s, arc = driveLines[8].around[1], spot = poseOn(arc, arc.length * .1, {})
            Object.assign(t, { road: 8, at: end - 45, way: 1, speed: 8, side: lane, turn: null, stall: 0, hit: 0, waits: 0, pass: 0 })
            ;[s.x, s.y, s.car, yaw] = [spot.x, spot.z, true, spot.h + pi]
            route = [[driveLines[8].x[0], driveLines[8].z[0]]]
            for (n = 0; n < 2400 && !(t.way < 0 && !t.arc); n++) { clock += 1 / 50; driveTraffic(1 / 50) }
            if (n >= 2400) stop('Waits for a GPS ride forever', t.at, t.holds, t.waits)
            ;[s.x, s.y, s.car, route] = [gx, gy, driving, []]
            traffic.push(...one)
        }
        // A car left standing on the lane is overtaken, and a hit driver stops for a while.
        const t = traffic[0], others = traffic.splice(1), path = smoothRoads[0]
        Object.assign(t, { road: 0, at: t.total / 2 - 40, way: 1, speed: 12, side: lane, turn: null, stall: 0, hit: 0, waits: 0, pass: 0 })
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
        // Autopilot drives in the middle of the road: oncoming drivers pull over, nobody touches.
        Object.assign(t, { road: 0, at: t.total / 2 + 60, way: -1, speed: 12, side: lane, turn: null, stall: 0, hit: 0, waits: 0, pass: 0 })
        const line = route
        s.car = true; s.foot = false; route = [[0, 0]]
        for (let at = t.total / 2 - 60; at < t.total / 2 + 80; at += 24 / 50) {
            const [u, v, a, b] = along(path, at)
            ;[s.x, s.y] = [u, v]; clock += 1 / 50; driveTraffic(1 / 50)
            if (vehicleContact(vehicleFootprint(myCar, u, v, Math.atan2(a, -b)), vehicleFootprint(t.car))) stop('Hit by oncoming traffic', at, t.side)
        }
        s.car = false; s.foot = true; route = line
        // A routed car can be nose to nose with a stopped driver on its waypoint.
        // Leave a clear path, then return to the ordinary lane after cancelling GPS.
        Object.assign(t, { at: t.total / 2, way: 1, speed: 0, side: lane, turn: null, stall: clock + 5, hit: 0, waits: 0, pass: 0 })
        s.car = true; s.foot = false
        ;[s.x, s.y] = [x + 3 * dx, z + 3 * dz]
        route = [[x, z]]
        for (let n = 0; n < 60; n++) { clock += 1 / 50; driveTraffic(1 / 50) }
        const lateral = (t.car.position.z - z) * dx - (t.car.position.x - x) * dz
        if (Math.abs(lateral) < 2.7 || t.speed !== 0) stop('No room for GPS', lateral, t.speed)
        route = []
        for (let n = 0; n < 150; n++) { clock += 1 / 50; driveTraffic(1 / 50) }
        if (Math.abs(t.side - lane) > .05) stop('Driver failed to return', t.side)
        s.car = false; s.foot = true
        t.car.visible = false
        ;[s.x, s.y] = [t.car.position.x, t.car.position.z]
        if (nearCar()?.car === t.car) stop('Entered invisible traffic')
        traffic.push(...others)
        s.carAt = carStart.slice()
    }
    // The way across the whole island is found quickly.
    ;[s.x, s.y] = [754, 270]
    let slow = 0
    for (const i of [4, 5, 6, 7, 8]) { const t = performance.now(); findRoute(...places[i]); slow = Math.max(slow, performance.now() - t); if (!route.length) stop('No way to', places[i][2]) }
    route = []
    if (slow > 300) stop('Slow route', slow)
    // At night the other cars light the road ahead of them.
    const car = traffic[0].car, was = s.islandSeconds, kept = car.position.clone(), shown = car.visible
    car.visible = true; car.position.set(s.x, ground(s.x, s.y), s.y + 6)
    const beams = () => scene.getObjectByName('carBeams').count
    wetness.value = 1
    s.islandSeconds = (24 - 15 - 1 / 3) * 120; atmosphereTick(0)
    const night = beams(), red = scene.getObjectByName('carGlare'), laid = new T.Matrix4()
    red.getMatrixAt(0, laid)
    // The patch has to face up, or nobody ever sees it.
    if (!red.count || laid.elements[5] <= 0) stop('Tail glare', red.count, laid.elements[5])
    wetness.value = 0
    s.islandSeconds = 0; atmosphereTick(0)
    if (!night || beams()) stop('Car light on the road', night, beams())
    s.islandSeconds = was; car.visible = shown; car.position.copy(kept)
    // Space in front of a low wall goes over it, in front of any other wall it is a plain jump.
    const stood = { x: s.x, y: s.y, foot: s.foot, car: s.car, yaw }
    Object.assign(s, { foot: true, car: false })
    const low = obstacles.find((o) => o.low && o[2] > 2 && o[3] < o[2] / 3 &&
      (([x, z, w, d]) => (s.x = x, s.y = z + d + 0.35, yaw = 0, hop = 0, jump(), heroFall?.phase === 'climb'))(o))
    if (!low) stop('No wall to climb')
    stepHeroFall(0.45); save()
    if (JSON.parse(localStorage.hiiu1).y !== low[1] + low[3] + 0.35) stop('Saved inside the wall', localStorage.hiiu1)
    stepHeroFall(0.6)
    if (heroFall || s.y >= low[1] - low[3] || !heroFallClear(s.x, s.y)) stop('Climb', low, s.x, s.y)
    low.low = false; s.y = low[1] + low[3] + 0.35; jump()
    if (heroFall || !hop) stop('Climbed a high wall', hop)
    low.low = true; hop = hopSpeed = 0; yaw = stood.yaw
    Object.assign(s, { x: stood.x, y: stood.y, foot: stood.foot, car: stood.car })
    // Winter takes grip away, and summer gives all of it back.
    const summer = getSurfaceAt(757, 262, {}).grip, season = prefs.season
    prefs.season = 1; atmosphereTick(0)
    const winter = getSurfaceAt(757, 262, {}).grip
    prefs.season = 0; atmosphereTick(0)
    if (!(winter < summer * .8 && winter > summer * .4) || getSurfaceAt(757, 262, {}).grip !== summer) stop('Winter grip', summer, winter)
    // A rear wheel drive car drifts on the throttle at low speed. At road speed it grips in summer.
    const slide = (to, kmh = 30) => {
      prefs.season = to; atmosphereTick(0)
      const kept = { x: s.x, y: s.y, car: s.car, foot: s.foot, keys }
      Object.assign(s, { x: 757, y: 262, car: true, foot: false })
      velocity = kmh / 3.6; ride.swing = 0; ride.side = ride.spin = ride.push = steerNow = 0; keys = { w: 1, d: 1 }
      let most = 0
      for (let i = 0; i < 150; i++) { driveFourWheels(carSpecs.e36, 1, 1, 1 / 60); most = Math.max(most, Math.abs(Math.atan2(ride.side, velocity))) }
      velocity = ride.side = ride.spin = ride.push = steerNow = 0
      Object.assign(s, { x: kept.x, y: kept.y, car: kept.car, foot: kept.foot }); keys = kept.keys
      return most
    }
    const gripped = slide(0, 80), thrown = slide(0), snowy = slide(1)
    if (!(gripped < 0.17 && thrown > 0.6 && thrown < 0.95 && snowy > 0.25 && snowy < 0.7)) stop('Winter drift', gripped, thrown, snowy)
    prefs.season = season; atmosphereTick(0)
    // Developer money is lent, not given: the real purse returns.
    const purse = s.money, dev = prefs.dev
    prefs.dev = true; update(1/60)
    if (s.money !== 999999 || driveSave(s).money !== purse) stop('Developer money', s.money, driveSave(s).money)
    s.money -= 500; prefs.dev = false; update(1/60)
    if (s.money !== purse || 'purse' in s) stop('Real purse', s.money, purse)
    prefs.dev = dev
    // Feet stand on the door steps of a village house, wheels do not.
    {
      const { at, out, level } = porchSteps[0], onTop = [at[0] + out[0] * 0.3, at[1] + out[1] * 0.3], car = s.car
      const height = (driving) => { s.car = driving; return ground(...onTop) + rampHeight(...onTop) }
      const walking = height(false), wheels = height(true)
      s.car = car
      if (!(Math.abs(walking - Math.max(level + 0.43, ground(...onTop))) < 0.01 && wheels === ground(...onTop))) stop('Door steps', walking, wheels, level)
    }
    // The headlamp stops at a house instead of shining through it (Palade, seen by Codex).
    const lamp = scene.getObjectByName('headlamp'), lampWas = { x: s.x, y: s.y, car: s.car, foot: s.foot, hour: s.islandSeconds, yaw }
    const reach = (heading) => {
      Object.assign(s, { x: 1109.53, y: 457.83, car: true, foot: false, islandSeconds: ((23 + 24 - 15 - 1 / 3) % 24) * 120 })
      yaw = heading; atmosphereTick(0); renderWorld(1 / 60)
      return lamp.distance
    }
    const wall = reach(-Math.PI / 2), road = reach(Math.PI / 2)
    if (!(wall < 20 && road === 70)) stop('Headlamp through a house', wall, road)
    // The player's own lamps lay their patch on the road too, and only from a car.
    atmosphereTick(0); const driving = beams(); s.car = false; s.foot = true; atmosphereTick(0)
    if (driving - beams() !== 2) stop('Own light on the road', driving, beams())
    Object.assign(s, { x: lampWas.x, y: lampWas.y, car: lampWas.car, foot: lampWas.foot, islandSeconds: lampWas.hour }); yaw = lampWas.yaw; atmosphereTick(0)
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

# Dealer identifiers, plates and stock colours from tagged v1.0.0 (3ff4b0a7).
# These are synthetic saves laid out like that release, not exported player files.
old_dealer = [
    ("e36", "336 HII", 0xb72025), ("e46", "346 HII", 0x145bb9),
    ("e92", "392 HII", 0xd9e3eb), ("e60", "560 HII", 0x343b53),
    ("omega", "200 OPL", 0x125441), ("passat", "190 VW", 0x69374a),
]

save_checks = """() => {
    const stop = (...text) => { throw Error(text.join(' ')) };
    const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
    const cases = [];
    // Synthetic fixtures shaped like the tagged 1.0.0 save, not exported player files.
    for (const story of [0, 6, 19]) for (const mode of ['foot', 'car', 'prison']) {
        const old = {
            x: mode === 'prison' ? 812 : 210, y: mode === 'prison' ? 372 : 398,
            stage: 5, story, money: 77, distance: 100, seen: [1],
            carAt: [488, 452, 1.5], foot: mode === 'foot', car: mode === 'car',
            jail: mode === 'prison' ? 50 : 0,
        };
        // A later unversioned shape adds fields but is not a claimed 1.1 release.
        for (const fixture of [old, {...old, tune: 3, fuel: {'036 HIU': 28}, best: 41}]) {
            const raw = ' ' + JSON.stringify(fixture) + ' ';
            localStorage.hiiu1 = raw;
            const loaded = readLocalState(raw);
            if (loaded.map !== 2 || !close([loaded.x, loaded.y], worldAt(old.x, old.y)) ||
                !close(loaded.carAt, worldAt(...old.carAt)) || loaded.carAt[2] !== 1.5 ||
                loaded.story !== story || loaded.stage !== 5 || loaded.money !== 77 ||
                loaded.distance !== 250 || loaded.best !== undefined ||
                loaded.foot !== old.foot || loaded.car !== old.car || loaded.jail !== old.jail ||
                (fixture.tune && (loaded.tune !== 3 || loaded.fuel['036 HIU'] !== 28)))
                stop('Legacy save', story, mode);
            if (localStorage.hiiu1backup !== raw) stop('Legacy backup lost the original bytes');
            const again = readLocalState(JSON.stringify(loaded));
            if (!close([again.x, again.y], [loaded.x, loaded.y]) || !close(again.carAt, loaded.carAt))
                stop('Legacy save moved twice', story, mode);
            cases.push(mode);
        }
    }
    const original = JSON.stringify({version: 1, game: {
        x: 754, y: 270, stage: 5, power: 0, ride: false, seen: [], distance: 100,
        story: 6, carAt: [488, 452, 1.75], carLook: [0x8c1010, '123 HII'],
        journal: {task: 0, round: 0, seconds: 0, finished: [], paint: 0},
    }});
    const album = validateAlbum(JSON.parse(original));
    if (album.story !== 6 || !close(album.carAt, worldAt(488, 452)) ||
        album.carAt[2] !== 1.75 || album.carLook?.[0] !== 0x8c1010 ||
        album.carLook[1] !== '123 HII' || album.carLook[1] === s.carLook?.[1])
        stop('Album did not restore its own parked car');
    const again = readLocalState(JSON.stringify(album));
    if (!close(again.carAt, album.carAt) || again.carAt[2] !== 1.75 || again.carLook[1] !== '123 HII')
        stop('Album car moved or changed on reload');
    for (const malformed of ['[1,2]', JSON.stringify('broken'), '42', 'true']) {
        let rejected = false;
        try { readLocalState(malformed); } catch { rejected = true; }
        if (!rejected) stop('Invalid save root accepted', malformed);
    }
    return cases.length;
}"""

class QuietGameHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def serve_game():
    # Keep one HTTP origin for the browser storage and stop it before Python exits.
    handler = partial(QuietGameHandler, directory=root)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        worker = Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05})
        worker.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/Hiiumaa.html"
        finally:
            server.shutdown()
            worker.join()


with serve_game() as url, sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 640, "height": 400})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("if(!localStorage.hiiu1){localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2});"
                         "localStorage.hiiu1=" + json.dumps(json.dumps(old_save)) + "}")
    started = perf_counter()
    page.goto(url, timeout=120000)
    page.wait_for_function("typeof scene !== 'undefined' && !!scene", timeout=120000)
    result = page.evaluate(check)
    assert page.evaluate(save_checks) == 18
    # Grass grows along yard walls, never through the floor of Selver.
    assert page.evaluate("""() => {
        const grass = (x, z) => tintMap.image.data[(Math.round((z-MAP.z)/CELL)*GW + Math.round((x-MAP.x)/CELL))*4+3];
        for (let x = shop.x-20; x < shop.x+20; x++) for (let z = shop.z-16; z < shop.z+16; z++)
            if (inShop(x, z) && grass(x, z)) return false;
        return [...yardWalls].filter(([x, z]) => grass(x, z) > 30).length > yardWalls.size/2;
    }""")

    # Reload the real 3D game for each saved vehicle, not just its JSON validator.
    modern_dealer = page.evaluate("bmwShop.map(({kind, plate, colour}) => [kind, plate, colour])")
    assert {car[0] for car in modern_dealer} == ({car[0] for car in old_dealer} - {"e92"}) | {"ponyche", "gls"}
    modern_spawn = page.evaluate("worldAt(210, 398)")
    modern_parked = page.evaluate("worldAt(214, 397)")
    page.close()
    print(f"island initial world: {perf_counter() - started:.1f} s", flush=True)
    started = perf_counter()
    for modern, catalogue in ((False, old_dealer), (True, modern_dealer)):
        for kind, plate, colour in catalogue:
            spawn = modern_spawn if modern else [210, 398]
            parked = modern_parked if modern else [214, 397]
            tune = 3 if modern else 2
            fixture = {
                "x": spawn[0], "y": spawn[1], "stage": 5, "story": 6, "money": 77,
                "bmws": [kind], "car": False, "foot": True,
                "carAt": [*parked, 0.6], "carLook": [colour, plate, kind], "tune": tune,
            }
            if modern:
                # Later synthetic fixture; no released v1.1.0 is available.
                fixture.update(map=2, fuel={plate: 28}, builds={
                    plate: {"tyres": 2, "brakes": 4, "low": 1, "rims": 2, "unknown": 1},
                    "036 HIU": {"low": 2},
                })
            raw = " " + json.dumps(fixture) + " "
            page = browser.new_page(viewport={"width": 640, "height": 400})
            page.on("pageerror", lambda e: errors.append(str(e)))
            # Seed before game scripts on this fresh, private origin context, not on reload.
            page.add_init_script("""if (location.search === '?fixture') {
                localStorage.hiiuSettings = JSON.stringify({opening:false,menu:false,quality:2});
                localStorage.hiiu1 = """ + json.dumps(raw) + ";}")
            page.goto(url + "?fixture", timeout=120000)
            if kind == "e92":
                page.wait_for_function("typeof myCar !== 'undefined' && myCar?.visible", timeout=30000)
                assert page.evaluate("""raw => {
                    const old = JSON.parse(raw);
                    const restored = driveSave(old);
                    const saved = readLocalState(JSON.stringify(s));
                    const dev = readLocalState(JSON.stringify({...old, purse: 42, money: 999999}));
                    return myCar.userData.look[1] === "036 HIU" && !s.carLook && !s.bmws.length &&
                        !Object.hasOwn(carBodies, "e92") && s.story === 6 && s.tune === 2 &&
                        s.money === 28077 && saved.money === 28077 &&
                        restored.money === 28077 && restored.carLook === null && !restored.bmws.length &&
                        dev.purse === 28042 && dev.money === 999999;
                }""", raw)
                page.close()
                continue
            try:
                page.wait_for_function("""({kind, plate, parked, modern}) =>
                    typeof myCar !== 'undefined' && myCar?.visible &&
                    myCar.userData.look[1] === plate && myCar.userData.look[2] === kind &&
                    myCar.userData.size === carBodies[kind].at && myCar.userData.kit === dealerFleet[kind] &&
                    (!modern || (myCar.userData.dressed === s.builds[plate] &&
                        myCar.userData.drop === 0.025 && myCar.userData.rims === "double")) &&
                    Math.hypot(myCar.position.x - parked[0], myCar.position.z - parked[1]) < 0.05""",
                    arg={"kind": kind, "plate": plate, "parked": modern_parked, "modern": modern}, timeout=30000)
            except Exception:
                detail = page.evaluate("""() => {
                    const u = myCar?.userData;
                    return {look: u?.look, visible: myCar?.visible,
                        position: myCar?.position?.toArray(),
                        kind: u?.look?.[2], kit: u?.kit === dealerFleet[u?.look?.[2]],
                        body: u?.size === carBodies[u?.look?.[2]]?.at,
                        expectedBuild: s.builds?.[u?.look?.[1]], dressed: u?.dressed,
                        drop: u?.drop, rims: u?.rims};
                }""")
                raise AssertionError(f"Parked car {kind}/{plate}, modern={modern}, expected {modern_parked}: {detail}; page errors: {errors[-3:]}") from None
            assert page.evaluate("""({kind, plate, tune, parked, modern, raw}) =>
                s.map === 2 && s.bmws.includes(kind) && s.carLook[1] === plate &&
                s.tune === tune && Math.hypot(s.carAt[0] - parked[0], s.carAt[1] - parked[1]) < 0.01 &&
                s.carAt[2] === 0.6 && s.story === 6 &&
                (!modern ? localStorage.hiiu1backup === raw && !Object.keys(s.builds).length :
                    s.fuel[plate] === 28 && s.builds[plate]?.tyres === 2 &&
                    s.builds[plate]?.low === 1 && s.builds[plate]?.rims === 2 &&
                    Object.keys(s.builds[plate]).length === 3 && s.builds["036 HIU"]?.low === 2)""",
                {"kind": kind, "plate": plate, "tune": tune, "parked": modern_parked,
                 "modern": modern, "raw": raw}), (modern, kind, plate)
            if modern and kind == "ponyche":
                ponyche_page = page
            else:
                page.close()

    print(f"island car fixtures: {perf_counter() - started:.1f} s", flush=True)
    started = perf_counter()
    # Reload the modern Ponyche again from the game's own autosave.
    page = ponyche_page
    assert page.evaluate("""() => {
        if (!save()) return false;
        history.replaceState(null, "", location.pathname);
        return true;
    }""")
    page.reload(timeout=120000)
    page.wait_for_function("""typeof myCar !== 'undefined' && myCar?.visible &&
        myCar.userData.look[1] === '911 HII' && myCar.userData.size === carBodies.ponyche.at &&
        s.fuel['911 HII'] === 28 && s.builds['911 HII']?.tyres === 2 &&
        myCar.userData.dressed === s.builds['911 HII'] && myCar.userData.rims === "double" """,
        timeout=30000)

    page.close()
    print(f"island final reload: {perf_counter() - started:.1f} s", flush=True)
    started = perf_counter()
    invalid = browser.new_page(viewport={"width": 640, "height": 400})
    invalid.on("pageerror", lambda e: errors.append(str(e)))
    invalid.add_init_script("""localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2});
                              localStorage.hiiu1=' [1,2] ';""")
    invalid.goto(url, timeout=120000)
    invalid.wait_for_function("typeof scene !== 'undefined' && !!scene", timeout=120000)
    assert invalid.evaluate("""s.stage === 0 && !Object.hasOwn(s, '0') &&
                               localStorage.hiiu1backup === ' [1,2] '""")
    assert not errors, errors
    print(f"island invalid fixture: {perf_counter() - started:.1f} s", flush=True)
    browser.close()
print(f"{result['length']} m of road, slowest route {result['slow']} ms, at most {result['most']} pieces of ground, island ok")
