// Other drivers: lanes on every road, bends, overtaking, junctions and what they do after a crash.
// A slot in `traffic` holds { car, road, at, way, total, speed, side }. The first three stay near the main road,
// the others move with the player and join a road out of sight.
const lane = 1.6, roamers = [
  [0x6d1f2b, "482 KLT", "omega"], [0x9aa3a8, "615 MRT", "passat"], [0x1f5f73, "903 TLK", "hatch"], [0x3f5b34, "274 BNS", "pickup"], [0xcfc8b4, "538 RVL", "sedan"],
];
const crashLines = ["Juht • Hei! Vaata, kuhu sõidad!", "Juht • Mu pamper! Alles sai värvitud!", "Juht • Kas sa juhiloa ostsid laadalt?", "Juht • Saarel on ruumi küll, miks just mina?"];
let roadLengths, roadJoins, crashLine = 0, honkAt = 0;
function measureRoads() {
  roadLengths = smoothRoads.map((road) => road.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - road[i - 1][0], p[1] - road[i - 1][1]) : 0), 0));
  // Where each end of a road touches another one.
  roadJoins = smoothRoads.map((road, i) => [road[0], road.at(-1)].map(([x, z]) => {
    const found = [];
    smoothRoads.forEach((other, j) => {
      if (j === i) return;
      let run = 0, best = null, near = 5;
      other.forEach((p, k) => {
        if (k) run += Math.hypot(p[0] - other[k - 1][0], p[1] - other[k - 1][1]);
        const gap = Math.hypot(p[0] - x, p[1] - z);
        if (gap < near) [near, best] = [gap, run];
      });
      if (best !== null) found.push({ road: j, at: best });
    });
    return found;
  }));
}
function addRoamers(byPlate, mine) {
  for (const [colour, plate, kind] of roamers) {
    if (plate === mine) continue;
    const t = { car: byPlate.get(plate) || vehicle([colour, plate, kind]), roams: true, road: 0, at: 0, way: 1, total: 0, speed: 0 };
    t.car.visible = false;
    traffic.push(t);
  }
}
function joinRoad(t) {
  // A place on a road 130 to 210 m away, or closer behind the player's back, clear of other cars.
  for (let tries = 0; tries < 8; tries++) {
    const road = Math.floor(Math.random() * smoothRoads.length), at = 14 + Math.random() * (roadLengths[road] - 28);
    if (roadLengths[road] < 60) continue;
    const [x, z] = along(smoothRoads[road], at), d = dist(x, z);
    const behind = (x - s.x) * sin(camYaw) - (z - s.y) * cos(camYaw) < -20;
    if (d > 210 || d < (behind ? 90 : 150) || traffic.some((o) => o !== t && Math.hypot(o.car.position.x - x, o.car.position.z - z) < 25)) continue;
    if (parked.some((c) => Math.hypot(c.position.x - x, c.position.z - z) < 7)) continue;
    Object.assign(t, { road, at, total: roadLengths[road], way: Math.random() < 0.5 ? -1 : 1, speed: 9, side: lane, turn: null, stall: 0, hit: 0, waits: 0, pass: 0, off: 0, offZ: 0 });
    return true;
  }
  return false;
}
function honk(d) {
  if (clock < honkAt || d > 70 || !startAudio()) return;
  honkAt = clock + 2.5;
  const gain = audioCtx.createGain(), now = audioCtx.currentTime, level = 0.05 * (1 - d / 75);
  gain.connect(audioGroups.effects);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(level, now + 0.02);
  gain.gain.setValueAtTime(level, now + 0.38);
  gain.gain.linearRampToValueAtTime(0, now + 0.45);
  for (const f of [415, 523]) {
    const tone = audioCtx.createOscillator();
    tone.type = "sawtooth";
    tone.frequency.value = f;
    tone.connect(gain);
    tone.start(now);
    tone.stop(now + 0.5);
  }
}
function driverHit(car, closing) {
  // Called by carBumps. The driver stops, complains and later drives off faster.
  const t = traffic.find((o) => o.car === car);
  if (!t || closing < 3) return;
  t.speed = 0;
  t.stall = Math.max(t.stall || 0, clock + (closing > 9 ? 9 : 4));
  if (!(t.hit > clock)) {
    say(crashLines[crashLine++ % crashLines.length]);
    honk(5);
  }
  t.hit = clock + 14;
}
function driveTraffic(dt) {
  if (!roadLengths) measureRoads();
  for (const t of traffic) {
    t.road ??= 0;
    t.side ??= lane;
    if (t.roams && (!t.total || dist(t.car.position.x, t.car.position.z) > 235)) {
      t.car.visible = false;
      if ((t.next || 0) > clock) continue;
      t.next = clock + 0.4;
      if (!joinRoad(t)) {
        // Out of everyone's way until a place is free.
        t.total = 0;
        t.car.position.y = -50;
        continue;
      }
    }
    const path = smoothRoads[t.road], [x, z, ux, uz] = along(path, t.at), dx = ux * t.way, dz = uz * t.way;
    // After a junction the car drifts from where it was onto the new lane.
    const fade = Math.exp(-dt * 1.6);
    t.off = (t.off || 0) * fade;
    t.offZ = (t.offZ || 0) * fade;
    const px = x - dz * t.side + t.off, pz = z + dx * t.side + t.offZ;
    // Slow down before a bend. Gravel is slower than asphalt.
    const [, , ax, az] = along(path, Math.max(0, Math.min(t.total, t.at + t.way * (8 + t.speed)))), bend = Math.acos(Math.max(-1, Math.min(1, ax * ux + az * uz)));
    const cruise = (gravelRoads.has(t.road) ? 10.5 : 15) * (1 - Math.min(0.55, bend * 0.6)) * (t.hit > clock ? 1.3 : 1);
    let want = cruise, slow = null, free = true;
    const room = 8 + t.speed * 1.1;
    const meet = (a, b, speed, person) => {
      // u ahead of this car, v to the right of the middle of the road.
      const u = (a - x) * dx + (b - z) * dz, v = -(a - x) * dz + (b - z) * dx;
      if (v < 0.2 && v > -3.4 && u > -8 && u < 130) free = false; // Something is on the other lane. Passing takes about five seconds.
      if (u <= 0 || u > room + 7 || Math.abs(v - t.side) > (person ? 1.7 : 2.1)) return;
      const most = u < room ? Math.max(0, Math.min(speed, (u - 7.6) * 1.3)) : Math.max(speed, 5);
      if (most < want) [want, slow] = [most, person ? "person" : "car"];
    };
    const ahead = velocity * (sin(yaw) * dx - cos(yaw) * dz);
    meet(s.x, s.y, Math.max(0, s.car ? ahead : 0), !s.car);
    if (!s.car) meet(s.carAt[0], s.carAt[1], 0);
    const blockedByPlayer = slow;
    // Two drivers who wait for each other at a junction: after a while one of them goes.
    for (const o of traffic) {
      if (o === t || !o.car.visible) continue;
      // By heading, not by road: the main road runs to the harbour and back along itself.
      const follow = sin(o.turn || 0) * dx - cos(o.turn || 0) * dz > 0.5;
      if (follow || !(t.goes > clock)) meet(o.car.position.x, o.car.position.z, follow ? o.speed : 0);
    }
    t.waits = slow && t.speed < 0.6 ? (t.waits || 0) + dt : 0;
    if (!blockedByPlayer && t.waits > 3 + traffic.indexOf(t) * 0.7) t.goes = clock + 3;
    if (blockedByPlayer && t.waits > 1.6) honk(dist(px, pz));
    // Overtake a standing or slow car on a straight stretch, never a person.
    t.behind = slow === "car" && want < cruise * 0.6 ? (t.behind || 0) + dt : 0;
    if (t.pass) {
      const beside = [[s.x, s.y], s.carAt, ...traffic.filter((o) => o !== t).map((o) => [o.car.position.x, o.car.position.z])].some(([a, b]) => {
        const u = (a - x) * dx + (b - z) * dz, v = -(a - x) * dz + (b - z) * dx;
        return u > -7 && u < 11 && v > 0.2 && v < 3.4;
      });
      if (!beside && clock > t.pass) t.pass = 0;
    } else if (t.behind > 1.8 && free && bend < 0.25 && t.at > 45 && t.at < t.total - 45) t.pass = clock + 1.2;
    // GPS follows waypoints even with velocity zero. Leave space on the opposite
    // side and keep the choice stable unless we are still nose to nose.
    if (s.car && route.length && dist(px, pz) < 10) {
      const across = (s.y - z) * dx - (s.x - x) * dz;
      // Near the centreline, or once pulled over, keep our side instead of cutting across the player.
      if (!t.yieldSide || t.waits > .5) t.yieldSide = Math.abs(across) < .25 || (Math.abs(across) < 1.3 && Math.abs(t.side) > 2 && !(t.waits > .5)) ? (t.side < 0 ? -3 : 3) : across > 0 ? -3 : 3;
      t.pass = 0;
    } else t.yieldSide = null;
    // Further away, pull over to the verge in good time.
    const pu = (s.x - x) * dx + (s.y - z) * dz, pv = -(s.x - x) * dz + (s.y - z) * dx;
    const early = s.car && pu > -50 && pu < 75 && Math.abs(pv) < 1.3 && (route.length || Math.abs(velocity) > 4);
    if (early) t.pass = 0;
    let goal = t.yieldSide ?? (early ? 3.2 : t.pass ? -lane : lane);
    if (t.yieldSide && traffic.some((o) => {
      if (o === t || !o.car.visible) return false;
      const a = o.car.position.x - px, b = o.car.position.z - pz, side = b * dx - a * dz;
      return Math.abs(a * dx + b * dz) < 6 && side * (goal - t.side) > 0 && Math.abs(side) < 2.5;
    })) goal = t.side;
    t.side += Math.max(-2.4 * dt, Math.min(2.4 * dt, goal - t.side)) * (t.yieldSide || early ? 1 : Math.min(1, 0.25 + t.speed / 6));
    // Pull out slowly even when the nose is close to the car in front.
    if (t.pass && slow === "car" && t.side < 0.2) want = Math.max(want, t.side > -0.6 ? 2.5 : cruise);
    else if (t.pass && slow === "car") want = Math.max(want, 1);
    if (t.stall > clock) want = 0;
    t.speed += (want - t.speed) * Math.min(1, dt * (want < t.speed ? 6 : 0.7));
    const straight = Math.atan2(dx, -dz) - (goal - t.side) * -0.07 * Math.min(1, t.speed / 5);
    t.turn = t.turn == null ? straight : t.turn + angleGap(straight, t.turn) * Math.min(1, dt * 5);
    if (t.speed > 0 && trafficHitsHero(t.car, px, pz, t.turn, t.speed * dt, t.speed)) t.speed = 0;
    t.at += t.speed * t.way * dt;
    const end = t.at < 12 ? 0 : t.at > t.total - 12 ? 1 : -1;
    if (end >= 0 && (t.way > 0) === !!end) {
      const next = t.roams && roadJoins[t.road][end], go = next?.length && next[Math.floor(Math.random() * next.length)];
      if (go) {
        // Turn into the road that starts here. The lane change hides the short step.
        const total = roadLengths[go.road], way = go.at < 40 ? 1 : go.at > total - 40 ? -1 : Math.random() < 0.5 ? -1 : 1;
        Object.assign(t, { road: go.road, total, way, at: Math.max(13, Math.min(total - 13, go.at + way * 6)), pass: 0 });
        const [a, b, c, d] = along(smoothRoads[t.road], t.at);
        t.off = px - (a - d * way * t.side);
        t.offZ = pz - (b + c * way * t.side);
      } else {
        t.way *= -1;
        t.at = Math.max(12, Math.min(t.total - 12, t.at));
        t.side = -t.side;
        t.pass = 0;
      }
    }
    t.car.visible = dist(px, pz) < 220;
    placeCar(t.car, px, pz, t.turn, dt);
    turnWheels(t.car, t.speed * dt, 0);
  }
}
