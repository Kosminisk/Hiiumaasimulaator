() => {
    const move = update;
    update = () => {};
    renderWorld = () => {};
    const dt = 1 / 60;
    // x, z and heading in world metres/radians. Check the game still classifies
    // these positions the same way after map changes.
    const spots = {
        asphalt: {point:[694.1546055221635,234.65617871492478], yaw:-0.8550527371260173},
        gravel: {point:[1312.909960683816,840.3118257296607], yaw:2.105438504703914},
        grass: {point:[300,495], yaw:0},
    };
    for (const [name, spot] of Object.entries(spots)) {
        const surface = getSurfaceAt(...spot.point);
        if (surface.name !== name) throw Error('Winter test surface changed: ' + name);
        spot.grip = surface.grip;
    }
    const cars = Object.fromEntries([...Object.keys(fleet), ...Object.keys(dealerFleet)].map(
        name => [name, vehicle([0x444444, '036 HIU', name])]
    ));
    Object.assign(cars, {z3: makeZ3(), surf: islandVehicles.car});
    const rows = [];
    const round = n => Math.round(n * 100) / 100;
    for (const [name, car] of Object.entries(cars)) {
        for (const [surface, {point, yaw: heading}] of Object.entries(spots)) {
            myCar = car;
            Object.assign(s, {x:point[0], y:point[1], car:true, foot:false, ride:false,
                scooter:false, carLook:car.userData.look, fuel:{}, damage:{}, tune:0});
            resetCarMotion();
            yaw = heading;
            velocity = 0;
            route = [];
            motor.car = null;
            crashAt = -60;
            let peak = 0, stuck = 0;
            const surfaces = new Set();
            const step = (input, frames, stop = false) => {
                keys = input;
                for (let i = 0; i < frames; i++) {
                    clock += dt;
                    move(dt);
                    if (Math.abs(velocity) > .3) {
                        peak = Math.max(peak, Math.abs(ride.side));
                        surfaces.add(getSurfaceAt(s.x, s.y).name);
                    }
                    stuck = Math.max(stuck, Math.abs(ride.stuck));
                    if (stop && velocity <= .1) return i + 1;
                }
                return frames;
            };
            step({w:true}, 132);
            const launch = Math.hypot(s.x - point[0], s.y - point[1]), speed = velocity * 3.6;
            step({w:true, d:true}, 27);
            const angle = Math.atan2(Math.sin(yaw - heading), Math.cos(yaw - heading));
            step({}, 90);
            const residual = Math.abs(ride.side), beforeBrake = velocity * 3.6;
            const braking = s.car ? step({s:true}, 300, true) * dt : null;
            rows.push({name, surface, launch:round(launch), speed:round(speed),
                angle:round(angle * 180/Math.PI), peak:round(peak), residual:round(residual),
                beforeBrake:round(beforeBrake), braking:braking === null ? null : round(braking),
                stop:round(velocity * 3.6), stuck:round(stuck), damage:carDamage(),
                fell:!s.car, end:[round(s.x),round(s.y)], surfaces:[...surfaces]});
        }
    }
    // Keep each sampled surface fixed for the harder slide, so a verge or collision
    // cannot end the slide or change grip before measuring recovery.
    const recoveries = [];
    for (const [name, car] of Object.entries(cars)) {
        if (car.userData.kit?.bike) continue;
        for (const [surface, {point, yaw: heading}] of Object.entries(spots)) {
            myCar = car;
            Object.assign(s, {x:point[0], y:point[1], car:true, foot:false,
                scooter:false, carLook:car.userData.look, fuel:{}, damage:{}, tune:0});
            resetCarMotion();
            yaw = heading;
            velocity = 45 / 3.6;
            motor.car = null;
            let peak = 0;
            const degrees = () => Math.atan2(Math.abs(ride.side), Math.abs(velocity)) * 180/Math.PI;
            const sample = (turn, gas, frames) => {
                for (let i=0; i<frames; i++) {
                    driveCar(turn,gas,dt);
                    peak = Math.max(peak,degrees());
                }
            };
            keys = {' ':true};
            sample(1,1,42);
            const atRelease = degrees();
            keys = {};
            sample(0,0,90);
            const residual = degrees(), speed = Math.abs(velocity) * 3.6;
            let brakeFrames = 0;
            while (velocity > .1 && brakeFrames < 300) {
                driveCar(0,-1,dt);
                brakeFrames++;
            }
            recoveries.push({name,surface,peak:round(peak),atRelease:round(atRelease),
                residual:round(residual),speed:round(speed),
                braking:round(brakeFrames*dt), stop:round(Math.abs(velocity)*3.6)});
        }
    }
    return {winter:snowNow[0], spots, rows, recoveries};
}
