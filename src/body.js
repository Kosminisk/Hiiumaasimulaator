// Third-person movement uses a world-space velocity. The camera gives WASD
// its axes; the character can turn without dragging those axes along.
const gait = {
  yaw: null, view: 0, shown: 0, turn: 0, // steering and pose
  owner: null, vx: 0, vz: 0, px: 0, pz: 0, // manual movement between collision checks
  active: false, x: 0, z: 0, speed: 0, top: 0, push: 0, phase: 0, // measured movement
  sink: 0, sinkSpeed: 0, slope: 0, wasUp: false, // hips
  tired: 0, breath: 0, look: 0, flinch: 0, heard: 0, // layers added on top of any stride
  feet: [-1, 1].map((f) => ({ f, held: false, q: 1, at: [f * 0.1, 0], from: [f * 0.1, 0], y: 0 })), // at: world when held, else sideways and forward
};
const angleGap = (a, b) => Math.atan2(sin(a - b), cos(a - b));
const within = (v, limit) => Math.max(-limit, Math.min(limit, v));
const onOwnFeet = () => !!renderer && !craft && s.foot && !s.car && !s.scooter && !firstPerson;

function walkHero(turn, gas, dt) {
  const g = gait;
  // A scripted turn, seat change or teleport must not inherit walking momentum.
  const relocated = Math.hypot(g.px - s.x, g.pz - s.y) > 0.45;
  if (g.owner !== s || g.yaw !== yaw || relocated) {
    // An in-place scripted turn sets a new reference; after a view/seat switch,
    // start from the camera the player actually sees, even while it is easing.
    if (!relocated && g.owner === s && g.yaw !== null && g.yaw !== yaw) camYaw = yaw;
    g.owner = s;
    g.view = camYaw;
    g.vx = g.vz = 0;
  }
  if (velocity === 0) g.vx = g.vz = 0;
  g.px = s.x;
  g.pz = s.y;

  const input = Math.hypot(turn, gas), speed = Math.hypot(g.vx, g.vz), airborne = hop > 0;
  const crouching = isCrouching(), sprinting = !crouching && !!keys.shift && !drive?.carry;
  const pace = crouching ? 2 : drive?.carry ? 2.6 : sprinting ? 9 : 4.5;
  const heading = camYaw + (useOrbitView() ? orbitLook.azimuth : 0);
  const aheadX = sin(heading), aheadZ = -cos(heading);
  const aimX = input ? (gas * aheadX - turn * aheadZ) / input : 0;
  const aimZ = input ? (gas * aheadZ + turn * aheadX) / input : 0;
  const top = airborne ? Math.max(pace, speed) : pace;
  if (airborne && !input) {
    // Let go in mid-air without killing the momentum of the takeoff.
    const drag = Math.exp(-dt * 0.18);
    g.vx *= drag;
    g.vz *= drag;
  } else {
    const dx = aimX * top - g.vx, dz = aimZ * top - g.vz;
    const change = Math.hypot(dx, dz), along = aimX * g.vx + aimZ * g.vz;
    // Plant and turn on the ground; in the air you can nudge a jump, not reverse it.
    const rate = airborne ? 4.5 : !input ? 26 : along < speed * 0.78 ? 34 :
      speed > pace ? 26 : sprinting && speed >= 4.35 ? 10 : 24;
    const blend = change > 0 ? Math.min(1, rate * dt / change) : 0;
    g.vx += dx * blend;
    g.vz += dz * blend;
  }

  velocity = Math.hypot(g.vx, g.vz);
  let spinRate = 0;
  if (velocity > 0.16 || input) {
    const face = velocity > 0.16 ? Math.atan2(g.vx, -g.vz) : Math.atan2(aimX, -aimZ);
    const gap = angleGap(face, yaw);
    spinRate = within(gap * 16, airborne ? 5 : 14 - Math.min(5, velocity * 0.5));
    yaw += Math.abs(spinRate * dt) >= Math.abs(gap) ? gap : spinRate * dt;
  }
  g.turn += (spinRate - g.turn) * (1 - Math.exp(-dt * 10));
  g.yaw = yaw;
  return g;
}

function settleFootMotion(x, z, dt) {
  if (!dt) return;
  // Feed back only the motion that really happened. Walls and pedestrians
  // remove the blocked component but keep the motion along their edge.
  const g = gait, dx = x - s.x, dz = z - s.y;
  if (Math.abs(dx - g.vx * dt) + Math.abs(dz - g.vz * dt) > 1e-8) {
    g.vx = dx / dt;
    g.vz = dz / dt;
  }
  g.px = x;
  g.pz = z;
  velocity = Math.hypot(g.vx, g.vz);
}

// Keep the movement frame stable during a strafe, backpedal or 180° pivot.
const lookYaw = () => (onOwnFeet() && gait.yaw === yaw ? gait.view : yaw);
function heroYaw(dt) {
  if (!onOwnFeet()) return (gait.shown = camYaw);
  return (gait.shown += angleGap(yaw, gait.shown) * (1 - Math.exp(-dt * 18)));
}

let heroShade;
const footPoint = new T.Vector3(), heroInverse = new T.Matrix4();
function strideHero(dt) {
  const g = gait, floorAt = (x, z) => ground(x, z) + rampHeight(x, z);
  const facing = g.shown, fx = sin(facing), fz = -cos(facing), base = avatar.position.y;
  const world = ([side, ahead]) => [s.x + cos(facing) * side + fx * ahead, s.y + sin(facing) * side + fz * ahead];
  const own = (x, z) => { const a = x - s.x, b = z - s.y; return [a * cos(facing) + b * sin(facing), a * fx + b * fz]; };
  // The soft shadow stays on the ground during a jump.
  heroShade ??= avatar.children.find((m) => m.geometry?.type === "PlaneGeometry");
  if (heroShade) heroShade.position.y = 0.025 - hop;
  // Legs follow the distance really covered, so they stop at a wall.
  const moved = Math.hypot(s.x - g.x, s.y - g.z), jumped = !g.active || moved > Math.max(1.5, dt * 25);
  if (jumped) {
    // A seat or teleport changes position without a stride or a landing.
    g.active = true;
    g.speed = g.top = g.push = g.phase = g.slope = g.sink = g.sinkSpeed = 0;
    g.wasUp = hop > 0.03;
  }
  [g.x, g.z] = [s.x, s.y];
  if (jumped) for (const foot of g.feet) Object.assign(foot, { held: false, q: 1, swing: 1, y: 0, at: [foot.f * 0.1, 0], from: [foot.f * 0.1, 0] });
  if (dt > 0) {
    const before = g.speed, now = jumped ? 0 : moved / dt;
    g.speed += (now - before) * Math.min(1, dt * 14);
    g.push += (within((g.speed - before) / dt, 14) - g.push) * Math.min(1, dt * 8);
  }
  const v = Math.min(g.speed, 10), walking = v > 0.4, up = hop > 0.03;
  const cycle = 1.2 + 0.27 * v, duty = Math.min(0.62, 0.95 / cycle), half = (cycle * duty) / 2, apart = 0.1 - Math.min(0.045, v * 0.007);
  if (walking && !up) g.phase = (g.phase + (dt * v) / cycle) % 1;
  // Landing: the knees take the fall.
  if (g.wasUp && !up) g.sinkSpeed -= Math.min(4.2, Math.max(0, -hopSpeed) * 0.6);
  g.wasUp = up;
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.01) {
    g.sinkSpeed += (-190 * g.sink - 19 * g.sinkSpeed) * Math.min(0.01, left);
    g.sink = Math.max(-0.34, g.sink + g.sinkSpeed * Math.min(0.01, left));
  }

  const ankles = [];
  // At rest the supporting foot is under the hip, halfway through its stance.
  if (!walking && !up) g.phase = duty / 2;
  let low = 0;
  g.feet.forEach((foot, i) => {
    const p = (g.phase + i * 0.5) % 1, other = g.feet[1 - i];
    const release = () => { foot.from = own(...foot.at); foot.held = false; foot.q = 0; };
    const plant = (spot) => { foot.at = world(spot); foot.held = true; foot.q = 1; };
    let spot, lift = 0;
    if (up) {
      // One knee forward, the other leg trailing; both reach for the ground on the way down.
      if (foot.held) release();
      const tuck = Math.min(1, hop / 0.45);
      foot.q = 1;
      spot = [foot.f * 0.1, (foot.f < 0 ? 0.3 : -0.26) * tuck];
      spot = spot.map((n, k) => foot.from[k] + (n - foot.from[k]) * Math.min(1, dt * 12));
      foot.from = spot;
      lift = (foot.f < 0 ? 0.36 : 0.2) * tuck;
    } else if (walking) {
      if (p < duty) {
        if (!foot.held) plant([foot.f * apart, half * (1 - (2 * p) / duty)]);
        spot = own(...foot.at);
        if (Math.hypot(spot[0] - foot.f * apart, spot[1]) > 0.74) { release(); plant([foot.f * apart, half * (1 - (2 * p) / duty)]); spot = own(...foot.at); }
      } else {
        // Ease the other foot out of rest even if its swing is already underway.
        if (foot.held) { release(); foot.swing = 0; }
        foot.swing = Math.min(1, (foot.swing ?? 1) + dt * 8);
        const q = Math.min(foot.swing, (p - duty) / (1 - duty)), e = q * q * (3 - 2 * q);
        spot = [foot.from[0] + (foot.f * apart - foot.from[0]) * e, foot.from[1] + (half - foot.from[1]) * e];
        lift = sin(Math.min(1, q * 1.08) ** 0.75 * pi) * (0.07 + v * 0.034);
      }
    } else {
      // Standing: shift one foot at a time when it is too far from its place.
      const rest = [foot.f * 0.115, foot.f * 0.05];
      if (foot.held) {
        spot = own(...foot.at);
        if (Math.hypot(spot[0] - rest[0], spot[1] - rest[1]) > 0.17 && other.held) release();
      }
      if (!foot.held) {
        foot.q = Math.min(1, foot.q + dt / 0.24);
        const e = foot.q * foot.q * (3 - 2 * foot.q);
        spot = foot.from.map((n, k) => n + (rest[k] - n) * e);
        lift = sin(foot.q * pi) * 0.09;
        if (foot.q === 1) plant(rest);
      }
    }
    const [x, z] = world(spot), under = floorAt(x, z) - (base - 0.08 - hop);
    // A cliff or a wall edge is not a step.
    const step = within(under, 0.45);
    foot.y += (step - foot.y) * Math.min(1, dt * 16);
    if (foot.held) low = Math.min(low, foot.y);
    // The heel comes off the ground behind the body.
    ankles.push([spot[0], (up ? 0.02 : foot.y) + 0.02 + lift + Math.max(0, -spot[1] - 0.08) * 0.3, -spot[1]]);
  });
  g.slope += (low - g.slope) * Math.min(1, dt * 10);

  // Added on top of the stride: breath and tiredness after a sprint, a glance along the camera, a duck at a horn.
  const still = 1 - Math.min(1, v / 3);
  g.tired = Math.max(0, Math.min(1, g.tired + (v > 7.5 ? dt / 14 : -dt / 9)));
  g.breath += dt * (1.7 + 3.4 * g.tired);
  if (honkAt !== g.heard) {
    g.heard = honkAt;
    if (honkAt > clock) g.flinch = 1;
  }
  g.flinch = Math.max(0, g.flinch - dt * 1.8);
  const aside = angleGap(camYaw, facing), chest = sin(g.breath), duck = g.flinch * g.flinch * (3 - 2 * g.flinch) * still;
  g.look += ((Math.abs(aside) < 2 && !up ? within(aside, 1.05) : 0) - g.look) * (1 - Math.exp(-dt * 7));
  const run = Math.min(1, v / 9), bob = walking && !up ? -cos((g.phase - duty / 2) * pi * 4) * (0.01 + run * 0.03) : 0;
  // Stopping from speed: the weight drops back onto the heels and the arms go out for balance.
  // Only from a run: the top speed of the last moment decides, a stop from a walk stays upright.
  g.top = Math.max(g.speed, g.top - dt * 5);
  const brake = up ? 0 : Math.min(1, Math.max(0, -g.push - 1) / 9) * Math.max(0, Math.min(1, (g.top - 5) / 3));
  const lean = within(v * 0.013 + g.push * 0.013 - brake * 0.16, 0.3) + still * (g.tired * (0.24 + chest * 0.03)) + duck * 0.2,
    roll = within(g.turn * v * 0.011, 0.24) + still * sin(clock * 0.47) * 0.018;
  hero.position.set(0, -0.095 - run * 0.045 + bob + g.slope + g.sink + chest * (0.003 + g.tired * 0.006) - duck * 0.07 - brake * 0.11, 0);
  hero.rotation.set(-lean + g.sink * 0.9, sin(g.phase * pi * 2) * 0.09 * Math.min(1, v / 4), -roll, "YXZ");
  heroHead.rotation.set(lean * 0.75 - g.sink * 0.5, within(-g.turn * 0.07, 0.4) - g.look, roll * 0.6);
  hero.updateMatrix();
  heroInverse.copy(hero.matrix).invert();
  hero.userData.limbs.forEach(({ f, leg, shin, arm, fore }, i) => {
    footPoint.set(...ankles[i]).applyMatrix4(heroInverse);
    reachFor([f * 0.093, 0.94, 0], [leg, shin], 0.42, 0.42, -1, footPoint.toArray());
    const swing = -cos((g.phase + i * 0.5 - 0.06) * pi * 2) * Math.min(1, v / 1.5) * (0.24 + run * 0.6);
    arm.rotation.set(up ? 0.5 : swing + run * 0.05 + sin(g.breath + i) * 0.015 + still * g.tired * 0.42 + duck * 0.9 + brake * 0.35, 0, f * (0.09 + run * 0.09 + brake * 0.4 + (up ? 0.55 : 0) - g.sink * 1.2));
    fore.rotation.x = up ? 0.7 : 0.12 + Math.min(1.25, v * v * 0.018) + Math.max(0, swing) * 0.35 + duck * 1.3;
  });
}

// The fall is transient: saves still store the last dry position, never a pose.
let heroFall = null;
const heroCanFall = () => !!renderer && s.foot && !s.car && !s.scooter && !craft && !s.jail && !intro;
const heroControlsLocked = () => !!(heroFall?.owner === s && heroCanFall());
const heroFloor = (x, z) => ground(x, z) + rampHeight(x, z);
const heroTrafficRoom = (car) => car.userData.kit?.bike ? [0.46, 1.15] : [1.04, (car.userData.kit?.base || 2.7) / 2 + 0.91];

function startHeroFall(dx, dz, strength, hard) {
  if (!heroCanFall() || heroControlsLocked()) return false;
  const length = Math.hypot(dx, dz);
  if (!length) [dx, dz] = [sin(yaw), -cos(yaw)];
  else [dx, dz] = [dx / length, dz / length];
  const front = dx * sin(yaw) - dz * cos(yaw) > 0;
  heroFall = { owner: s, phase: hard ? "tumble" : "stumble", t: 0, dx, dz, speed: strength,
    front, turn: yaw, speedAtHit: strength };
  route = [];
  keys = {};
  velocity = 0;
  gait.active = false;
  if (hard) {
    hop = 0;
    hopSpeed = 0;
  }
  return true;
}

function heroFallClear(x, z) {
  if (!dryGround(x, z) || blocked(x, z)) return false;
  for (const car of [myCar, z3Route?.car, ...parked, ...traffic.map(({ car }) => car)]) {
    if (!car) continue;
    const dx = x - car.position.x, dz = z - car.position.z;
    if (Math.abs(dx) > 3.2 || Math.abs(dz) > 3.2) continue;
    const [w, l] = heroTrafficRoom(car), a = -car.rotation.y;
    if (Math.abs(dx * cos(a) + dz * sin(a)) < w + 0.21 &&
        Math.abs(dx * sin(a) - dz * cos(a)) < l + 0.21) return false;
  }
  return true;
}

function heroFallSlide(f, x, z) {
  const horizontal = f.phase === "stumble" ? 0 : 0.95 * Math.abs(sin(f.pitch || 0));
  const ux = sin(f.turn), uz = -cos(f.turn);
  // A lying body takes more room than a standing player. Allow an already
  // crowded end to move out, but don't slide it farther into an obstacle.
  for (const n of [0, -horizontal, horizontal]) {
    const a = x + ux * n, b = z + uz * n;
    if (!dryGround(a, b) || (!heroFallClear(a, b) && (!n || heroFallClear(s.x + ux * n, s.y + uz * n)))) return false;
  }
  return !rampBlocks(s.x, s.y, x, z, 0.25);
}

// Space in front of a low wall or fence takes the hero over it. It is a phase of heroFall, so the
// controls stay locked and cars stop for the hero.
function startClimb() {
  if (!heroCanFall() || heroControlsLocked() || drive?.carry || isCrouching()) return false;
  let met = 0, stone = false;
  for (let d = 0.1; d <= 2.6; d += 0.1) {
    const x = s.x + sin(yaw) * d, z = s.y - cos(yaw) * d;
    const here = obstacles.filter(([a, b, w, h]) => Math.abs(a - x) < w + 0.2 && Math.abs(b - z) < h + 0.2);
    if (here.some((box) => !box.low)) return false;
    const atStone = passTrunks(x, z, 0.25, 0, true);
    if (atStone) stone = true;
    if (here.length || atStone) met ||= d;
    if (!met && d > 0.9) return false;
    if (!met || here.length || atStone || d < met + 0.6 || !heroFallClear(x, z)) continue;
    const [a, b] = passTrunks(x, z, 0.25, 0);
    if (a !== x || b !== z || Math.abs(heroFloor(x, z) - heroFloor(s.x, s.y)) > 0.6) continue;
    heroFall = { owner: s, phase: "climb", stone, t: 0, turn: yaw, x0: s.x, z0: s.y, x1: x, z1: z };
    route = [];
    velocity = 0;
    gait.active = false;
    return true;
  }
  return false;
}

function stepHeroFall(dt) {
  if (!heroControlsLocked()) {
    heroFall = null;
    return false;
  }
  const f = heroFall;
  f.t += dt;
  if (f.phase === "rise") return true;
  if (f.phase === "climb") {
    const q = Math.min(1, f.t / 0.9), e = q * q * (3 - 2 * q);
    s.x = f.x0 + (f.x1 - f.x0) * e;
    s.y = f.z0 + (f.z1 - f.z0) * e;
    if (q === 1) {
      heroFall = null;
      gait.active = false;
    }
    return true;
  }
  if (f.phase === "stumble" && f.t >= 0.36) {
    heroFall = null;
    return true;
  }
  if (f.phase === "tumble") {
    f.pitch = tumblePitch(f);
  }
  // At low frame rates an impact can move the hero farther than a
  // signpost is wide. Sweep the slide in steps shorter than that obstacle.
  const travel = f.speed * dt, steps = Math.ceil(travel / 0.1);
  for (let i = 0; i < steps; i++) {
    const d = travel / steps, x = s.x + d * f.dx, z = s.y + d * f.dz;
    if (heroFallSlide(f, x, z)) [s.x, s.y] = [x, z];
    else if (x !== s.x && heroFallSlide(f, x, s.y)) { s.x = x; f.dz = 0; }
    else if (z !== s.y && heroFallSlide(f, s.x, z)) { s.y = z; f.dx = 0; }
    else { f.speed = 0; break; }
  }
  f.speed *= Math.exp(-dt * (f.phase === "stumble" ? 9 : 5));
  if (f.phase === "tumble" && f.t >= 0.62 && f.speed < 0.75) {
    // Match the first frame's hips to the resting hips if the standing point is clear.
    f.phase = "rise";
    const name = f.front ? "getUpFront" : "getUpBack", first = movePose(name, 0);
    const x = s.x + first[0] * cos(f.turn) - first[2] * sin(f.turn),
      z = s.y + first[0] * sin(f.turn) + first[2] * cos(f.turn);
    if (heroFallClear(x, z)) [s.x, s.y] = [x, z];
    const rig = heroRig();
    rig.move = rig.pose = null;
  }
  return true;
}

function poseHeroFall(dt) {
  if (!heroControlsLocked()) return;
  const f = heroFall;
  if (f.phase === "climb") {
    // One hand on the top, both legs swung over.
    const up = sin(pi * Math.min(1, f.t / 0.9));
    hero.position.y += (f.stone ? 0.96 : 0.75) * up;
    hero.rotation.set(-0.35 * up, 0, 0.3 * up);
    for (const { f: side, leg, shin, arm, fore } of hero.userData.limbs) {
      leg.rotation.set(1.3 * up, 0, 0);
      shin.rotation.x = -1.5 * up;
      arm.rotation.set(0.9 * up, 0, side * 0.35 * up);
      fore.rotation.x = 0.5 * up;
    }
    return;
  }
  if (f.phase === "rise") {
    const rig = heroRig();
    playMove(rig, f.front ? "getUpFront" : "getUpBack", dt);
    if (moveDone(rig)) {
      loosenHero();
      rig.move = rig.pose = null;
      gait.active = false;
      heroFall = null;
    }
    return;
  }
  if (f.phase === "stumble") {
    const sway = sin(pi * Math.min(1, f.t / 0.36));
    hero.rotation.x += (f.front ? -0.36 : 0.36) * sway;
    hero.position.y -= 0.08 * sway;
    return;
  }
  poseTumble(hero, hero.userData.limbs, f, s.x, s.y);
}
// One body rolling over the ground. The pedestrians share it, since they are copies of the hero.
const tumblePitch = (f) => {
  const q = Math.min(1, f.t / 0.62);
  // Rotate around the hips and finish either face down or on the back.
  return (f.front ? -1 : 1) * pi * (q * (2 - q)) * (f.speedAtHit >= 6 ? 2.5 : 0.5);
};
function poseTumble(body, limbs, fall, x, z) {
  const pitch = fall.pitch || 0, gx = sin(fall.turn), gz = -cos(fall.turn);
  const reach = 0.94 * Math.abs(sin(pitch)), floor = heroFloor(x, z);
  const high = Math.max(floor, heroFloor(x + gx * reach, z + gz * reach), heroFloor(x - gx * reach, z - gz * reach));
  body.rotation.set(pitch, 0, 0);
  body.position.set(0, high - floor + 0.14 + 0.95 * Math.abs(cos(pitch)) - 0.94 * cos(pitch), -0.94 * sin(pitch));
  // Tuck in the arms instead of swinging the walking pose under the body.
  for (const { f, leg, shin, arm, fore } of limbs) {
    leg.rotation.set(-0.15, 0, f * 0.05);
    shin.rotation.x = -0.25;
    arm.rotation.set(-0.36, 0, f * 0.19);
    fore.rotation.x = -0.74;
  }
}

function trafficHitsHero(car, x, z, heading, distance, speed) {
  if (!heroCanFall() || hop > 0.9 || Math.abs(s.x - x) > 5 || Math.abs(s.y - z) > 5 ||
      Math.abs(heroFloor(s.x, s.y) - heroFloor(x, z)) > 1.05) return false;
  const [w, length] = heroTrafficRoom(car), dx = s.x - x, dz = s.y - z;
  const ux = sin(heading), uz = -cos(heading);
  const along = dx * ux + dz * uz, side = dx * cos(heading) + dz * sin(heading);
  const room = heroControlsLocked() && heroFall.phase !== "stumble" ? 1.13 : 0.34;
  if (along <= 0 || along > length + room + distance || Math.abs(side) >= w + room) return false;
  const closing = speed - velocity * (sin(yaw) * ux - cos(yaw) * uz);
  if (!heroControlsLocked() && distance > 0 && closing >= 1.5) {
    const hit = Math.min(11, closing * 0.82);
    startHeroFall(ux + cos(heading) * side * 0.32, uz + sin(heading) * side * 0.32, hit, closing >= 6);
  }
  return true;
}
