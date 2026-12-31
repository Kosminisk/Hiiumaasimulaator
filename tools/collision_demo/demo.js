(mode) => {
  // Review sandbox only. Work on one existing pine, never the entire forest.
  function findLane() {
    for (const cell of treeCells.values()) for (const t of cell) {
      if (t.type !== 0 || t.h < 10) continue;
      let clear = true;
      for (let d = 0; d <= 48 && clear; d += 2) {
        const z = t.z + d;
        if (!dryGround(t.x, z) || blocked(t.x, z) || offRoad(t.x, z) < 6 ||
            Math.abs(ground(t.x, z) - t.y) > 1.5) clear = false;
        for (let i = -1; i <= 1 && clear; i++) for (let j = -1; j <= 1; j++) {
          const key = (Math.floor(t.x / 24) + i) + ":" + (Math.floor(z / 24) + j);
          if (treeCells.get(key)?.some(b => b !== t && Math.hypot(b.x - t.x, b.z - z) < 3)) clear = false;
        }
      }
      if (clear) return t;
    }
    throw Error("No clear pine lane");
  }

  // Sweep in the car's local frame. The trunk expands the box, not the crown.
  function sweep(x, z, dx, dz, target, angle, room) {
    const c = Math.cos(angle), n = Math.sin(angle), a = target.x - x, b = target.z - z;
    let enter = -Infinity, leave = Infinity, approach = 0;
    for (const [gap, step, extent] of [
      [a * c + b * n, dx * c + dz * n, room[0] + target.radius],
      [a * n - b * c, dx * n - dz * c, room[1] + target.radius],
    ]) {
      if (Math.abs(step) < 1e-9) {
        if (Math.abs(gap) >= extent) return;
        continue;
      }
      const near = (gap - Math.sign(step) * extent) / step;
      if (near > enter) { enter = near; approach = Math.abs(step); }
      leave = Math.min(leave, (gap + Math.sign(step) * extent) / step);
    }
    // A turn may start in overlap. Allow backing out instead of trapping the driver.
    if (enter >= -1e-8 && enter <= 1 && enter < leave) return { t: Math.max(0, enter), approach };
  }

  s.car = true;
  s.ride = s.foot = false;
  const pine = findLane();
  const tree = { x: pine.x, z: pine.z, radius: 0.0195 * pine.h * (0.86 + 0.3 * (pine.turn % 1)) };
  const dummy = { x: pine.x, z: pine.z + 18, radius: pedestrianRadius };
  // Only this standalone double can fall. No town, quest or school actors participate.
  const actor = person(dummy.x, dummy.z, { coat: 0xff9519, hair: 0x513425, vest: true });
  if (people.at(-1) !== actor) throw Error("Unexpected actor registry");
  people.pop();
  const target = mode === "tree" ? tree : dummy;
  actor.g.visible = target === dummy;
  const mark = new T.Mesh(new T.RingGeometry(0.75, 0.85, 32), new T.MeshBasicMaterial({ color: 0xffc900, side: T.DoubleSide }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(target.x, ground(target.x, target.z) + 0.09, target.z);
  scene.add(mark);
  const original = update;
  let contact = false, age = Infinity, tilt = 0;
  function reset() {
    resetCarMotion();
    yaw = camYaw = velocity = 0;
    route = [];
    s.x = target.x;
    s.y = target.z + 24;
    s.damage = {};
    crashAt = -9;
    age = Infinity;
    contact = false;
  }
  reset();

  function resolve(x, z, dt) {
    const room = heroTrafficRoom(myCar);
    const dx = s.x - x, dz = s.y - z;
    if (Math.hypot(target.x - x, target.z - z) > Math.hypot(...room) + target.radius + 0.3)
      contact = false;
    if (!s.car || !carSpec() || dt <= 0 || ride.air + ride.ramp > 0.4 || age < 1.65) return;
    const hit = sweep(x, z, dx, dz, target, yaw, room);
    if (!hit) return;
    const speed = hit.approach / dt;
    if (target === tree) {
      s.x = x + dx * hit.t;
      s.y = z + dz * hit.t;
      s.distance -= Math.hypot(dx, dz) * (1 - hit.t);
      velocity = ride.side = ride.spin = 0;
      route = [];
    }
    if (contact) return;
    contact = true;
    if (target === dummy && speed >= 1.5) {
      age = 0;
      tilt = speed >= 6 ? 1.49 : 0.36;
      velocity *= 0.82;
    }
    crashCar(speed);
  }

  update = dt => {
    const x = s.x, z = s.y;
    original(dt);
    resolve(x, z, dt);
    animateDouble(dt);
  };

  function animateDouble(dt) {
    if (age < Infinity) {
      // Stay down until the car clears the double.
      if (age < 0.9 || Math.hypot(dummy.x - s.x, dummy.z - s.y) > 3.8) age += dt;
      const bend = tilt * Math.max(0, Math.min(1, age / 0.22, (1.65 - age) / 0.65));
      actor.frame.rotation.z = bend;
      actor.frame.position.y = 0.2 * Math.sin(bend);
      if (age >= 1.65) age = Infinity;
    }
  }

  return () => {
    function check(ok, label) { if (!ok) throw Error(mode + ": " + label); }
    const room = heroTrafficRoom(myCar);
    const { x, z, radius } = target;
    check(!sweep(x + room[0] + radius + 0.01, z + 7, 0, -14, target, 0, room), "near miss");
    check(sweep(x, z - 7, 0, 14, target, 0, room), "reverse sweep");
    check(!sweep(x, z, 0, 8, target, 0, room), "escape");
    function run(speed, hz) {
      reset();
      s.y = z + room[1] + radius + 0.1;
      const step = speed / hz;
      for (let i = 0; i < hz * 2; i++) {
        const from = s.y;
        s.y -= step;
        s.distance += step;
        resolve(x, from, 1 / hz);
        clock += 1 / hz;
      }
    }
    run(3, 60);
    check(carDamage() === 0, "parking bump");
    if (target === dummy) check(tilt === 0.36, "stumble");
    for (const hz of [30, 60, 144]) {
      run(20, hz);
      check(carDamage() === 36, "one debit at " + hz + " Hz");
      if (target === tree) check(Math.abs(s.y - z - room[1] - radius) < 1e-6, "stop");
      else {
        check(tilt === 1.49 && s.y < z, "fall and pass");
        s.y = z;
        for (let i = 0; i < 2 * hz; i++) animateDouble(1 / hz);
        check(actor.frame.rotation.z > 1, "wait while covered");
        s.y += 8;
        for (let i = 0; i < hz; i++) animateDouble(1 / hz);
        check(actor.frame.rotation.z === 0, "stand when clear");
      }
    }
    return mode + " ok";
  };
}
