"""Measures how every car accelerates, brakes, turns and slides, and checks it against its class."""
import json
import os
from pathlib import Path
from time import perf_counter

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent.parent
measure = """() => {
    // Physics alone: no scenery, no missions, no frame loop.
    update = () => {}; renderWorld = () => {}
    const road = roads[0][1], position = myCar.position, real = myCar, rows = {}
    let field
    for (let x = 300; x < 900 && !field; x += 7) for (let z = 200; z < 600; z += 7)
        if (offRoad(x, z) > 12 && !paved(x, z) && sample(shoreGap, x, z) > 20) { field = [x, z]; break }
    const start = (kit, at = road, kmh = 0) => {
        myCar = {userData: {kit, look: [0, 'TEST']}, position}
        ;[s.x, s.y] = at; s.car = true; s.damage = {}; s.tune = 0; wetness.value = 0
        resetCarMotion(); keys = {}; route = []; yaw = 0; velocity = kmh / 3.6
        motor.car = null
    }
    const drive = (turn, gas, seconds, hz = 60, each) => {
        for (let n = 1; n <= Math.round(seconds * hz); n++) { driveCar(turn, gas, 1 / hz); if (each?.(n / hz)) return n / hz }
    }
    const slip = () => Math.atan2(ride.side, Math.abs(velocity)) * 57.3
    const measured = kit => {
        const r = {}
        start(kit); let gears = 0, last = 0
        r.hundred = drive(0, 1, 60, 60, () => velocity * 3.6 >= 100)
        start(kit); r.oneEighty = drive(0, 1, 90, 60, () => velocity * 3.6 >= 180) || 0
        start(kit); drive(0, 1, 120, 60, () => { if (telemetry.gear < last) gears++; last = telemetry.gear }); r.top = velocity * 3.6; r.hunting = gears
        start(kit, road, 100); let way = 0
        drive(0, -1, 9, 60, () => { way += Math.max(0, velocity) / 60; return velocity <= .1 }); r.stop = way
        start(kit, field, 100); way = 0
        drive(0, -1, 20, 60, () => { way += Math.max(0, velocity) / 60; return velocity <= .1 }); r.grassStop = way
        // Held turn from 80 km/h without throttle and with it: the car must bend, never spin.
        for (const [name, gas, kmh] of [['coast', 0, 80], ['power', 1, 80], ['fast', 1, 140]]) {
            start(kit, road, kmh); let worst = 0, side = 0
            drive(1, gas, 3, 60, () => { worst = Math.max(worst, Math.abs(slip())); side = Math.max(side, Math.abs(velocity * ride.spin)) })
            r[name] = [worst, side, velocity * 3.6, yaw * 57.3]
        }
        // Handbrake flick, then throttle and steering against the slide.
        start(kit, road, 75); drive(1, 0, .25); keys[' '] = true; drive(1, 1, .7); keys = {}
        r.flick = Math.abs(slip()); let peak = 0
        drive(1, 1, .6, 60, () => { peak = Math.max(peak, Math.abs(slip())) }); r.drift = [peak, Math.abs(slip()), velocity * 3.6]
        drive(-.6, .0001, .5); r.back = Math.abs(slip()); drive(0, 0, 1.5); r.straight = Math.abs(slip()); r.after = velocity * 3.6
        return r
    }
    const kits = {e36: undefined}
    for (const [k, v] of Object.entries(fleet)) if (!v.bike) kits[k] = v
    for (const [k, v] of Object.entries(dealerFleet)) if (k !== 'e36') kits[k] = v
    for (const [name, kit] of Object.entries(kits)) rows[name] = measured(kit)
    // The same inputs must give the same car on slow and fast screens.
    const rates = [30, 60, 144].map(hz => { start(); drive(0, 1, 6, hz); drive(.6, 1, 1.5, hz); return [velocity, ride.side, yaw] })
    const coast = gear => { start(undefined, road, 60); drive(0, 0, 2); return velocity * 3.6 }
    // Walk from the road into the grass: grip may only fade, never jump.
    let jump = 0, before = null; const names = []
    for (const [a, b, u, v, length] of segments.slice(0, 40)) for (let n = 0; n < 60; n++) {
        const x = a - v / length * n * .25, z = b + u / length * n * .25
        if (paved(x, z)) { before = null; continue }
        const g = getSurfaceAt(x, z)
        if (!names.includes(g.name)) names.push(g.name)
        if (n && before !== null) jump = Math.max(jump, Math.abs(g.grip - before))
        before = g.grip
    }
    // Shift only matters while steering: straight ahead it must change nothing.
    start(); keys = {shift: true}; drive(0, 1, 5); const shifted = velocity; start(); drive(0, 1, 5); const plain = velocity
    // Steering with Shift, or with the drift kit, swings the tail out. Letting go straightens the car.
    const slide = (shift, kit) => { start(undefined, road, 60); s.tune = 0; s.builds = kit ? {[myCar.userData.look[1]]: {diff: 1}} : {}
        let most = 0; for (let i = 0; i < 240; i++) { keys = shift && i < 90 ? {shift: true} : {}; driveFourWheels(carSpec(), i < 90 ? 1 : 0, 1, 1 / 60); if (i < 90) most = Math.max(most, Math.abs(Math.atan2(ride.side, velocity))) }
        keys = {}; s.builds = {}; return [most, Math.abs(Math.atan2(ride.side, velocity))] }
    // Spinning the tyres on the spot first makes the start a little quicker.
    const launch = warm => { start(dealerFleet.e36); for (let i = 0; i < warm * 60; i++) driveCar(0, 1, 1 / 60, true)
        for (let i = 0; i < 180; i++) driveCar(0, 1, 1 / 60); return [velocity, ride.boost] }
    const warm = launch(1.5), cold = launch(0), boost = [warm[0] / cold[0], warm[1], cold[1]]
    const drifts = {grip: slide(false, false), shift: slide(true, false), kit: slide(false, true)}
    // Throttle and a held wheel from rest, no Shift: the tail comes out and the car turns tightly, not a slow circle.
    start(); for (let i = 0; i < 180; i++) driveFourWheels(carSpec(), 1, 1, 1 / 60)
    const donut = [Math.abs(Math.atan2(ride.side, velocity)), Math.abs(ride.spin)]
    for (let i = 0; i < 90; i++) driveFourWheels(carSpec(), 0, 1, 1 / 60)
    donut.push(Math.abs(Math.atan2(ride.side, velocity)))
    const winterDrifts = [-1, 1].flatMap(turn => [0, 45].map(initial => {
        start(undefined, road, initial);
        snowNow[0] = 1;
        keys = {w: true, [turn < 0 ? 'a' : 'd']: true};
        drive(turn, 1, 6);
        const speed = telemetry.speed, angle = Math.abs(telemetry.slipAngle);
        keys = {w: true};
        drive(0, 1, 2);
        snowNow[0] = 0;
        return {initial, speed, angle, exit: Math.abs(telemetry.slipAngle)};
    }));
    // Steering on the throttle may cost some speed, never most of it: stock, drift kit and upgraded engine.
    const held = (name, turn, kmh, diff = 0, tune = 0) => { start(dealerFleet[name], road, kmh); s.tune = tune; s.builds = diff ? {TEST: {diff: 1}} : {}
        for (let i = 0; i < 240; i++) driveCar(turn, 1, 1 / 60)
        const v = Math.hypot(velocity, ride.side) * 3.6; s.builds = {}; s.tune = 0; return v }
    const cornering = {away: held('e36', 1, 0) / held('e36', 0, 0), drift: held('e36', 1, 60, 1), upgraded: held('e46', 1, 0, 0, 4)}
    const glsLevels = Array.from({length:5}, (_, level) => {
        start(dealerFleet.gls); s.tune = level;
        const to100 = drive(0, 1, 25, 60, () => velocity * 3.6 >= 100);
        const to200 = to100 + drive(0, 1, 40, 60, () => velocity * 3.6 >= 200);
        drive(0, 1, 120);
        return {to100, to200, power:tuning.power, top:velocity * 3.6};
    });
    const kept = savedBuilds({AAA: {gearbox: 2, diff: 1}, BBB: {gearbox: 9, diff: 2}})
    start(); s.tune = 4; const tuned = drive(0, 1, 30, 60, () => velocity * 3.6 >= 100)
    start(undefined, road, 100); wetness.value = 1; let wet = 0
    drive(0, -1, 20, 60, () => { wet += Math.max(0, velocity) / 60; return velocity <= .1 }); wetness.value = 0
    start(undefined, road, 60); drive(0, 0, .1); const live = {...telemetry}
    myCar = real
    return {rows, rates, coast: coast(), field: getSurfaceAt(...field).name, road: getSurfaceAt(...road).name, live, jump, names, shifted, plain, tuned, wet, drifts, boost, donut, winterDrifts, kept, cornering, glsLevels}
}"""

coasting = """() => {
    const saved = {s, myCar, keys, route, yaw, velocity}, check = (ok, label) => { if (!ok) throw Error('Coasting: ' + label) }
    const spot = roads.flat().find(([x, z]) => [-3, 0, 3].every(dx => Array.from({length: 40}, (_, i) => i * 3 - 100).every(dz =>
        inside(x+dx, z+dz) && dryGround(x+dx, z+dz) && !blocked(x+dx, z+dz) && !trunkHit(x, z+3, x, z+dz, 0, 1, 2))))
    check(spot, 'no clear lane')
    const out = (kmh) => { s = {...saved.s, car: true, foot: false, damage: {}, x: spot[0], y: spot[1]}; yaw = 0; velocity = kmh / 3.6; keys = {}; route = []
        toggleCar(); const from = [...s.carAt]; for (let i = 0; i < 900; i++) update(1/60); return [from[1] - s.carAt[1], s.car] }
    check(out(0)[0] === 0, 'a standing car moved')
    const [rolled, inside_] = out(50); check(rolled > 40 && rolled < 120 && !inside_, 'rolled ' + rolled)
    const wall = [spot[0], spot[1] - 20, 4, .5]; obstacles.push(wall); const [stopped] = out(50); obstacles.splice(obstacles.indexOf(wall), 1)
    check(stopped > 10 && stopped < 20, 'wall ' + stopped)
    // A hard hit bounces back; the help menu puts a stuck car on the road.
    s = {...saved.s, car: true, foot: false, damage: {}, x: spot[0], y: spot[1]}; yaw = 0; velocity = 14; keys = {}
    obstacles.push(wall); let back = 0; for (let i = 0; i < 180; i++) { update(1/60); back = Math.min(back, velocity) }
    obstacles.splice(obstacles.indexOf(wall), 1); check(back < -1 && back > -5, 'bounce ' + back)
    s.x += 30; backToRoad(); check(!blocked(s.x, s.y) && freeRoadSpot(0).d < 1 && velocity === 0, 'not put back on the road')
    ;({s, myCar, keys, route, yaw, velocity} = saved)
}"""

tree_contacts = """() => {
    const cells = new Map(treeCells);
    const saved = {s, keys, route, yaw, velocity, clock, crashAt, driveCar, ride: {...ride}};
    const check = (pass, label) => { if (!pass) throw Error('Tree contact: ' + label) };
    const plant = (x, z) => {
        const key = Math.floor(x / 24) + ':' + Math.floor(z / 24);
        if (!treeCells.has(key)) treeCells.set(key, []);
        treeCells.get(key).push({x, z, y: ground(x, z), type: 0, h: 10, turn: 0});
    };
    try {
        treeCells.clear();
        // Board fences stop the whole car, also at speed.
        const pickets = [...stoneCells.values()].flat().filter(t => t.r === .1);
        check(pickets.length > 1000 && pickets.every(t => trunkHit(t.x, t.z + 4, t.x, t.z, 0, .9, 2)), 'board fence');
        // Sweep across a 24 m grid boundary; neither segment endpoint overlaps.
        plant(480, 480);
        const fast = trunkHit(480, 487, 480, 473, 0, .9, 2);
        check(fast && fast.t > 0 && fast.t < .5 && fast.approach > 0, 'thin trunk tunneled');
        check(!trunkHit(481.7, 487, 481.7, 473, 0, .9, 2), 'clear road-edge pass blocked');
        check(trunkHit(481, 487, 481, 473, 0, .9, 2), 'edge of car missed trunk');
        check(trunkHit(480, 473, 480, 487, 0, .9, 2), 'reverse approach skipped trunk');
        const overlap = trunkHit(480, 482.1, 480, 477, 0, .9, 2);
        check(overlap && overlap.t === 0 && overlap.approach === 0, 'shallow overlap drove through trunk');
        check(!trunkHit(480, 482.1, 480, 486, 0, .9, 2), 'shallow overlap trapped reverse');
        const flank = trunkHit(481, 480, 478, 480, 0, .9, 2);
        check(flank && flank.sideways && flank.t === 0 && flank.approach === 0, 'flank overlap drove through trunk');
        check(!trunkHit(481, 480, 484, 480, 0, .9, 2), 'flank overlap trapped escape');
        plant(482.4, 480);
        check(!trunkHit(480, 482.24, 480, 486, 0, .9, 2), 'paired trunks trap reversing car');
        check(!trunkHit(480, 482.24, 479, 486, .18, .9, 2), 'paired trunks trap angled escape');

        // Drive the real movement/damage update with controlled inputs and a private tree fixture.
        // Substituting only powertrain acceleration makes exact impact speeds independent of gear or surface.
        treeCells.clear();
        const spot = roads.flat().find(([x, z]) =>
            [-3, 0, 3].every(dx => [-7, -4, 0, 4, 9].every(dz =>
                inside(x+dx,z+dz) && dryGround(x+dx,z+dz) && !blocked(x+dx,z+dz) &&
                !z3Blocks(x+dx,z+dz) && !rampHeight(x+dx,z+dz))));
        check(spot, 'no clear fixture lane');
        const [x,z] = spot;
        plant(x,z);
        driveCar = (_turn, gas, dt) => { velocity += gas * 8 * dt; };
        const frame = dt => { clock += dt; update(dt); };
        const begin = speed => {
            s = {...saved.s, car:true, foot:false, ride:false, scooter:false, x, y:z+6, damage:{},
                gems:[...(saved.s.gems || [])]};
            resetCarMotion();
            yaw = 0;
            velocity = speed;
            route = [];
            keys = {};
            clock = 50;
            crashAt = -10;
        };
        const hit = (speed, hz) => {
            begin(speed);
            for (let n=0; n<4*hz && velocity; n++) frame(1/hz);
            check(!velocity && s.y > z && s.y < z+6, 'did not stop before tree center at '+hz+' fps');
        };
        hit(3,60);
        check(carDamage()===0, 'parking bump added damage');
        const hits = [];
        for (const hz of [30,60,144]) {
            hit(20,hz);
            hits.push([s.y,carDamage()]);
        }
        check(hits[0][1]>0 && hits.every(([y,d]) => Math.abs(y-hits[0][0])<.08 && d===hits[0][1]),
            'contact point or damage depends on frame rate');
        const damage = carDamage(), stop = s.y;
        keys = {w:true};
        for (let n=0; n<120; n++) frame(1/60);
        check(carDamage()===damage && Math.abs(s.y-stop)<.05, 'held throttle repeated contact damage');
        keys = {s:true};
        for (let n=0; n<48; n++) frame(1/60);
        check(s.y > stop+1.5, 'cannot reverse from tree contact');
        keys = {};
        velocity = 20;
        for (let n=0; n<60 && velocity; n++) frame(1/60);
        check(carDamage()>damage && s.y>z, 'fresh contact after backing off was not detected');

        // A building stops the nose, also at speed, and lets the car reverse out. Parked cars keep their own room.
        treeCells.clear();
        const house = [x, z-2, 3, 3];
        obstacles.push(house);
        try {
            for (const hz of [30,60,144]) {
                begin(28);
                for (let n=0; n<4*hz && velocity > 0; n++) frame(1/hz);
                const nose = s.y - 2.26 - (z+1);
                check(velocity <= 0 && velocity > -8 && nose > -.6 && nose < .2 && carDamage() > 20, 'nose in the wall at '+hz+' fps: '+nose);
            }
            const from = s.y;
            keys = {s:true};
            for (let n=0; n<48; n++) frame(1/60);
            check(s.y > from+1.5, 'cannot reverse from a wall');
            check(wallContact(x, z+2.5, 0, 1.04, 2.26), 'wall contact missing');
            house.car = true;
            check(!wallContact(x, z+2.5, 0, 1.04, 2.26), 'parked car counted twice');
        } finally { obstacles.splice(obstacles.indexOf(house), 1); }
        // GPS keeps moving on the existing route; it never consults trunk contacts.
        begin(0);
        route = [[x, z-4]];
        for (let n=0; n<120 && route.length; n++) frame(1/60);
        check(!route.length && Math.abs(s.y-z+4)<.05 && carDamage()===0, 'GPS route changed');
    } finally {
        treeCells.clear();
        for (const [k,v] of cells) treeCells.set(k,v);
        Object.assign(ride,saved.ride);
        ({s, keys, route, yaw, velocity, clock, crashAt, driveCar} = saved);
    }
}"""

rider_rules = """() => {
    const saved = {s, keys, route, yaw, velocity, clock, myCar, ride: {...ride}, wet: wetness.value};
    const check = (pass, label) => { if (!pass) throw Error('Rider rules: ' + label) };
    const [x, z] = roads[0][40], stones = [...stoneCells.values()].flat();
    const sit = (car, speed) => {
        myCar = car; s = {...saved.s, car: true, foot: false, ride: false, scooter: false, x, y: z, damage: {}, carAt: [x, z, 0]};
        resetCarMotion(); wetness.value = 0; yaw = 0; velocity = speed; route = []; keys = {}; heroFall = null; hop = 0;
    };
    try {
        // Stones stop cars and stay off everything people drive on.
        check(stones.length > 1000 && !stones.some(q => offRoad(q.x, q.z) < 4 + q.r || onTrack(q.x, q.z) < 1.6), 'stones on a road or track');
        const q = stones[0];
        check(trunkHit(q.x, q.z + 7, q.x, q.z - 7, 0, 1.04, 2.2), 'car drove through a stone wall');
        check(Math.hypot(passTrunks(q.x + .1, q.z, .25, 0)[0] - q.x, passSpot[1] - q.z) > q.r, 'walked through a stone wall');
        // The driver leaves on the left, also beside a neighbour.
        const wall = [x - 2.7, z, 1.1, 2.2];
        obstacles.push(wall);
        sit(saved.myCar, 0); leaveCar();
        obstacles.splice(obstacles.indexOf(wall), 1);
        check(s.x < x - 1 && s.foot, 'left through the passenger door');
        // Without load the engine races.
        sit(saved.myCar, 9);
        for (let i = 0; i < 60; i++) driveCar(0, 1, 1 / 60);
        ride.air = 1;
        for (let i = 0; i < 40; i++) driveCar(0, 1, 1 / 60);
        check(roadRevs(null, carSpec()) > carSpec().redline * .9, 'no revs in the air');
        // A bend is fine, holding the full lean at speed is not.
        const bike = parked.find(c => c.userData.kit?.name === 'Mootorratas');
        const hold = (seconds, speed) => { sit(bike, speed); for (let i = 0; i < 240 && s.car; i++) driveCar(i < seconds * 60 ? 1 : 0, 0, 1 / 60); return s.car };
        check(hold(1, 20) && Math.abs(ride.lean) < .2, 'a short bend threw the rider off');
        check(hold(4, 12), 'fell at town speed');
        velocity = 20;
        sit(bike, 22);
        for (let i = 0; i < 240 && s.car; i++) { velocity = 22; driveCar(1, 1, 1 / 60); }
        check(!s.car && ride.down === 1 && heroControlsLocked(), 'no fall from a held lean');
        // One coin buys half an hour of peace, a clock that was set back does not buy more.
        s.hush = Date.now() + hushTime - 5; check(hushed(), 'still begging');
        s.hush = Date.now() - 1; check(!hushed(), 'never begs again');
        s.hush = Date.now() + hushTime * 3; check(!hushed(), 'silent for too long');
        // The line on the map does not wobble and the finder knows every road.
        check(roads.flat().every(([a, b]) => safe[Math.round((b - MAP.z) / 5) * navWide + Math.round((a - MAP.x) / 5)]), 'the path finder misses a piece of road');
    } finally {
        heroFall = null; wetness.value = saved.wet; Object.assign(ride, saved.ride);
        ({s, keys, route, yaw, velocity, clock, myCar} = saved);
    }
}"""

# Resource retention during traversal alone, separate from the gameplay endurance test.
traverse_island = """() => {
    const check = (ok, message) => { if (!ok) throw Error(message); };
    check(renderer && lite, 'Expected a real WebGL context in economical graphics mode');
    const info = renderer.info, autoReset = info.autoReset;
    // Northern/eastern/southern/western approaches in the compressed game world.
    const stops = [[621,170],[919,340],[889,510],[680,642],[531,738],
                   [488,452],[210,391],[404,354],[621,170]].map(p => worldAt(...p));
    // Place the car once. Every subsequent metre is covered by the game's
    // automatic driving update, with its normal road and obstacle checks.
    const start = stops[0];
    Object.assign(s, {x:start[0], y:start[1], foot:false, car:true});
    resetCarMotion();
    keys = {};
    let sceneBaseline, gpuBaseline;
    try {
        info.autoReset = false;
        for (let lap = 0; lap < 7; lap++) {
            const counts = [], originDistance = s.distance;
            for (const [i, goal] of stops.slice(1).entries()) {
                go(...goal);
                check(route.length, `Lap ${lap+1} stop ${i+1}: GPS did not find a road: ${message}`);
                let ticks = 0;
                while (route.length && ticks++ < 2500) {
                    update(1/15);
                    if (ticks % 12 === 0) updateLook();
                }
                check(!route.length && dist(...goal) < 11,
                      `Lap ${lap+1} stop ${i+1}: stopped at ${s.x},${s.y}, expected near ${goal}: ${message}`);
                // Snap only the camera heading, not the player position.
                camYaw = yaw;
                info.reset();
                renderWorld(0);
                check(info.render.calls > 0 && !renderer.getContext().isContextLost(),
                      'WebGL did not draw a frame');
                let objects = 0;
                const uniqueGeometries = new Set();
                scene.traverse(object => {
                    objects++;
                    if (object.geometry) uniqueGeometries.add(object.geometry.uuid);
                });
                const {geometries, textures} = info.memory;
                check(geometries > 0 && textures > 0 && objects > 0, 'Empty scene resource counts');
                counts.push({position:[s.x,s.y,yaw], geometries, textures, objects, attached:uniqueGeometries.size});
            }
            check(s.distance - originDistance > 3500, 'Did not cover an island-length lap');
            if (lap === 1) sceneBaseline = counts;
            if (lap === 4) gpuBaseline = counts;
            for (const [i, count] of counts.entries()) {
                const label = `Lap ${lap+1} stop ${i+1}`;
                if (lap >= 2) {
                    const before = sceneBaseline[i];
                    check(count.position.every((v,n) => Math.abs(v-before.position[n]) < .001),
                          label + ': changed sample position or heading');
                    for (const key of ['attached','objects'])
                        check(count[key] <= before[key],
                              `${label}: scene ${key} grew from ${before[key]} to ${count[key]} (lap 2 baseline)`);
                }
                // Streamed terrain reuses its attached geometry. Some of it is
                // only registered by the GPU after the first few camera visits.
                if (lap >= 5) {
                    const before = gpuBaseline[i];
                    for (const key of ['geometries','textures'])
                        check(count[key] <= before[key],
                              `${label}: GPU ${key} grew from ${before[key]} to ${count[key]} (lap 5 baseline)`);
                }
            }
        }
        return true;
    } finally { info.autoReset = autoReset; }
}"""


drift_effects = """() => {
    const original = vehicle([0x476c90, '012 TST', 'e36']);
    const season = prefs.season, dt = 1 / 60, [x, z] = roads[0][1];
    let checked = 0;
    const check = (pass, label) => { if (!pass) throw Error('Drift effects: ' + label); };
    const summer = () => { prefs.season = 0; atmosphereTick(0); wetness.value = 0; };
    for (const kind of Object.keys(carBodies).filter(name => carBodies[name].at?.axles)) {
        const look = [0x476c90, '650 TST', kind];
        myCar = kind === 'z3' ? makeZ3() : kind === 'surf' ? islandVehicles.car :
            (fleet[kind] || dealerFleet[kind]) ? vehicle(look) : blenderCar(...look);
        for (const winter of [false, true]) {
            for (const puff of [...puffs, ...soot.pool]) puff.m.visible = false;
            summer();
            if (winter) { prefs.season = 1; atmosphereTick(0); }
            Object.assign(s, {x, y:z, car:true, foot:false, ride:false, scooter:false, damage:{}, fuel:{}, tune:0});
            resetCarMotion(); route = []; yaw = 0; velocity = 60 / 3.6;
            placeCar(myCar, x, z, yaw);
            keys = {w:true};
            driveCar(0, 1, dt); tyreSmoke(dt); exhaustSmoke(dt);
            const exhaust = soot.pool.find(puff => puff.m.visible);
            check(exhaust?.m.position.toArray().every(Number.isFinite), kind + ' tailpipe');
            const tail = exhaust.m.position.clone();
            myCar.position.x += 6; keys = {}; exhaustSmoke(dt);
            check(exhaust.m.position.distanceTo(tail) < 0.1, kind + ' exhaust followed vehicle');
            let emitted = false, peak = 0;
            const style = winter ? tyreWeather.snow : tyreWeather.smoke;
            for (let frame = 0; frame < 60; frame++) {
                keys = frame < 38 ? {w:true, ' ':true} : {w:true};
                driveCar(1, 1, dt); tyreSmoke(dt);
                peak = Math.max(peak, Math.abs(ride.side));
                emitted ||= puffs.some(puff => puff.m.visible && puff.style === style);
            }
            check(emitted, kind + (winter ? ' snow' : ' smoke') + ', peak lateral speed ' + peak.toFixed(2));
            checked++;
        }
        if (myCar !== islandVehicles.car) myCar.removeFromParent();
    }
    myCar = original;
    summer(); resetCarMotion();
    s.x = x; s.y = z; keys = {}; yaw = 0; route = []; velocity = 12; ride.side = 4;
    placeCar(myCar, x, z, yaw);
    const start = tyreMarks.count;
    for (let i = 0; i < 6; i++) {
        lastSpot = [x, z + (i - 1) * 0.46];
        s.y = z + i * 0.46;
        tyreSmoke(dt);
    }
    check(tyreMarks.count > start && tyreMarks.mesh.visible, 'no mark on dry asphalt');
    const { geometry } = tyreMarks.mesh, data = geometry.attributes.position.array;
    const offset = (tyreMarks.next + tyreMarkLimit - 1) % tyreMarkLimit * 12;
    const prior = data.slice(offset, offset + 12);
    const wheel = myCar.userData.wheels.at(-1).wheel.parent.position;
    check(Math.abs((prior[0] + prior[3]) / 2 - x - wheel.x) < 0.01, 'mark is not under rear tyre');
    s.x += 10; ride.side = 0; tyreSmoke(dt);
    check(prior.every((position, index) => position === data[offset + index]), 'mark followed vehicle');
    prefs.season = 1; atmosphereTick(0); tyreSmoke(dt);
    check(!tyreMarks.mesh.visible, 'dry rubber marks are visible through snow');
    prefs.season = season; atmosphereTick(0);
    return checked;
}"""


started = perf_counter()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 640, "height": 360})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})")
    page.goto((root / "Hiiumaa.html").as_uri(), timeout=120000)
    # Wait for the first gameplay render after the startup warm-up pass.
    page.wait_for_function(
        "typeof myCar !== 'undefined' && !!myCar && !!roadGap && renderer?.info.render.frame > 1",
        timeout=120000,
    )
    print(f"driving first startup: {perf_counter() - started:.1f} s", flush=True)
    started = perf_counter()
    page.evaluate(coasting)
    page.evaluate(tree_contacts)
    page.evaluate(rider_rules)
    result = page.evaluate(measure)
    print(f"drift effects checks: {page.evaluate(drift_effects)} car/season combinations", flush=True)
    print(f"driving physics checks: {perf_counter() - started:.1f} s", flush=True)

    # The physics page disables both update() and renderWorld(). Use a clean page.
    page.close()
    started = perf_counter()
    traversal = browser.new_page(viewport={"width": 640, "height": 360})
    traversal_errors = []
    traversal.on("pageerror", lambda e: traversal_errors.append(str(e)))
    traversal.add_init_script("localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})")
    url = "http://localhost/Hiiumaa.html"
    traversal.route(url, lambda route: route.fulfill(path=root / "Hiiumaa.html", content_type="text/html"))
    traversal.goto(url, timeout=120000)
    traversal.wait_for_function("!!renderer && !!myCar && !!roadGap", timeout=120000)
    print(f"driving traversal startup: {perf_counter() - started:.1f} s", flush=True)
    started = perf_counter()
    assert traversal.evaluate("""() => {
        const [x,z] = roads[0][1], original = myCar;
        Object.assign(s,{x,y:z,car:true,foot:false,ride:false,scooter:false,damage:{},fuel:{}});
        for (const kind of ["e36","passat","gls"]) {
            myCar = vehicle([0x445566,"BURN TEST",kind]);
            for (const season of [0,1]) {
                prefs.season=season; atmosphereTick(0);
                resetCarMotion();
                Object.assign(s,{x,y:z});
                route=[]; velocity=0; keys={w:true,s:true};
                const wheels = myCar.userData.wheels;
                const before = wheels.map(w=>w.wheel.rotation.x);
                for (let i=0;i<20;i++) { update(1/60); updateCars(1/60); }
                if (!ride.burnout || Math.hypot(s.x-x,s.y-z)>.06 || telemetry.rpm<1900 ||
                    !puffs.some(p=>p.m.visible && p.style===(season ? tyreWeather.snow : tyreWeather.smoke))) return false;
                for (const [i, wheel] of wheels.entries())
                    if ((Math.abs(wheel.wheel.rotation.x-before[i])>1) !== drivenWheel(carSpec(),wheel.steer)) return false;
                keys={w:true}; update(1/60);
                if (ride.burnout || velocity <= 0) return false;
            }
            myCar.removeFromParent();
        }
        prefs.season=0; atmosphereTick(0); myCar=original;
        return true;
    }"""), "Burnout should hold the car, spin its driven axle(s), and release normally"
    assert traversal.evaluate(traverse_island)
    print(f"driving seven-lap traversal: {perf_counter() - started:.1f} s", flush=True)
    print("island traversal: seven laps, stable scene and GPU resource counts", flush=True)
    assert not traversal_errors, traversal_errors
    browser.close()

# Seconds to 100 km/h, top speed in km/h and metres from 100 km/h to rest on dry asphalt.
targets = {
    "sedan": (23, 130, 48), "hatch": (17, 144, 44), "van": (19.3, 135, 47), "pickup": (13.2, 148, 46),
    "passat": (13.3, 171, 42), "omega": (11.8, 180, 42), "e36": (10.9, 194, 40), "e46": (8.2, 212, 38),
    "superb": (11.5, 184, 41),
    "e60": (7.6, 220, 37), "ponyche": (5.5, 252, 35), "gls": (5.5, 225, 42),
}
assert not errors, errors
assert set(result["rows"]) == set(targets), "Give every new car a row in carSpecs and in targets"
print("car       0-100 s  0-180 s  top km/h  100-0 m  grass m  drift deg")
for name, r in result["rows"].items():
    print(f'{name:9} {r["hundred"]:7.1f} {r["oneEighty"] or 0:8.1f} {r["top"]:9.0f} {r["stop"]:8.1f} {r["grassStop"]:8.1f} {r["drift"][0]:10.0f}')
    hundred, top, stop = targets[name]
    assert abs(r["hundred"] - hundred) < 1, (name, "0-100", r["hundred"])
    assert abs(r["top"] - top) < 6, (name, "top speed", r["top"])
    assert abs(r["stop"] - stop) < 4 and r["grassStop"] > r["stop"] * 1.4, (name, "brakes", r["stop"], r["grassStop"])
    assert not r["hunting"], (name, "gearbox keeps changing down on a flat road")
    # Holding A or D bends the car without spinning it, also at 140 km/h.
    for turn in ("coast", "power", "fast"):
        assert r[turn][0] < 9 and r[turn][1] > 6 and r[turn][3] > 25, (name, turn, r[turn])
    # The handbrake breaks the tail loose, and the slide stays inside what a player can catch.
    # Held throttle and wheel then settle into a 45 degree drift.
    assert r["flick"] > 20 and 25 < r["drift"][0] < 52, (name, "slide", r["flick"], r["drift"])
    assert r["straight"] < 3 and r["after"] > 20, (name, "recovery", r["straight"], r["after"])

slow, normal, quick = result["rates"]
for other in (slow, quick):
    assert abs(other[0] - normal[0]) < 0.15 and abs(other[1] - normal[1]) < 0.05 and abs(other[2] - normal[2]) < 0.02, result["rates"]
assert 45 < result["coast"] < 56, ("engine braking", result["coast"])
assert result["road"] == "asphalt" and result["field"] == "grass"
assert {"asphalt", "gravel", "grass"} <= set(result["names"]) and result["jump"] < 0.12, (result["names"], result["jump"])
assert result["shifted"] == result["plain"], "Shift must not change a car"
assert 7 < result["tuned"] < 8, result["tuned"]
levels = result["glsLevels"]
for level, row in enumerate(levels):
    assert abs(row["power"] - 1.1 ** level) < 1e-9, levels
    assert abs(row["top"] - 225) < 1, levels
    if level:
        assert row["to100"] < levels[level - 1]["to100"] and row["to200"] < levels[level - 1]["to200"], levels
assert 25 < levels[0]["to200"] < 30 and 14 < levels[-1]["to200"] < 18, levels
c = result["cornering"]
assert c["away"] > .7 and c["drift"] > 45 and c["upgraded"] > 65, ("steering eats the speed", c)
for winter in result["winterDrifts"]:
    assert winter["speed"] > (30 if winter["initial"] else 23), ("winter drift lost speed", winter)
    assert 0.31 < winter["angle"] < 0.7 and winter["exit"] < 0.15, ("winter drift angle and exit", winter)
gain, warm, cold = result["boost"]
assert 1.02 < gain < 1.12 and warm > 0 and not cold, ("warm tyre start", result["boost"])
angle, spin, after = result["donut"]
assert angle > .45 and spin > 1.1 and after < .12, ("power oversteer", result["donut"])
d = result["drifts"]
assert d["shift"][0] > d["grip"][0] + .25 and d["kit"][0] > d["grip"][0] + .25, d
assert max(d["shift"][1], d["kit"][1]) < .12, d
assert result["kept"] == {"AAA": {"gearbox": 2, "diff": 1}, "BBB": {}}, result["kept"]
assert result["wet"] > result["rows"]["e36"]["stop"] * 1.2
live = result["live"]
assert 59 < live["speed"] < 60.1 and 800 < live["rpm"] < live["maxRpm"] and live["gear"] == 2 and live["surface"] == "asphalt", live
print("driving ok")
