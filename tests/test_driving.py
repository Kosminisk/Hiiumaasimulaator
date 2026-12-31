"""Measures how every car accelerates, brakes, turns and slides, and checks it against its class."""
import json
import os
from pathlib import Path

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
    // Shift belongs to walking. In a car it must change nothing.
    start(); keys = {shift: true}; drive(0, 1, 5); const shifted = velocity; start(); drive(0, 1, 5); const plain = velocity
    start(); s.tune = 4; const tuned = drive(0, 1, 30, 60, () => velocity * 3.6 >= 100)
    start(undefined, road, 100); wetness.value = 1; let wet = 0
    drive(0, -1, 20, 60, () => { wet += Math.max(0, velocity) / 60; return velocity <= .1 }); wetness.value = 0
    start(undefined, road, 60); drive(0, 0, .1); const live = {...telemetry}
    myCar = real
    return {rows, rates, coast: coast(), field: getSurfaceAt(...field).name, road: getSurfaceAt(...road).name, live, jump, names, shifted, plain, tuned, wet}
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
                for (let n=0; n<4*hz && velocity; n++) frame(1/hz);
                const nose = s.y - 2.26 - (z+1);
                check(!velocity && nose > -.6 && nose < .2 && carDamage() > 20, 'nose in the wall at '+hz+' fps: '+nose);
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
    let baseline;
    const laps = [], failures = [], identities = [];
    const baselineIds = [], firstSeen = new Map(), registrations = [];
    let events = [];
    window.hiiuGeometryEvent = (kind, object, geometry) => events.push({
        kind, id:geometry.uuid, mesh:object?.id, type:geometry.type, name:object?.name || object?.type || null,
        parent:object?.parent?.name || object?.parent?.type || null
    });
    try {
        info.autoReset = false;
        // Laps 5–10 are diagnostic only. The original laps 3–4 still gate CI.
        for (let lap = 0; lap < 10; lap++) {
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
                events = [];
                const gpuBefore = info.memory.geometries;
                renderWorld(0);
                const gpuAfter = info.memory.geometries;
                const gpuAdded = events.filter(e => e.kind === "register");
                const gpuRemoved = events.filter(e => e.kind === "dispose");
                check(gpuAfter-gpuBefore === gpuAdded.length-gpuRemoved.length,
                      "Three GPU registration probe does not match the renderer count");
                check(info.render.calls > 0 && !renderer.getContext().isContextLost(),
                      'WebGL did not draw a frame');
                let objects = 0;
                const attached = new Set();
                const terrainMeshes = new Map();
                for (const [slot, c] of chunks.entries()) {
                    if (c.fine) terrainMeshes.set(c.fine, `fine:${slot}`);
                    if (c.coarse) terrainMeshes.set(c.coarse, `coarse:${slot}`);
                }
                scene.traverse(object => {
                    objects++;
                    if (object.geometry) {
                        const id = object.geometry.uuid;
                        attached.add(id);
                        if (!firstSeen.has(id))
                            firstSeen.set(id, [object.name || object.type, object.parent?.name || object.parent?.type,
                                               object.geometry.type, terrainMeshes.get(object) || null]);
                    }
                });
                const terrain = terrainMeshes.size;
                const slots = new Map([...terrainMeshes].map(([mesh, slot]) => [mesh.id, slot]));
                if (lap === 1) baselineIds[i] = attached;
                registrations.push({lap:lap+1, stop:i+1, gpuBefore, gpuAfter,
                    added:gpuAdded.map(e => ({...e, first:firstSeen.get(e.id), slot:slots.get(e.mesh),
                        inLap2:baselineIds[i]?.has(e.id) ?? null,
                        inLap2Stop1:baselineIds[0]?.has(e.id) ?? null})), removed:gpuRemoved});
                if (lap >= 2) {
                    const previous = baselineIds[i];
                    const added = [...attached].filter(id => !previous.has(id));
                    const removed = [...previous].filter(id => !attached.has(id));
                    identities.push({
                        lap:lap+1, stop:i+1, retained:attached.size-added.length,
                        added:added.map(id => [id, ...firstSeen.get(id)]),
                        removed:removed.map(id => [id, ...firstSeen.get(id)])
                    });
                }
                const cameraPose = [
                    useEyeView() ? 'eye' : useOrbitView() ? 'orbit' : 'follow',
                    ...camera.position.toArray(), ...camera.getWorldDirection(new T.Vector3()).toArray()
                ].map(v => typeof v === 'number' ? Number(v.toFixed(3)) : v);
                const {geometries, textures} = info.memory;
                check(geometries > 0 && textures > 0 && objects > 0, 'Empty scene resource counts');
                counts.push({position:[s.x,s.y,yaw], geometries, textures, objects, attached:attached.size, terrain,
                             camera:cameraPose, calls:info.render.calls});
            }
            check(s.distance - originDistance > 3500, 'Did not cover an island-length lap');
            laps.push(counts);
            if (lap === 0) continue;
            if (lap === 1) baseline = counts;
            else {
                for (const [i, count] of counts.entries()) {
                    const before = baseline[i];
                    check(count.position.every((v,n) => Math.abs(v-before.position[n]) < .001),
                          `Lap ${lap+1} stop ${i+1}: changed sample position or heading`);
                    for (const key of ['geometries','textures','objects']) {
                        if (lap <= 3 && count[key] > before[key]) {
                            const diff = identities.at(-counts.length+i);
                            const group = diff.added[0]?.slice(1).join('/') || 'none';
                            const gpu = registrations.at(i-counts.length);
                            const known = gpu.added.filter(e => e.inLap2).length;
                            failures.push(`Lap ${lap+1} stop ${i+1}: ${key} ${before[key]}→${count[key]}; attached ${before.attached}→${count.attached}; terrain ${before.terrain}→${count.terrain}; camY ${before.camera[2]}→${count.camera[2]}; UUID +${diff.added.length}/-${diff.removed.length} ${group}; GPU +${gpu.added.length}/-${gpu.removed.length}, ${known} present on lap2`);
                        }
                    }
                }
            }
        }
        const intervals = [];
        for (let i = 1; i < laps.length-1; i++) {
            const count = laps[i].length;
            const frames = registrations.slice(i*count+1, (i+1)*count+1);
            const added = frames.flatMap(frame => frame.added);
            const disposed = frames.reduce((n,frame) => n + frame.removed.length, 0);
            const groups = new Map();
            for (const e of added) {
                const group = [e.name,e.parent,e.type,(e.slot || e.first?.[3] || 'unknown').split(':')[0]].join('/');
                groups.set(group,(groups.get(group) || 0)+1);
            }
            const before = laps[i][0], after = laps[i+1][0];
            const owners = [...groups].map(([label,n]) => label+':'+n).join(' ');
            const examples = added.slice(0,2).map(e => (e.slot || e.first?.[3] || '?')+'='+e.id.slice(0,8)).join(',');
            const known = added.filter(e => e.inLap2Stop1).length;
            intervals.push(`L${i+1}→${i+2} GPU ${before.geometries}→${after.geometries} +${added.length}/-${disposed}; lap2 IDs ${known}/${added.length}; ${owners} ${examples}`);
        }
        // Compare ALL checkpoints to lap 5, not just the first stop per lap.
        const late = laps.slice(5).map((counts, i) => {
            const baseline = laps[4];
            const changed = counts.filter((one, stop) => ['geometries','textures','objects','attached','terrain']
                .some(key => one[key] !== baseline[stop][key])).length;
            const events = registrations.filter(frame => frame.lap === i+6);
            const added = events.reduce((n,frame) => n + frame.added.length, 0);
            const removed = events.reduce((n,frame) => n + frame.removed.length, 0);
            return `L${i+6} vs L5 ${changed}/${counts.length} stops changed, +${added}/-${removed}`;
        });
        return {laps, failures, identities, registrations, intervals, late};
    } finally {
        info.autoReset = autoReset;
        delete window.hiiuGeometryEvent;
    }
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
    page.evaluate(tree_contacts)
    page.evaluate(rider_rules)
    result = page.evaluate(measure)

    # The physics page disables both update() and renderWorld(). Use a clean page.
    page.close()
    traversal = browser.new_page(viewport={"width": 640, "height": 360})
    traversal_errors = []
    traversal.on("pageerror", lambda e: traversal_errors.append(str(e)))
    traversal.add_init_script("localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2})")
    url = "http://localhost/Hiiumaa.html"
    # Serve a probe-only copy in memory. Leave packed HTML and vendor files intact.
    html = (root / "Hiiumaa.html").read_bytes()
    registration = b'r[e.id]=!0,n.memory.geometries++'
    disposal = b'n.memory.geometries--'
    assert html.count(registration) == html.count(disposal) == 1, "Three geometry probe needs review"
    html = html.replace(registration, b'r[e.id]=!0,window.hiiuGeometryEvent?.("register",t,e),n.memory.geometries++')
    html = html.replace(disposal, b'window.hiiuGeometryEvent?.("dispose",null,o),n.memory.geometries--')
    traversal.route(url, lambda route: route.fulfill(body=html, content_type="text/html"))
    traversal.goto(url, timeout=120000)
    traversal.wait_for_function("!!renderer && !!myCar && !!roadGap", timeout=120000)
    samples = traversal.evaluate(traverse_island)
    for i, lap in enumerate(samples["laps"], 1):
        print(f"island traversal lap {i}:", json.dumps(lap, separators=(",", ":")), flush=True)
    for identities in samples["identities"]:
        print("island traversal UUID diff:", json.dumps(identities, separators=(",", ":")), flush=True)
    for events in samples["registrations"]:
        print("island traversal GPU registration:", json.dumps(events, separators=(",", ":")), flush=True)
    for interval in samples["intervals"]:
        print(interval, flush=True)
    if samples["failures"]:
        raise AssertionError("\n".join([samples["failures"][0], *samples["intervals"][:3], *samples["late"]]))
    assert not traversal_errors, traversal_errors
    browser.close()

# Seconds to 100 km/h, top speed in km/h and metres from 100 km/h to rest on dry asphalt.
targets = {
    "sedan": (17, 145, 48), "hatch": (14, 160, 44), "van": (15.6, 150, 47), "pickup": (11, 165, 46),
    "passat": (11.5, 190, 42), "omega": (10, 200, 42), "e36": (9.5, 215, 40), "e46": (7, 235, 38),
    "e60": (6.5, 245, 37), "e92": (5.5, 250, 36), "ponyche": (4.8, 280, 35),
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
    assert r["flick"] > 20 and 25 < r["drift"][0] < 45, (name, "slide", r["flick"], r["drift"])
    assert r["straight"] < 3 and r["after"] > 20, (name, "recovery", r["straight"], r["after"])

slow, normal, quick = result["rates"]
for other in (slow, quick):
    assert abs(other[0] - normal[0]) < 0.15 and abs(other[1] - normal[1]) < 0.05 and abs(other[2] - normal[2]) < 0.02, result["rates"]
assert 45 < result["coast"] < 56, ("engine braking", result["coast"])
assert result["road"] == "asphalt" and result["field"] == "grass"
assert {"asphalt", "gravel", "grass"} <= set(result["names"]) and result["jump"] < 0.12, (result["names"], result["jump"])
assert result["shifted"] == result["plain"], "Shift must not change a car"
assert result["tuned"] < result["rows"]["e36"]["hundred"] - 0.8
assert result["wet"] > result["rows"]["e36"]["stop"] * 1.2
live = result["live"]
assert 59 < live["speed"] < 60.1 and 800 < live["rpm"] < live["maxRpm"] and live["gear"] == 2 and live["surface"] == "asphalt", live
print("driving ok")
