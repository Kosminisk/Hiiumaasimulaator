// Other drivers: lanes on every road, bends, overtaking, junctions and what they do after a crash.
// A slot in `traffic` holds { car, road, at, way, total, speed, side }. The first three stay on the main road,
// the others move with the player and join a road out of sight. `arc` is the bend a car is driving at a junction
// or while turning around, `run` how far along it, `plan` the arc it is heading for.
const lane = 1.6, roamers = [
  [0x6d1f2b, "482 KLT", "omega"], [0x9aa3a8, "615 MRT", "passat"], [0x1f5f73, "903 TLK", "hatch"], [0x3f5b34, "274 BNS", "pickup"], [0xcfc8b4, "538 RVL", "sedan"],
];
const crashLines = ["Juht • Hei! Vaata, kuhu sõidad!", "Juht • Mu pamper! Alles sai värvitud!", "Juht • Kas sa juhiloa ostsid laadalt?", "Juht • Saarel on ruumi küll, miks just mina?"];
let roadLengths, driveLines, crashLine = 0, honkAt = 0;
// The line that drivers follow: even steps with a heading for each, so that a lane beside it never jumps at a corner.
function driveLine(road, length) {
  const n = Math.round(length / 2), step = length / n, turnOf = (p, i) => angleGap(Math.atan2(p[i + 1][0] - p[i][0], p[i][1] - p[i + 1][1]), Math.atan2(p[i][0] - p[i - 1][0], p[i - 1][1] - p[i][1]));
  let nodes = Array.from({ length: n + 1 }, (_, i) => along(road, Math.min(length - 1e-6, i * step)).slice(0, 2));
  // Where the stretched island folds a road over itself, cross from the first pass to the last instead of driving back and forth.
  const folds = nodes.flatMap((_, i) => (i && i < n && Math.abs(turnOf(nodes, i)) > 2 ? [i] : [])), [a, b] = [folds[0], folds.at(-1)];
  if (b - a > 2) {
    const span = b - a, cross = nodes.slice(a - span, a).map(([x, z], i) => {
      const [u, v] = nodes[b + i], k = i / span;
      return [x + (u - x) * k, z + (v - z) * k];
    });
    nodes = [...nodes.slice(0, a - span), ...cross, ...nodes.slice(b + span)];
  }
  // Widen corners that are too tight for a car.
  for (let round = 0; round < 60; round++)
    for (let i = 1; i < nodes.length - 1; i++) {
      if (Math.abs(turnOf(nodes, i)) < step / 9) continue;
      const [p, q, r] = [nodes[i - 1], nodes[i], nodes[i + 1]];
      nodes[i] = [(p[0] + 2 * q[0] + r[0]) / 4, (p[1] + 2 * q[1] + r[1]) / 4];
    }
  return bendLine(nodes, step);
}
function bendLine(nodes, step, headings) {
  let last = 0;
  const h = headings || nodes.map((_, i) => {
    const p = nodes[Math.max(0, i - 1)], q = nodes[Math.min(nodes.length - 1, i + 1)], heading = Math.atan2(q[0] - p[0], p[1] - q[1]);
    return (last = i ? last + angleGap(heading, last) : heading);
  });
  return { x: Float32Array.from(nodes, (p) => p[0]), z: Float32Array.from(nodes, (p) => p[1]), h: Float32Array.from(h), step, length: step * (nodes.length - 1) };
}
function poseOn(line, at, out) {
  const f = Math.max(0, Math.min(line.x.length - 1.001, at / line.step)), i = Math.floor(f), k = f - i;
  out.x = line.x[i] + (line.x[i + 1] - line.x[i]) * k;
  out.z = line.z[i] + (line.z[i + 1] - line.z[i]) * k;
  out.h = line.h[i] + (line.h[i + 1] - line.h[i]) * k;
  return out;
}
function lanePose(road, at, way) {
  const p = poseOn(driveLines[road], at, {});
  if (way < 0) p.h += pi;
  p.x += cos(p.h) * lane;
  p.z += sin(p.h) * lane;
  return p;
}
function carFits(line, verge) {
  // The whole car stays clear of walls and water, and its middle on the road.
  return line.x.every((x, i) => {
    const z = line.z[i], c = cos(line.h[i]), d = sin(line.h[i]);
    return offRoad(x, z) < verge && [[-1, -2.3], [1, -2.3], [-1, 2.3], [1, 2.3]].every(([u, v]) => !blocked(x + c * u + d * v, z + d * u - c * v) && dryGround(x + c * u + d * v, z + d * u - c * v));
  });
}
function junctionArc(from, to) {
  // From the right-hand lane of one road to that of another.
  const at = (arm, way, d) => arm.at + way * d, turn = angleGap(lanePose(to.road, at(to, to.way, 8), to.way).h, lanePose(from.road, at(from, from.way, -8), from.way).h);
  if (Math.abs(turn) > 2.2) return null;
  for (const wide of [1, 1.3, 1.7]) {
    // Where roads meet at a sharp angle, wait further back, clear of the other lane.
    const cut = Math.max(6, Math.min(14, 4 / sin(Math.abs(turn))), Math.min(18, Math.tan(Math.abs(turn) / 2) * (6.5 + Math.sign(turn) * lane))) * wide;
    const start = at(from, from.way, -cut), end = at(to, to.way, cut), a = lanePose(from.road, start, from.way), b = lanePose(to.road, end, to.way);
    const bend = angleGap(b.h, a.h), gap = Math.hypot(b.x - a.x, b.z - a.z), hand = Math.abs(bend) < 0.05 ? gap / 3 : (gap * 2 * Math.tan(Math.abs(bend) / 4)) / (3 * sin(Math.abs(bend) / 2));
    const p = [[a.x, a.z], [a.x + sin(a.h) * hand, a.z - cos(a.h) * hand], [b.x - sin(b.h) * hand, b.z + cos(b.h) * hand], [b.x, b.z]];
    const curve = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40, u = 1 - t;
      return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]);
    });
    const length = curve.reduce((n, q, i) => (i ? n + Math.hypot(q[0] - curve[i - 1][0], q[1] - curve[i - 1][1]) : 0), 0), n = Math.ceil(length / 0.5);
    const line = bendLine(Array.from({ length: n + 1 }, (_, i) => along(curve, Math.min(length - 1e-6, (i * length) / n)).slice(0, 2)), length / n);
    // The ends take the exact headings of the lanes.
    line.h[0] = line.h[1] + angleGap(a.h, line.h[1]);
    line.h[n] = line.h[n - 1] + angleGap(b.h, line.h[n - 1]);
    const tight = line.h.reduce((most, h, i) => Math.max(most, i ? Math.abs(h - line.h[i - 1]) / line.step : 0), 0);
    if (tight > 1 / 4.2 || !carFits(line, 3.8)) continue;
    return Object.assign(line, { start, road: to.road, end, way: to.way, pace: Math.min(7, Math.sqrt(2.6 / Math.max(tight, 0.01))) });
  }
  return null;
}
function turnAround(road, way) {
  // Three-point turn before a dead end: left across the road, back, and left again into the other lane.
  const R = 4.6, first = Math.acos((1 - lane / R) / 2), back = [R * first, R * (pi - first)], length = back[1] + R * first, n = 80, step = length / n;
  let line;
  for (let gap = 12; gap < 70; gap += 4) {
    const start = way > 0 ? roadLengths[road] - gap : gap, p = lanePose(road, start, way), nodes = [], h = [];
    for (let i = 0; i <= n; i++) {
      nodes.push([p.x, p.z]);
      h.push(p.h);
      for (let j = 0; j < 20; j++) {
        const d = step / 20, gear = (i * step + (j + 0.5) * d > back[0]) !== (i * step + (j + 0.5) * d > back[1]) ? -1 : 1;
        p.h -= d / R / 2;
        p.x += gear * sin(p.h) * d;
        p.z -= gear * cos(p.h) * d;
        p.h -= d / R / 2;
      }
    }
    line = Object.assign(bendLine(nodes, step, h), { back, start, road, end: start, way: -way, pace: 2.6 });
    if (carFits(line, 9)) break;
  }
  return line;
}
function measureRoads() {
  roadLengths = smoothRoads.map((road) => road.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - road[i - 1][0], p[1] - road[i - 1][1]) : 0), 0));
  driveLines = smoothRoads.map((road, i) => driveLine(road, roadLengths[i]));
  roadLengths = driveLines.map((line) => line.length);
  // Junctions: where the end of a road touches other roads.
  const junctions = [];
  driveLines.forEach((line, i) => [0, line.x.length - 1].forEach((k) => {
    const x = line.x[k], z = line.z[k], arms = [];
    driveLines.forEach((other, j) => {
      let best = j === i ? k : -1, near = 6;
      if (j !== i) other.x.forEach((u, m) => {
        const gap = Math.hypot(u - x, other.z[m] - z);
        if (gap < near) [near, best] = [gap, m];
      });
      if (best >= 0) arms.push({ road: j, at: best * other.step });
    });
    if (arms.length < 2) return;
    const known = junctions.find((one) => one.some((a) => arms.some((b) => a.road === b.road && Math.abs(a.at - b.at) < 8)));
    if (!known) junctions.push(arms);
    else known.push(...arms.filter((b) => !known.some((a) => a.road === b.road && Math.abs(a.at - b.at) < 8)));
  }));
  const long = (arm, way) => (way > 0 ? roadLengths[arm.road] - arm.at : arm.at) > 32;
  driveLines.forEach((line, road) => {
    line.around = { 1: turnAround(road, 1), "-1": turnAround(road, -1) };
    line.stops = junctions.flatMap((arms) => arms.filter((arm) => arm.road === road).map((arm) => {
      const ways = (way) => (long(arm, -way) ? arms.flatMap((to) => (to === arm ? [] : [1, -1].filter((w) => long(to, w)).map((w) => junctionArc({ ...arm, way }, { ...to, way: w })))).filter(Boolean) : []);
      return { at: arm.at, 1: ways(1), "-1": ways(-1), on: { 1: long(arm, 1), "-1": long(arm, -1) } };
    }));
  });
}
function planAhead(t) {
  // Choose the way at the next junction, or a place to turn around before a dead end.
  const line = driveLines[t.road];
  let end = true;
  for (const stop of line.stops) {
    const d = (stop.at - t.at) * t.way;
    if (d < 0 || (!stop.on[t.way] && !stop[t.way].length)) continue;
    if (!stop.on[t.way]) end = !t.roams;
    if (d > 50 || t.seen === stop || !t.roams || (t.pass && stop.on[t.way])) continue;
    t.seen = stop;
    const ways = stop[t.way];
    if (!ways.length || (stop.on[t.way] && Math.random() < 0.55)) continue;
    const arc = ways[Math.floor(Math.random() * ways.length)];
    if ((arc.start - t.at) * t.way > 1) t.plan = arc;
    else if (!stop.on[t.way]) end = true;
  }
  if (t.plan || !end) return;
  const turn = line.around[t.way], d = (turn.start - t.at) * t.way;
  if (d < 0) {
    // Placed beyond the last turning place: it is on its way back.
    t.way *= -1;
    t.turn = null;
  } else if (d < 50) t.plan = turn;
}
function crossing(t, arc, px, pz, h, bold) {
  // Is somebody on the arc or about to cross it? Those behind wait for this car.
  // After a long wait only those who are nearly there count.
  const m = arc.back ? 0 : arc.x.length >> 1, x = arc.x[m], z = arc.z[m], reach = arc.back ? 9 : arc.length / 2 + 2;
  const busy = (a, b, turn, speed) => {
    const ux = sin(turn), uz = -cos(turn), d = Math.hypot(a - x, b - z);
    if ((a - px) * sin(h) - (b - pz) * cos(h) < 1 && Math.abs((a - px) * cos(h) + (b - pz) * sin(h)) < 3 && ux * sin(h) - uz * cos(h) > 0.5) return false;
    return (!bold && d < reach) || (speed > 1 && d < reach + speed * (bold ? 1.4 : 3) && (x - a) * ux + (z - b) * uz > 0);
  };
  // A GPS ride may be waiting behind this very car, so the player gets a few seconds, not forever.
  if (t.holds < 2 && (s.car ? busy(s.x, s.y, yaw, route.length ? routeSpeed() : Math.abs(velocity)) : dist(x, z) < reach - 2)) return true;
  for (const o of traffic) if (o !== t && o.car.visible && !o.holds && busy(o.car.position.x, o.car.position.z, o.turn || 0, o.speed)) return true;
  return false;
}
function addRoamers(byPlate, mine) {
  for (const [colour, plate, kind] of roamers) {
    if (plate === mine) continue;
    const t = { car: byPlate.get(plate) || vehicle([colour, plate, kind]), roams: true, road: 0, at: 0, way: 1, total: 0, speed: 0 };
    t.car.visible = false;
    traffic.push(t);
  }
}
// Poses worked out anew for each car, kept to spare the garbage collector.
const here = {}, further = {};
function joinRoad(t) {
  // A place on a road too far away to be seen, or closer behind the player's back, clear of other cars.
  for (let tries = 0; tries < 24; tries++) {
    const road = Math.floor(Math.random() * smoothRoads.length), at = 30 + Math.random() * (roadLengths[road] - 60);
    if (roadLengths[road] < 70) continue;
    const { x, z, h } = poseOn(driveLines[road], at, here), d = dist(x, z);
    const behind = (x - s.x) * sin(camYaw) - (z - s.y) * cos(camYaw) < -20;
    if (d > 250 || d < (behind ? 90 : 222) || traffic.some((o) => o !== t && Math.hypot(o.car.position.x - x, o.car.position.z - z) < 25)) continue;
    if (parked.some((c) => Math.hypot(c.position.x - x, c.position.z - z) < 7)) continue;
    // From far away it comes towards the player.
    const nears = (s.x - x) * sin(h) - (s.y - z) * cos(h) > 0 ? 1 : -1;
    Object.assign(t, { road, at, total: roadLengths[road], way: behind && Math.random() < 0.5 ? -nears : nears, speed: 9, side: lane, turn: null, stall: 0, hit: 0, waits: 0, pass: 0 });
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
  // Measured from the centreline, so it also holds around a bend.
  const midRoad = s.car && offRoad(s.x, s.y) < 1.3 && (route.length || Math.abs(velocity) > 4);
  const hour = islandHour(), wet = Math.max(rainAmount.value, wetness.value);
  const rush = (hour >= 7 && hour < 9) || (hour >= 16 && hour < 19);
  const caution = (1 - 0.25 * wet) * (rush ? 0.82 : 1);
  // An unoccupied car can still have a direction and speed.
  const roll = typeof runaway !== "undefined" && runaway.at === s.carAt ? runaway.v : 0;
  const pedestrians = walkers.concat(people).filter(({ g }) => g.visible).map(({ g }) => g.position);
  for (const t of traffic) {
    t.road ??= 0;
    t.side ??= lane;
    if (t.roams && (!t.total || dist(t.car.position.x, t.car.position.z) > 260)) {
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
    const line = driveLines[t.road];
    t.total = line.length;
    if (t.turn == null) {
      // Placed anew.
      t.arc = t.plan = t.seen = null;
      t.slip = t.wheel = t.holds = 0;
    }
    if (!t.arc && !t.plan) planAhead(t);
    const { arc } = t, gear = arc?.back && t.run > arc.back[0] && t.run < arc.back[1] ? -1 : 1;
    let { x, z, h } = poseOn(arc || line, arc ? t.run : t.at, here);
    if (!arc && t.way < 0) h += pi;
    const rx = cos(h), rz = sin(h);
    if (arc) {
      // An arc is the lane itself, so its middle of the road lies beside it.
      x -= rx * lane;
      z -= rz * lane;
    }
    const px = x + rx * t.side, pz = z + rz * t.side;
    // Slow down before a bend. Gravel is slower than asphalt.
    const bend = arc ? 0 : Math.abs(poseOn(line, t.at + t.way * (8 + t.speed), further).h - here.h);
    // The way the car moves: along its lane, or towards the next metres of its arc.
    let dx = gear * rz, dz = -gear * rx, mx = x, mz = z, mine = t.side, reach = Infinity;
    if (arc) {
      // Turning around, only the way to the next change of gear matters.
      const change = arc.back?.find((end) => end > t.run), stretch = change ?? arc.length, next = poseOn(arc, Math.min(stretch, t.run + 5), further), a = next.x - x - rx * lane, b = next.z - z - rz * lane, d = Math.hypot(a, b);
      if (d > 1) [dx, dz] = [a / d, b / d];
      [mx, mz, mine] = [px, pz, 0];
      reach = change ? change - t.run + 5 : 10;
    }
    const cruise = (gravelRoads.has(t.road) ? 10.5 : 15) * (1 - Math.min(0.6, bend * 0.6)) * (t.hit > clock ? 1.3 : 1) * (t.follow ? 0.8 : 1) * caution;
    let want = cruise, slow = null, free = true;
    const room = 8 + t.speed * (1.1 + wet * 0.5 + (rush ? 0.25 : 0));
    const meet = (a, b, speed, person, wide = 2.1, rolling = false) => {
      // u ahead of this car, v to the right of the middle of the road.
      const u = (a - mx) * dx + (b - mz) * dz, v = -(a - mx) * dz + (b - mz) * dx;
      if (v < 0.2 && v > -3.4 && u > -8 && u < 130) free = false; // Something is on the other lane. Passing takes about five seconds.
      const brakingRoom = room + Math.max(0, -speed);
      if (u <= 0 || u > Math.min(reach, brakingRoom + 7) || Math.abs(v - mine) > (person ? 1.7 : wide)) return;
      const most = u < brakingRoom ? Math.max(0, Math.min(speed, (u - (arc ? 5.4 : 7.6)) * 1.3)) : Math.max(speed, 5);
      if (most < want) [want, slow] = [most, person ? "person" : rolling ? "rolling" : "car"];
    };
    const ahead = velocity * (sin(yaw) * dx - cos(yaw) * dz);
    // A car across the road and a GPS ride that can't steer around it would wait for each other forever.
    const across = arc && s.car && route.length, nudge = across && t.goes > clock;
    if (!nudge) meet(s.x, s.y, Math.max(0, s.car ? ahead : 0), !s.car);
    if (!s.car) meet(s.carAt[0], s.carAt[1], roll * (sin(s.carAt[2]) * dx - cos(s.carAt[2]) * dz), false, 2.1, !!roll);
    if (robbed.on) meet(robbed.g.position.x, robbed.g.position.z, 0, true);
    const blockedByPlayer = slow;
    for (const p of pedestrians)
      if (Math.abs(p.x - px) < room + 8 && Math.abs(p.z - pz) < room + 8) meet(p.x, p.z, 0, true);
    // Cars left standing on the road.
    if (!(t.waits > 12)) for (const { position: p } of parked) if (Math.abs(p.x - px) < 32 && Math.abs(p.z - pz) < 32) meet(p.x, p.z, 0, false, 1.9);
    // Two drivers who wait for each other at a junction: after a while one of them goes.
    for (const o of traffic) {
      if (o === t || !o.car.visible) continue;
      // Never overtake somebody who is about to turn.
      if ((o.plan || o.arc) && Math.hypot(o.car.position.x - px, o.car.position.z - pz) < 30) free = false;
      // By heading, not by road: the main road runs to the harbour and back along itself.
      const follow = sin(o.turn || 0) * dx - cos(o.turn || 0) * dz > 0.5;
      if (follow || !(t.goes > clock)) meet(o.car.position.x, o.car.position.z, follow ? o.speed : 0, false, o.arc ? 3.2 : 2.1);
    }
    const { plan } = t;
    if (plan) {
      // Brake for the turn and let others clear the junction first.
      const left = (plan.start - t.at) * t.way;
      want = Math.min(want, Math.sqrt(plan.pace * plan.pace + 4 * Math.max(0, left)));
      const hold = left < 12 && crossing(t, plan, px, pz, h, t.holds > 5 + traffic.indexOf(t) * 0.6);
      if (hold) want = Math.min(want, Math.max(0, left - 1));
      t.holds = hold ? t.holds + (t.speed < 0.6 ? dt : 0) + 1e-6 : left < 12 ? t.holds : 0;
    } else if (arc) {
      want = Math.min(want, arc.pace);
      const change = arc.back?.find((end) => end > t.run);
      if (change) want = Math.min(want, 0.25 + Math.sqrt(3 * (change - t.run)));
    }
    t.waits = slow && t.speed < 0.6 ? (t.waits || 0) + dt : 0;
    if (blockedByPlayer ? across && t.waits > 1 : t.waits > 3 + traffic.indexOf(t) * 0.7) t.goes = clock + 3;
    if (blockedByPlayer && t.waits > 1.6) honk(dist(px, pz));
    // Overtake a standing or slow car on a straight stretch, never a person.
    t.behind = slow === "car" && want < cruise * 0.6 ? (t.behind || 0) + dt : 0;
    if (t.pass) {
      const beside = [[s.x, s.y], s.carAt, ...[...traffic.filter((o) => o !== t).map((o) => o.car), ...parked].map((c) => [c.position.x, c.position.z])].some(([a, b]) => {
        const u = (a - x) * dx + (b - z) * dz, v = -(a - x) * dz + (b - z) * dx;
        return u > -7 && u < 11 && v > 0.2 && v < 3.4;
      });
      if (!beside && clock > t.pass) t.pass = 0;
    } else if (!rush && wet < 0.25 && t.behind > 1.8 && free && !arc && !plan && bend < 0.25 && t.at > 45 && t.at < t.total - 45) t.pass = clock + 1.2;
    // GPS follows waypoints even with velocity zero. Leave space on the opposite
    // side and keep the choice stable unless we are still nose to nose.
    if (s.car && route.length && dist(px, pz) < 10) {
      const beside = (s.y - z) * dx - (s.x - x) * dz;
      // Near the centreline, or once pulled over, keep our side instead of cutting across the player.
      if (!t.yieldSide || t.waits > .5) t.yieldSide = Math.abs(beside) < .25 || (midRoad && !(t.waits > .5)) ? (t.side < 0 ? -3 : 3) : beside > 0 ? -3 : 3;
      t.pass = 0;
    } else t.yieldSide = null;
    // Further away, pull over to the verge in good time.
    const early = midRoad && dist(px, pz) < 75;
    if (early) t.pass = 0;
    let goal = t.yieldSide ?? (early ? 3.2 : t.pass ? -lane : lane);
    if (t.yieldSide && traffic.some((o) => {
      if (o === t || !o.car.visible) return false;
      const a = o.car.position.x - px, b = o.car.position.z - pz, side = b * dx - a * dz;
      return Math.abs(a * dx + b * dz) < 6 && side * (goal - t.side) > 0 && Math.abs(side) < 2.5;
    })) goal = t.side;
    // Sideways speed builds up and dies down, and the nose points where the car goes.
    const most = 2.4 * (t.yieldSide || early ? 1 : Math.min(1, Math.max(0.25, t.speed / 5)));
    t.slip += (Math.max(-most, Math.min(most, (goal - t.side) * 4)) - t.slip) * Math.min(1, dt * 8);
    t.side += t.slip * dt;
    // Pull out slowly even when the nose is close to the car in front.
    if (t.pass && slow === "car" && t.side < 0.2) want = Math.max(want, t.side > -0.6 ? 2.5 : cruise);
    else if (t.pass && slow === "car") want = Math.max(want, 1);
    if (t.stall > clock) want = 0;
    t.speed += (want - t.speed) * Math.min(1, dt * (want < t.speed ? 6 : 0.7));
    const straight = h + gear * Math.atan2(t.slip * Math.min(1, t.speed / 3), Math.max(3, t.speed)), before = t.turn ?? h;
    t.turn = t.turn == null ? h : t.turn + Math.max(-2.2 * dt, Math.min(2.2 * dt, angleGap(straight, t.turn) * Math.min(1, dt * 10)));
    if (!nudge && t.speed > 0 && trafficHitsHero(t.car, px, pz, gear < 0 ? t.turn + pi : t.turn, t.speed * dt, t.speed)) t.speed = 0;
    if (t.speed > 0 && !(t.through > clock) && carAhead(t, px, pz, gear, !nudge)) t.speed = t.slip = 0;
    // A knot of cars that doesn't come undone: once nobody looks, this one starts again somewhere else.
    t.still = t.speed < 0.2 && !blockedByPlayer && slow !== "person" && slow !== "rolling" && !(t.stall > clock) ? (t.still || 0) + dt : 0;
    if (t.still > 8 && !t.follow && (dist(px, pz) > 90 || (dist(px, pz) > 25 && (px - s.x) * sin(camYaw) - (pz - s.y) * cos(camYaw) < -10))) {
      Object.assign(t, { at: dist(...smoothRoads[0][0]) > dist(...smoothRoads[0].at(-1)) ? 30 : t.total - 30, turn: null, pass: 0, still: 0 });
      if (t.roams) t.total = 0;
      continue;
    }
    // In plain view nobody can be moved, so as a last resort one car of the knot pushes through.
    if (t.still > 12) t.through = clock + 3;
    const travel = t.speed * dt * gear;
    if (t.speed > 0.3) t.wheel += (Math.max(-0.6, Math.min(0.6, Math.atan((2.7 * (t.turn - before)) / travel))) - t.wheel) * Math.min(1, dt * 8);
    if (arc) {
      t.run += t.speed * dt;
      if (t.run >= arc.length) {
        Object.assign(t, { road: arc.road, way: arc.way, at: arc.end + arc.way * (t.run - arc.length), arc: null });
        if (arc.back) t.seen = null;
      }
    } else {
      t.at += t.speed * t.way * dt;
      if (plan && (t.at - plan.start) * t.way >= 0) {
        t.run = (t.at - plan.start) * t.way;
        t.arc = plan;
        t.plan = null;
        t.holds = t.pass = 0;
      }
    }
    t.car.visible = dist(px, pz) < 220;
    placeCar(t.car, px, pz, t.turn, dt);
    turnWheels(t.car, travel, t.wheel);
  }
  updateRobbed(dt);
}

// Is there another car right in front of the bumper? Whatever the drivers above decided, two cars never share a place.
function carAhead(t, x, z, gear, hero) {
  const a = sin(t.turn) * gear, b = -cos(t.turn) * gear, body = vehicleFootprint(t.car, x + a * 0.35, z + b * 0.35, t.turn);
  const near = (car) => {
    if (car === t.car || !car.visible || Math.abs(car.position.x - x) > 6 || Math.abs(car.position.z - z) > 6) return false;
    const hit = vehicleContact(body, vehicleFootprint(car));
    return !!hit && hit.nx * a + hit.nz * b < 0;
  };
  return ((hero || !s.car) && near(myCar)) || traffic.some((o) => near(o.car)) || parked.some(near) || cops.some((cop) => cop.on && near(cop.car));
}

// The driver of a stolen car: one figure for all of them, built at the first theft and kept out of `people`.
const robbed = { on: false }, robbedArm = new T.Quaternion(), robbedTurn = new T.Euler();
function robDriver(car, shouts) {
  const { x, z } = car.position, h = -car.rotation.y;
  if (!robbed.g) {
    // A look that somebody on the island already wears.
    Object.assign(robbed, person(x, z, people.find((p) => p.look.cap === 0x1c2b3a)?.look || { coat: 0x24455c }));
    people.pop();
    robbed.phone = model(robbed.arms[0].fore, cube, 0x15181b, 0.03, -0.3, 0.03, 0.02, 0.13, 0.065);
  }
  // Out on the left, or on the right beside a wall.
  const side = blocked(x - cos(h) * 1.6, z - sin(h) * 1.6) ? 1 : -1;
  Object.assign(robbed, { on: true, time: 0, calm: 0, reach: 0, move: null, pose: null, dx: cos(h) * side, dz: sin(h) * side });
  // A step behind the door, where the thief gets in.
  const a = x + robbed.dx * 1.6 - sin(h) * 1.1, b = z + robbed.dz * 1.6 + cos(h) * 1.1;
  robbed.g.position.set(a, ground(a, b) + 0.07, b);
  robbed.g.visible = true;
  robbed.g.rotation.y = Math.atan2(-robbed.dx, -robbed.dz);
  if (shouts) voiceWho = robbed;
}
function clearRobbed() {
  robbed.on = false;
  if (robbed.g) robbed.g.visible = false;
}
function updateRobbed(dt) {
  if (!robbed.on) return;
  const { g, arms } = robbed, { position } = g, d = dist(position.x, position.z);
  const seen = (position.x - s.x) * sin(camYaw) - (position.z - s.y) * cos(camYaw) > -4;
  robbed.time += dt;
  if (d > 90 || (robbed.calm > 10 && d > 25 && !seen)) return clearRobbed();
  const step = (x, z) => {
    if (blocked(position.x + x * 8 * dt, position.z + z * 8 * dt) || !dryGround(position.x + x * dt, position.z + z * dt)) return false;
    position.x += x * dt;
    position.z += z * dt;
    return true;
  };
  // Stagger back, run off the road, shake a fist, phone the police and walk away.
  const stagger = robbed.time < 0.9, runs = !stagger && !robbed.calm && robbed.time < 5 && offRoad(position.x, position.z) < 4.8, pace = moves.walk.speed;
  let face = Math.atan2(s.x - position.x, s.y - position.z);
  if (stagger) {
    step(robbed.dx * 1.1, robbed.dz * 1.1);
    playMove(robbed, "drunkWalk", dt, -1);
  } else if (runs && step(robbed.dx * pace * 2.3, robbed.dz * pace * 2.3)) {
    face = Math.atan2(robbed.dx, robbed.dz);
    playMove(robbed, "walk", dt, 2.3);
  } else {
    if (!robbed.calm) {
      // Later away along the verge, with the back to the thief.
      const way = (position.x - s.x) * -robbed.dz + (position.z - s.y) * robbed.dx < 0 ? -1 : 1;
      [robbed.ux, robbed.uz] = [-robbed.dz * way, robbed.dx * way];
    }
    robbed.calm += dt;
    const leaves = robbed.calm > 10 && step(robbed.ux * pace, robbed.uz * pace);
    if (leaves) face = Math.atan2(robbed.ux, robbed.uz);
    else if (robbed.calm > 10) [robbed.ux, robbed.uz] = [robbed.uz, -robbed.ux];
    playMove(robbed, leaves ? "walk" : "wait", dt);
  }
  if (s.car && d < 3.2 && Math.abs(velocity) > 2) {
    // Hops out of the way like everyone else.
    const side = (position.x - s.x) * cos(yaw) + (position.z - s.y) * sin(yaw) < 0 ? -7 : 7;
    step(cos(yaw) * side, sin(yaw) * side);
  }
  if (!stagger) turnPerson(g, face, dt);
  const calls = robbed.calm > 4.5, busy = robbed.calm && robbed.calm < 10;
  robbed.reach += ((busy ? 1 : 0) - robbed.reach) * Math.min(1, dt * 6);
  robbed.phone.visible = calls && busy;
  const { arm, fore } = arms[0];
  arm.quaternion.slerp(robbedArm.setFromEuler(calls ? robbedTurn.set(-0.9, 0, -0.35) : robbedTurn.set(-2.2, 0, 0)), robbed.reach);
  fore.rotation.x += ((calls ? -2.35 : -1.1 + 0.45 * sin(clock * 13)) - fore.rotation.x) * robbed.reach;
  feel(robbed, robbed.time < 1.6 ? "shock" : "angry");
  liveFace(robbed, d, dt);
  position.y = ground(position.x, position.z) + (offRoad(position.x, position.z) < 3.4 ? 0.07 : 0);
}
