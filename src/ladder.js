// The ladder on the side of Kõpu lighthouse and the gallery at its top.
// Climbing is a craft of the kind "ladder", so craft.js takes the keys and saves the foot of the ladder.
// Heights are measured from the foot of the tower. The rungs are 0.3 m apart, and the top one is the gallery floor.
const tower = { x: 0, z: 0, base: 0, top: 13.2, rail: 2.95, stand: 3.4, ring: 1.68, rung: 0.3 };

function makeLadder(x, z) {
  Object.assign(tower, { x, z, base: ground(x, z) });
  const g = new T.Group(), steel = new T.MeshStandardMaterial({ color: 0x59636a, roughness: 0.45, metalness: 0.6 }), dark = mat(0x33373a);
  const { top, rail, rung } = tower, low = ground(x + rail, z) - tower.base - 0.3;
  g.position.set(x, tower.base, z);
  scene.add(g);
  for (const f of [-1, 1]) {
    bone(g, steel, [rail, low, f * 0.24], [rail, top + 1.05, f * 0.24], 0.024);
    // Brackets reach for the wall, which steps back twice on the way up.
    for (const [y, wall] of [[0.9, 2.7], [2.9, 2.7], [5.2, 2.2], [7.9, 2.2], [10.2, 1.75]]) bone(g, steel, [rail, y, f * 0.24], [wall, y, f * 0.24], 0.017);
    // Gallery side rails, from the first posts to the ladder.
    for (const y of [0.5, 0.95]) {
      bone(g, dark, [1.756, top + y, f * 0.846], [rail - 0.05, top + y, f * 0.846], 0.022);
      bone(g, dark, [rail - 0.05, top + y, f * 0.846], [rail - 0.05, top + y, f * 0.26], 0.022);
    }
    bone(g, dark, [rail - 0.05, top - 0.1, f * 0.846], [rail - 0.05, top + 0.96, f * 0.846], 0.026);
    bone(g, dark, [rail - 0.1, top - 0.08, f * 0.7], [1.75, top - 1.1, f * 0.7], 0.035);
  }
  for (let y = rung; y < top - 0.1; y += rung) bone(g, steel, [rail, y, -0.24], [rail, y, 0.24], 0.015);
  model(g, cube, dark, (1.6 + rail) / 2, top - 0.05, 0, rail - 1.6, 0.1, 1.74);
  // Safety cage: open at the bottom, wide enough to climb in.
  const hoop = (a) => [rail + 0.12 + sin(a) * 0.72, -cos(a) * 0.4];
  for (let y = 2.7; y < top + 1; y += 1.13)
    for (let i = 0; i < 10; i++) {
      const [a, b] = hoop((i / 10) * pi), [c, d] = hoop(((i + 1) / 10) * pi);
      bone(g, steel, [a, y, b], [c, y, d], 0.012);
      if (!i) bone(g, steel, [rail, y, -0.24], [a, y, b], 0.012);
      if (i === 9) bone(g, steel, [c, y, d], [rail, y, 0.24], 0.012);
    }
  for (const i of [2, 5, 8]) {
    const [a, b] = hoop((i / 10) * pi);
    bone(g, steel, [a, 2.7, b], [a, 2.7 + 1.13 * 10, b], 0.01);
  }
  compact(g);
  g.name = "Redel";
}

// ---- Getting on and off ----
function nearLadder() {
  return !!renderer && !craft && tower.x && s.foot && !s.car && !s.jail && !race && dist(tower.x + tower.stand, tower.z) < 1.7;
}
function boardLadder() {
  const home = [tower.x + tower.stand + 0.1, tower.z];
  // `air` keeps missions and pick-ups on the ground from counting while up here.
  craft = { kind: "ladder", x: tower.x + tower.stand, z: tower.z, heading: -pi / 2, alt: tower.base, speed: 0, air: 1, home, up: 0, over: 0, side: 1, way: 1, still: 0, angle: 0 };
  gps = armed = null;
  route = [];
  keys = {};
  velocity = hop = hopSpeed = craftHide = 0;
  craftHint = clock + 8;
}
const onGallery = () => craft?.kind === "ladder" && craft.over === 1;
const byLadder = () => onGallery() && Math.abs(craft.angle) < 0.5;
function ladderKey(k) {
  if (onGallery() && (k === "e" || (craft.scope && (k === "g" || k === " ")))) {
    // Binoculars: look out from where the hero stands. `aim` is the compass direction.
    craft.scope = craft.scope ? null : { aim: craft.angle + pi / 2, zoom: 16 };
    return;
  }
  if (k === "g") {
    if (byLadder()) Object.assign(craft, { over: 0.999, down: true });
    else if (onGallery()) say("Redel on torni idaküljel.");
    else if (craft.up < 0.7 && !craft.over) landHero(...craft.home);
    else say("Roni enne alla.");
  }
  if (k === " " && onGallery()) {
    const a = craft.angle, r = 2.6;
    craft = { kind: "chute", x: tower.x + cos(a) * r, z: tower.z + sin(a) * r, alt: craft.alt + 0.6, heading: a + pi / 2, speed: 7, vy: 3.5, open: 0.3, home: craft.home };
    keys = {};
    loosenHero();
  }
}
function climbLadder(dt) {
  const c = craft, ahead = +(keys.w || keys.arrowup || 0) - +(keys.s || keys.arrowdown || 0), { top } = tower;
  c.speed = 0;
  if (c.scope) {
    // The rail limits how far to the side one can turn. Closer up, everything moves more slowly.
    const o = c.scope, front = c.angle + pi / 2, side = +(keys.d || keys.arrowright || 0) - +(keys.a || keys.arrowleft || 0);
    o.aim = front + within(o.aim + side * dt * o.zoom * 0.035 - front, 1.25);
    o.zoom = Math.max(6, Math.min(26, o.zoom * Math.exp(-ahead * dt * 1.2)));
    c.heading = front;
    c.still += dt;
    return;
  }
  if (c.over === 1) {
    // Round the gallery. A and D choose the side, W keeps going and S turns back.
    const turn = +(keys.d || keys.arrowright || 0) - +(keys.a || keys.arrowleft || 0);
    if (turn) c.way = turn;
    else if (ahead < 0 && !c.back) c.way = -c.way;
    c.back = ahead < 0;
    const go = turn || ahead ? (keys.shift ? 2.6 : 1.4) : 0;
    c.angle = angleGap(c.angle + (c.way * go * dt) / tower.ring, 0);
    c.still = go ? 0 : c.still + dt;
    c.speed = go;
    c.side += within(c.way - c.side, dt * 2.6);
    // Walking along the rail, then turning to look out over it.
    const want = c.angle + pi / 2 + (c.still > 0.35 ? 0 : c.way * pi / 2);
    c.heading += angleGap(want, c.heading) * (1 - Math.exp(-dt * 9));
    c.x = tower.x + cos(c.angle) * tower.ring;
    c.z = tower.z + sin(c.angle) * tower.ring;
    c.alt = tower.base + top;
  } else {
    if (c.over) {
      // Stepping between the ladder and the gallery.
      c.over = Math.max(0, Math.min(1, c.over + (c.down ? -dt : dt) / 0.9));
      if (c.over === 1) {
        Object.assign(c, { angle: 0, still: 0 });
        if (!c.seen) banner = { top: "Kõpu tuletorn", low: "Tühik   Hüppa langevarjuga", until: clock + 4 };
        c.seen = true;
      }
      if (!c.over) c.down = false;
    } else {
      c.up = Math.max(0, Math.min(top, c.up + ahead * (keys.shift ? 2.4 : 1.35) * dt));
      if (c.up === top && ahead > 0) c.over = 0.001;
      if (!c.up && ahead < 0) return landHero(...c.home);
    }
    const k = c.over * c.over * (3 - 2 * c.over);
    c.x = tower.x + tower.stand + (tower.ring - tower.stand) * k;
    c.z = tower.z;
    c.alt = tower.base + c.up + sin(c.over * pi) * 0.12;
    c.heading += angleGap(-pi / 2, c.heading) * (1 - Math.exp(-dt * 9));
  }
}

// ---- Body and camera ----
function loosenHero() {
  // Recorded poses turn the limbs around every axis, and the usual walk sets only two of them.
  for (const { leg, shin, arm, fore } of hero.userData.limbs) for (const part of [leg, shin, arm, fore]) part.rotation.set(0, 0, 0);
}
// Where a hand or foot is: on its rung for half of the cycle, then on the way to the next but one.
function rungGrip(up, turn) {
  const u = up / (2 * tower.rung) + turn, n = Math.floor(u), q = Math.max(0, (u - n) * 2 - 1);
  return [2 * tower.rung * (n - turn + q * q * (3 - 2 * q)) - up, sin(q * pi)];
}
function ladderHero(dt) {
  const c = craft, { limbs } = hero.userData;
  avatar.position.set(c.x, c.alt, c.z);
  avatar.rotation.set(0, -c.heading, 0, "YXZ");
  loosenHero();
  if (c.over) {
    const rig = heroRig();
    if (c.was !== "walk") rig.move = rig.pose = null;
    c.was = "walk";
    const pace = c.over < 1 ? 1.1 : c.speed;
    playMove(rig, pace ? "walk" : "wait", dt, pace ? pace / moves.walk.speed : 1);
    if (c.over < 1) return;
    // Hands settle on the rail.
    const lean = (c.lean = Math.max(0, Math.min(1, (c.lean || 0) + (c.still > 0.9 ? dt : -dt) * 2.5)));
    if (lean) {
      avatar.updateMatrixWorld(true);
      for (const { f, arm, fore } of limbs) {
        const away = Math.sqrt(1.95 ** 2 - 0.3 ** 2) - tower.ring, from = [arm.quaternion.clone(), fore.quaternion.clone()];
        const point = hero.worldToLocal(avatar.localToWorld(new T.Vector3(f * 0.3, 0.99, -away)));
        arm.rotation.set(0, 0, 0);
        fore.rotation.set(0, 0, 0);
        reachFor([f * 0.212, 1.4, 0], [arm, fore], 0.28, 0.3, 1, point.toArray());
        [arm, fore].forEach((part, i) => part.quaternion.copy(from[i].slerp(part.quaternion, lean)));
      }
    }
    return;
  }
  c.was = "climb";
  const reach = tower.stand - tower.rail, sway = sin((c.up / (2 * tower.rung)) * pi * 2), tilt = 0.1;
  hero.rotation.set(-tilt, 0, sway * 0.035, "YXZ");
  // Low enough for the straight leg to reach its rung.
  hero.position.set(sway * 0.025, -0.11, 0.13);
  heroHead.rotation.set(0.32, 0, 0);
  hero.updateMatrix();
  heroInverse.copy(hero.matrix).invert();
  const own = (x, y, z) => footPoint.set(x, y, z).applyMatrix4(heroInverse).toArray();
  for (const { f, leg, shin, arm, fore } of limbs) {
    const [foot, step] = rungGrip(c.up, f > 0 ? 0.5 : 0), [hand, move] = rungGrip(c.up, f > 0 ? 0 : 0.5);
    reachFor([f * 0.093, 0.94, 0], [leg, shin], 0.42, 0.42, -1, own(f * 0.13, foot + 0.3 + 0.09, -reach + 0.09 + step * 0.13));
    // Above the last rung the hands slide up the side rails.
    const y = hand + 1.5, over = Math.max(0, Math.min(1, (c.up + y - tower.top + 0.3) / 0.3));
    reachFor([f * 0.212, 1.4, 0], [arm, fore], 0.28, 0.3, 1, own(f * (0.15 + over * 0.09), Math.min(y, tower.top + 1 - c.up), -reach + 0.03 + move * 0.1));
  }
}
const ladderEye = new T.Vector3(), ladderAim = new T.Vector3();
function ladderCamera(dt) {
  const c = craft, a = c.angle, out = [cos(a), sin(a)], along = [-sin(a), cos(a)], far = prefs.distance * (wide ? 1.7 : 1);
  if (c.scope) {
    avatar.visible = hero.visible = false;
    const { aim, zoom } = c.scope;
    // Hands are never quite still.
    camera.position.set(c.x + sin(aim) * 0.35, c.alt + 1.62, c.z - cos(aim) * 0.35);
    camera.rotation.set(-0.055 + sin(clock * 1.1) * 0.0012, -aim + sin(clock * 0.7) * 0.0016, 0, "YXZ");
    camera.fov = zoom;
    camera.updateProjectionMatrix();
    c.eye = null;
    return;
  }
  if (firstPerson) {
    const h = c.over === 1 ? a + pi / 2 : c.heading;
    camera.position.set(c.x + sin(h) * 0.12, c.alt + 1.66, c.z - cos(h) * 0.12);
    camera.rotation.set(c.over === 1 ? -0.13 : 0.25, -h, 0, "YXZ");
    c.eye = null;
    return;
  }
  const t = c.over === 1 ? c.side : 0.45, k = c.over === 1 ? 1 : 0;
  // On the gallery the camera stays outside the tower, behind the hero.
  const back = (k ? 3.3 : 2.6) * t * far, off = (k ? 1.5 + 2 * (1 - t * t) : 3.3) * far, x = c.x - along[0] * back + out[0] * off, z = c.z - along[1] * back + out[1] * off;
  ladderEye.set(x, Math.max(c.alt + (k ? 2.1 : 1.7), ground(x, z) + 1.1), z);
  ladderAim.set(c.x + k * (along[0] * 3 * t + out[0] * 0.9), c.alt + 1.25, c.z + k * (along[1] * 3 * t + out[1] * 0.9));
  if (!c.eye) [c.eye, c.aim] = c.over === 1 ? [ladderEye.clone(), ladderAim.clone()] : [camera.position.clone(), ladderAim.clone()];
  const ease = 1 - Math.exp(-dt * 6 * prefs.follow);
  camera.rotation.order = "XYZ";
  camera.position.copy(c.eye.lerp(ladderEye, ease));
  camera.lookAt(c.aim.lerp(ladderAim, ease));
}
// The nearest known place in the middle of the view.
function scopeTarget() {
  if (!craft?.scope || !onGallery()) return;
  const { aim, zoom } = craft.scope, half = zoom * pi / 360;
  if (drive?.steps[drive.step]?.scopeBoat) {
    const boat = lostBoatSpot();
    if (boat) {
      const [x, z] = boat, d = dist(x, z);
      const off = Math.abs(angleGap(Math.atan2(x - s.x, s.y - z), aim));
      const pitch = Math.atan2(SEA + 0.6 - craft.alt - 1.62, d);
      if (off < Math.min(half, 0.07) && Math.abs(pitch + 0.055) < half)
        return { id: "lostBoat", name: "Meretäht", d, off };
    }
  }
  const seen = [...places.slice(0, 10).filter((p, i) => i !== 4).map(([x, z, name]) => [name, x, z]), ...villages, ...landmarks.map(({ name, at }) => [name, ...at])]
    .map(([name, x, z]) => ({ name, d: dist(x, z), off: Math.abs(angleGap(Math.atan2(x - s.x, s.y - z), aim)) }))
    .filter(({ d, off }) => d > 20 && off < (zoom * pi) / 180 / 2);
  return seen.sort((a, b) => a.d - b.d)[0];
}
function drawScope(W, H, scope = craft?.scope, found = scope === craft?.scope ? scopeTarget() : null) {
  if (!scope) return;
  const r = H * 0.47, gap = Math.min(r * 0.62, W / 2 - r), x = W / 2, y = H / 2;
  ctx.save();
  ctx.fillStyle = "#05080a";
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  // Two overlapping eyepieces make one outline, drawn the other way round so that it stays open.
  const open = Math.acos(gap / r);
  ctx.moveTo(x, y - r * sin(open));
  ctx.arc(x - gap, y, r, -open, open, true);
  ctx.arc(x + gap, y, r, pi - open, pi + open, true);
  ctx.closePath();
  ctx.fill("evenodd");
  ctx.strokeStyle = "rgba(255,250,240,.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = -4; i <= 4; i++) {
    ctx.moveTo(x + i * 26, y);
    ctx.lineTo(x + i * 26, y - (i % 2 ? 6 : 12));
  }
  ctx.stroke();
  ctx.restore();
  shade(Math.round(((scope.aim * 180) / pi + 720) % 360) + "°   •   " + Math.round(57 / scope.zoom) + "×", x, y - r * 0.38, 18, ui.cream, "center");
  if (found) shade(found.name + "  " + Math.round(found.d) + " m", x, y - r * 0.38 + 34, 28, ui.gold, "center", 900);
  if (found?.id === "lostBoat") shade("Hoia paat vaate keskel", x, y + 44, 18, ui.cream, "center");
  if (scope === craft?.scope && drive?.steps[drive.step]?.reportBoat)
    shade("Meretäht leitud!   E   Sulge binokkel ja mine alla", x, y + 44, 18, ui.gold, "center");
}
function ladderRows() {
  const c = craft, rows = [];
  if (c.scope) return [["E", "Pane binokkel ära"], ...(clock < craftHint + 20 ? [["W", "Suumi   •   S kaugemale   •   A D vaata ringi"]] : [])];
  if (c.over === 1) {
    if (byLadder()) rows.push(["G", "Roni redelist alla"]);
    rows.push(["␣", "Hüppa langevarjuga"], ["E", "Vaata binokliga"]);
    if (clock < craftHint + 12) rows.push(["W", "Kõnni ringi   •   S pööra ümber"]);
  } else if (!c.over) {
    if (c.up < 0.7) rows.push(["G", "Lase redelist lahti"]);
    if (clock < craftHint) rows.push(["W", "Roni üles   •   S alla   •   Shift kiiremini"]);
  }
  return rows;
}
