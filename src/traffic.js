// Cars and gulls already live in car.js and look.js. Only add pedestrians and ferries.
let trafficTick = () => {};
const walkers = [];
// What walkers say to someone passing on foot, in the order of walkerLooks. Each has two lines and a voice of their own.
const hellos = [
  ["Taavi • Tere-tere!", "Taavi • Noh, kuidas läheb?"],
  ["Kärt • Tere! Kas puhkad saarel?", "Kärt • Tsau!"],
  ["Villu • Tervist!", "Villu • Tere! Kas tulid praamiga?"],
  ["Marko • Tšau!", "Marko • Tere! Kõik hästi?"],
  ["Piret • Tere! Ilusat jalutuskäiku!", "Piret • Oi, tere!"],
];
const waveArm = new T.Quaternion();
// Shouted by the same walkers, back on their feet after a vehicle knocked them over.
const scolds = ["Taavi • Hei! Vaata ometi ette!", "Kärt • Kas sul silmi peas ei ole?", "Villu • Noh, küll on alles kiire!", "Marko • Pidurit tunned või?", "Piret • Mu uued püksid said tolmuseks!"];

// ---- Pedestrians and the player's vehicle: a nudge makes them stagger, a harder hit rolls them aside. ----
// Like the hero, they always get up unhurt. Then they walk back to where they were going.
function hitWalker(w) {
  if (!(s.car || s.scooter) || craft || Math.abs(velocity) < 1.5 || ride.air > 0.9) return;
  const { x, z } = w.obj.position, dx = x - s.x, dz = z - s.y, [wide, long] = heroTrafficRoom(s.scooter ? { userData: { kit: { bike: true } } } : myCar);
  const way = Math.sign(velocity), fx = sin(yaw) * way, fz = -cos(yaw) * way, ahead = dx * fx + dz * fz, side = dz * fx - dx * fz;
  if (Math.abs(ahead) > long + 0.3 || Math.abs(side) > wide + 0.3) return;
  const out = side < 0 ? -1 : 1;
  // Never under the wheels: whoever is already down is pushed out sideways.
  if (w.fall && w.fall.phase !== "back") return slideWalker(w, -fz * out * (wide + 0.31 - Math.abs(side)), fx * out * (wide + 0.31 - Math.abs(side)));
  const speed = Math.abs(velocity), hard = speed >= 4, turn = -w.obj.rotation.y;
  const u = fx * 0.55 - fz * out * 0.84, v = fz * 0.55 + fx * out * 0.84;
  w.fall = { phase: hard ? "tumble" : "stumble", t: 0, dx: u, dz: v, turn, front: u * sin(turn) - v * cos(turn) > 0, speed: Math.min(9, 1.5 + speed * 0.6), speedAtHit: speed };
  w.dodge = null;
  w.wave = 0;
  feel(w, "shock", 2);
  if (hard) {
    velocity *= 0.8;
    gadgetSound("potato");
    crime(1);
  }
}
function slideWalker(w, u, v) {
  const at = w.obj.position, [x, z] = passTrunks(at.x + u, at.z + v, 0.3, 0);
  if (!dryGround(x, z) || blocked(x, z)) return false;
  at.set(x, ground(x, z), z);
  return true;
}
function walkerFalls(w, homeX, homeZ, dt) {
  hitWalker(w);
  const f = w.fall, at = w.obj.position;
  if (!f) return false;
  f.t += dt;
  if (f.phase === "back") {
    const dx = homeX - at.x, dz = homeZ - at.z, gap = Math.hypot(dx, dz), pace = Math.min(gap, moves.walk.speed * dt);
    if (clock < f.angry) {
      turnPerson(w.obj, Math.atan2(at.x - s.x, at.z - s.y), dt);
      playMove(w, "wait", dt);
      feel(w, "angry");
      if (!f.said && !bubble && dist(at.x, at.z) < 14) f.said = scolds[walkers.indexOf(w) % scolds.length], speak(f.said, true, w);
      if (f.said && !bubble) bubble = { d: dist(at.x, at.z), at: new T.Vector3(at.x, at.y + 2.05 * w.scale, at.z), text: f.said, who: w };
      return true;
    }
    // shortcut: straight back past walls; whoever gets stuck for 12 s stands in place again, use the path finder if it shows.
    if (gap < 0.15 || f.t > 12) { w.fall = w.move = w.pose = null; return false; }
    turnPerson(w.obj, Math.atan2(-dx, -dz), dt);
    slideWalker(w, dx / gap * pace, dz / gap * pace);
    playMove(w, "walk", dt);
    return true;
  }
  if (f.phase === "rise") {
    playMove(w, f.front ? "getUpFront" : "getUpBack", dt);
    if (moveDone(w)) w.fall = { phase: "back", t: 0, angry: clock + 2.6 };
    return true;
  }
  const steps = Math.ceil(f.speed * dt / 0.1);
  for (let i = 0; i < steps; i++) if (!slideWalker(w, f.dx * f.speed * dt / steps, f.dz * f.speed * dt / steps)) { f.speed = 0; break; }
  f.speed *= Math.exp(-dt * (f.phase === "stumble" ? 9 : 5));
  if (f.phase === "stumble") {
    playMove(w, "drunkWalk", dt, f.front ? 1.4 : -1.4);
    if (f.t > 0.7) w.fall = { phase: "back", t: 0, angry: clock + 1.6 };
    return true;
  }
  f.pitch = tumblePitch(f);
  poseTumble(w.frame, w.limbs, f, at.x, at.z);
  if (f.t >= 0.8 && f.speed < 0.75) {
    f.phase = "rise";
    // Start getting up from the hips that lie there, not from the feet.
    const first = movePose(f.front ? "getUpFront" : "getUpBack", 0);
    slideWalker(w, first[0] * cos(f.turn) - first[2] * sin(f.turn), first[0] * sin(f.turn) + first[2] * cos(f.turn));
    w.move = w.pose = null;
  }
  return true;
}
function setupTraffic() {
  if (!renderer) return;
  const ferries = [];
  const walkerLooks = [
    { coat: 0xdea638, legs: 0x35507a, hair: 0x6b3a22, top: "tee" },
    { coat: 0x7d3445, legs: 0x2a2d35, hair: 0x2a1c14, top: "tank", long: true, slim: true, glasses: true },
    { coat: 0x26604e, legs: 0xa89878, hair: 0x9a7a4a, top: "print", beard: 0x7a5a34 },
    { coat: 0xe6e2d8, legs: 0x4f76a8, hair: 0x1f1713, top: "tank", tone: 0x8a5a3c, shorts: true },
    { coat: 0x33302e, legs: 0x3b4a63, hair: 0xc49a5a, top: "jacket", long: true, slim: true },
  ];

  function walker(x, z, dx, dz) {
    // Share geometry with the walking player but keep each skeleton independent.
    // Avoid cloning hero.userData, which contains live references to the joints.
    const obj = new T.Group(),
      copies = new Map();
    function copy(part) {
      const clone = part.clone(false);
      copies.set(part, clone);
      for (const child of part.children) clone.add(copy(child));
      return clone;
    }
    const frame = new T.Group();
    obj.add(frame);
    for (const part of hero.children) frame.add(copy(part));
    const limbs = hero.userData.limbs.map(({ f, leg, arm, shin, fore }) => ({
      f,
      leg: copies.get(leg),
      arm: copies.get(arm),
      shin: copies.get(shin),
      fore: copies.get(fore),
    }));
    const i = walkers.length;
    obj.name = "Jalutaja";
    obj.scale.setScalar(0.91 + 0.04 * (i % 4));
    obj.traverse((m) => {
      if (m.userData.part) m.geometry = bodyGeo(m.userData.part, walkerLooks[i % walkerLooks.length]);
    });
    obj.position.set(x, ground(x, z), z);
    scene.add(obj);
    // Their own eyes, instead of a copy of the player's sunglasses and hat.
    const hello = hellos[i % hellos.length], look = walkerLooks[i % walkerLooks.length], extras = copies.get(heroHead.children.find((part) => !part.isMesh));
    extras.clear();
    headExtras(extras, look, false);
    compact(extras);
    walkers.push({ hello, said: 0, ready: 0, helloEnd: 0, wave: 0, g: obj, blink: i * 1.3, ...addLids(extras, look), obj, frame, limbs, head: copies.get(heroHead), away: true, scale: obj.scale.x, x, z, dx, dz, phase: i * 1.3 });
  }

  // Keep the entire walk beside the asphalt and clear of local characters,
  // buildings, parked cars, horses and the waterline.
  for (const [index, [a, b]] of places.entries()) {
    let count = 0;
    for (const [x, z, u, v, L] of segments) {
      const dx = u / L,
        dz = v / L;
      for (let k = 8; k < L - 7 && count < 2; k += 5) {
        const cx = x + k * dx,
          cz = z + k * dz;
        if (Math.hypot(a - cx, b - cz) > 15) continue;
        for (const side of [1, -1]) {
          const px = cx - dz * side * 5.25,
            pz = cz + dx * side * 5.25;
          if (
            count >= 2 ||
            walkers.some((w) => Math.hypot(px - w.x, pz - w.z) < 10)
          )
            continue;
          const clear = [-4, -3, -2, -1, 0, 1, 2, 3, 4].every((t) => {
            const X = px + t * dx,
              Z = pz + t * dz;
            return (
              Math.hypot(X - a, Z - b) < 17 &&
              inside(X, Z) &&
              ground(X, Z) >= -0.05 &&
              offRoad(X, Z) > 4 &&
              !obstacles.some(
                ([ox, oz, w, d]) =>
                  Math.abs(X - ox) < w + 0.75 && Math.abs(Z - oz) < d + 0.75,
              ) &&
              !people.some(
                (p) => Math.hypot(p.x - X, p.z - Z) < (p.look.bottle ? 3 : 1.6),
              ) &&
              !(index === 3 && X < a + 1 && Z < b + 3)
            );
          });
          if (clear) {
            walker(px, pz, dx, dz);
            count++;
          }
        }
      }
    }
  }
  // Test the whole sidestep before committing to it. Stay on the verge,
  // even when a wall leaves more room on the side facing the road.
  function freeStep(walker, x, z) {
    return inside(x,z) && ground(x,z) >= -.05 && offRoad(x,z) > 3.85 &&
      !obstacles.some(([a,b,w,d]) => Math.abs(x-a)<w+.38 && Math.abs(z-b)<d+.38) &&
      !people.some(p => Math.hypot(x-p.x,z-p.z)<1) &&
      !walkers.some(w => w.obj.visible && Math.hypot(x-w.obj.position.x,z-w.obj.position.z)<.75 &&
        w !== walker);
  }
  function avoid(w, x, z, dt) {
    const driving = s.car || s.scooter, speed = Math.abs(velocity);
    const fx = sin(yaw)*Math.sign(velocity), fz = -cos(yaw)*Math.sign(velocity);
    const ahead = (x-s.x)*fx+(z-s.y)*fz, side = (z-s.y)*fx-(x-s.x)*fz;
    // From 50 km/h people run, earlier and farther than they step aside for a slow car.
    const fast = speed > 14, clearance = (s.car ? 2.45 : 1.75) + (fast ? 1.5 : 0);
    const coming = driving && speed > .6 && ahead > 0 &&
      ahead < speed*(fast?1.8:1.35)+(s.car?2.7:1.5) && Math.abs(side)<clearance;
    if (coming && !w.dodge) {
      // Prefer the nearest safe edge. For a head-on encounter try both sides.
      let best = Math.abs(side);
      for (const sign of [1,-1]) {
        for (let n=1;n<=(fast?20:12);n++) {
          const d = n*.2, a = -fz*sign, b = fx*sign;
          if (!freeStep(w,x+a*d,z+b*d)) break;
          const gap = Math.abs(side+sign*d);
          if (gap>best && (side*sign>=0 || Math.abs(side)<.35)) {
            w.dodge = { a,b,d,at:0,run:fast };
            best = gap;
          }
          if (gap>=clearance) break;
        }
      }
    }
    const step = w.dodge;
    if (!step) return null;
    const close = driving && (dist(x,z)<4 || dist(x+step.a*step.at,z+step.b*step.at)<3);
    step.hold = coming || close ? .55 : Math.max(0,step.hold-dt);
    const target = step.hold ? step.d : 0;
    const delta = Math.min((step.run?4.6:3.35)*dt, Math.max(-1.55*dt,target-step.at));
    const next = step.at+delta, a = x+step.a*next, b = z+step.b*next;
    const returning = delta<0 && !driving && dist(a,b)<.85;
    const moved = !returning && freeStep(w,a,b) ? delta : 0;
    step.at += moved;
    if (!step.hold && step.at<=0) w.dodge=null;
    return { x:x+step.a*step.at, z:z+step.b*step.at, speed:dt ? Math.abs(moved)/dt : 0,
      facing:moved ? Math.atan2(-step.a*moved,-step.b*moved) : Math.atan2(a-s.x,b-s.y) };
  }

  // Double-ended ferries shuttle beyond Heltermaa and Sõru.
  function ferry(x, z, dx, dz) {
    const obj = new T.Group();
    obj.name = "Parvlaev";
    scene.add(obj);
    obj.rotation.y = Math.atan2(dx, dz);
    model(obj, cube, navy, 0, 0.42, 0, 6, 1.05, 22);
    model(obj, cube, 0xfff8eb, 0, 1.7, 0, 6.1, 1.8, 20);
    model(obj, cube, 0x239db7, 0, 1.12, 0, 6.2, 0.42, 20.2);
    model(obj, cube, 0xfff8eb, 0, 3.2, 0, 5.6, 1.4, 12);
    model(obj, cube, navy, 0, 3.35, 0, 5.7, 0.63, 12.1);
    model(obj, cube, 0xffe6c1, 0, 4.15, 0, 4, 0.52, 6);
    model(obj, trunk, navy, 0, 5.4, 0, 0.1, 2.4, 0.1);
    for (let f of [-1, 1]) {
      model(obj, trunk, 0xd94731, 1.86 * f, 4.5, 2, 0.61, 2, 0.61);
      model(obj, trunk, navy, 1.86 * f, 5.55, 2, 0.62, 0.27, 0.62);
      model(obj, cube, 0x8cdfeb, f * 3.4, 0.01, 0, 0.95, 0.05, 19);
      model(obj, cube, 0xfaf3d9, 0, 2.6, f * 9.3, 6, 0.35, 1.5);
    }
    for (let side of [-1, 1]) {
      for (let i = -4; i <= 4; i++) {
        model(
          obj,
          cube,
          0x183842,
          side * 3.06,
          1.93,
          i * 1.86,
          0.06,
          0.52,
          1.38,
        );
        model(
          obj,
          cube,
          0xfff8eb,
          side * 2.88,
          3.35,
          i * 1.22,
          0.08,
          0.72,
          0.12,
        );
      }
    }
    compact(obj);
    ferries.push({ obj, x, z, dx, dz, phase: 0 });
  }
  // In open water: the bay south of Heltermaa and off the shore of Sõru.
  ferry(places[7][0] + 30, places[7][1] + 170, 2, 30);
  ferry(places[6][0] + 35, places[6][1] + 140, 41, -2);

  let time = 0;
  trafficTick = function (dt) {
    time += dt;
    for (const w of walkers) {
      const { obj, x, z, dx, dz } = w;
      obj.visible = dist(x, z) < (lite ? 30 : 55);
      if (!obj.visible) { w.dodge = w.fall = null; continue; }
      const offset = 3.8 * sin(w.phase),
        direction = cos(w.phase);
      const homeX = x + dx * offset, homeZ = z + dz * offset;
      if (walkerFalls(w, homeX, homeZ, dt)) { liveFace(w, dist(obj.position.x, obj.position.z), dt); continue; }
      const dodge = avoid(w,homeX,homeZ,dt);
      const px = dodge?.x ?? homeX, pz = dodge?.z ?? homeZ;
      // They also stop and turn to the person they greet.
      const close = dist(px, pz) < (s.car ? 3.7 : s.foot && clock < w.helloEnd ? 7 : 1.3);
      if (!close && !dodge) w.phase += dt * 0.42;
      // Recorded steps follow the distance walked. Slowing down blends into standing.
      const pace = dodge ? dodge.speed : close ? 0 : 3.8 * 0.42 * Math.abs(direction);
      w.gone = (w.gone || 0) + (pace * dt) / w.scale;
      w.stand = (w.stand ?? 1) + ((pace > 0.35 ? 0 : 1) - (w.stand ?? 1)) * Math.min(1, dt * 5);
      w.hurry = (w.hurry || 0) + ((dodge && w.dodge?.run && pace > 2 ? 1 : 0) - (w.hurry || 0)) * Math.min(1, dt * 9);
      let step = movePose("walk", w.gone / moves.walk.speed);
      if (w.hurry > 0.01) step = blendPose(step, movePose("run", w.gone / moves.run.speed), w.hurry);
      const rest = movePose("wait", time + w.phase);
      setPose(w, blendPose(step, rest, w.stand));
      // One greeting per meeting: a wave, and a line unless somebody else is talking.
      const near = dist(px, pz), meets = s.foot && !s.car && !s.ride && !craft && !race && !intro && !stars;
      if (meets && !bubble && near < 4 && clock >= w.ready) {
        w.line = w.hello[w.said++ % 2];
        w.helloEnd = clock + 2.6;
        w.ready = clock + 45;
      }
      const greets = meets && near < 7 && clock < w.helloEnd;
      w.wave += ((greets ? 1 : 0) - w.wave) * Math.min(1, dt * 7);
      if (w.wave > 0.01) {
        const { arm, fore } = w.limbs[1];
        arm.quaternion.slerp(waveArm.setFromEuler(new T.Euler(0.35, 0, 2.2)), w.wave);
        fore.quaternion.slerp(waveArm.setFromEuler(new T.Euler(0, 0, 0.35 + 0.4 * sin(clock * 9))), w.wave);
      }
      if (greets && !bubble) {
        bubble = { d: near, at: new T.Vector3(px, ground(px, pz) + 2.05 * w.scale, pz), text: w.line, who: w };
        speak(w.line, true, w);
      }
      obj.position.set(
        px,
        ground(px, pz),
        pz,
      );
      const target = dodge ? dodge.facing : close
        ? Math.atan2(px - s.x, pz - s.y)
        : Math.atan2(-dx * direction, -dz * direction);
      const delta = target - obj.rotation.y;
      obj.rotation.y +=
        Math.atan2(sin(delta), cos(delta)) * Math.min(1, dt * 9);
      // A smile for someone passing on foot, a fright from a car.
      if (s.car ? close || w.dodge?.run : dist(px, pz) < 4) feel(w, s.car ? "shock" : "glad");
      liveFace(w, dist(px, pz), dt);
    }
    for (const ship of ferries) {
      const { obj, x, z, dx, dz, phase } = ship;
      const next = phase + dt * 0.084, wave = sin(next), t = obj.rotation.y;
      // Use the same clearance as ferryAt. A double-ended ferry can reverse
      // early without pushing a stopped boat or waiting for it to leave.
      const occupied = crafts.some((boat) => boat.kind === "boat" &&
        insideFerry(boat.x - (x + dx * wave), boat.z - (z + dz * wave), t));
      ship.phase = occupied ? pi - phase : next;
      const travel = occupied ? sin(phase) : wave;
      obj.position.set(
        x + dx * travel,
        SEA + 0.05 + sin(time * 1.4) * 0.06,
        z + dz * travel,
      );
      obj.rotation.z = 0.014 * sin(time * 1.1);
      obj.visible = dist(obj.position.x, obj.position.z) < (lite ? 135 : 240);
    }
  };
  trafficTick(0);
}
