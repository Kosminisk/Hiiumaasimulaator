// Kärdla prison. Being caught with two or more stars outside a mission leads here: wait, pay bail or saw through the bars.
const myCell = [jailhouse[0], jailhouse[1] - 12]; // Middle of the player's cell.
const prison = {
  saw: 0, alarm: 0, bars: [myCell[0], myCell[1] + 3, 2.3, 0.35], lamps: [],
  gate: [jailhouse[0], jailhouse[1] + 17, -1, 0.35], // Locked during an escape until somebody picks it.
  walls: [], guards: [], spot: [0, 0], pick: 0, out: false, hunt: 0,
};
const bail = economy.bail;
function makePrison() {
  const [x, z] = jailhouse, wallTone = 0xb7b3a7, grey = surfaces.concrete, first = obstacles.length;
  model(scene, cube, mat(0x8d8b84), x, 0.03, z, 43, 0.05, 33).castShadow = false;
  // Outer wall with pillars and coils of wire. The gate is on the road side.
  const wire = new T.TorusGeometry(0.3, 0.012, 4, 9);
  const wall = (a, b, w, d) => {
    fixed(cube, wallTone, x + a, 1.9, z + b, w, 3.8, d, 0, grey);
    fixed(cube, 0x9c988c, x + a, 3.86, z + b, w + 0.12, 0.16, d + 0.12, 0, grey);
    obstacles.push([x + a, z + b, w / 2 + 0.35, d / 2 + 0.35]);
    const along = w > d, L = along ? w : d;
    for (let i = 0; i <= L / 5; i++) fixed(cube, 0xa6a295, x + a + (along ? i * 5 - w / 2 : 0), 1.95, z + b + (along ? 0 : i * 5 - d / 2), 0.62, 3.9, 0.62, 0, grey);
    for (let i = 0; i < L / 0.75; i++) fixed(wire, 0xc9ced1, x + a + (along ? i * 0.75 - w / 2 : 0), 4.2, z + b + (along ? 0 : i * 0.75 - d / 2), 1, 1, 1, along ? 1.2 : 0.35);
  };
  wall(0, -17, 44, 0.4);
  for (const f of [-1, 1]) {
    wall(f * 22, 0, 0.4, 34);
    wall(f * 12.7, 17, 18.6, 0.4);
    fixed(cube, 0x8f8b80, x + f * 3.5, 2.5, z + 17, 0.8, 5, 0.9, 0, grey);
  }
  fixed(cube, 0x8f8b80, x, 5, z + 17, 7.8, 0.5, 0.9, 0, grey);
  board(x, 5.75, z + 17.3, 7.4, 1, lettering("KÄRDLA VANGLA", "#25313a"), 0.3);
  prison.door = new T.Group();
  scene.add(prison.door);
  prison.door.position.set(x, 0, z + 17.35);
  for (let i = -8; i <= 8; i++) model(prison.door, cube, 0x3d464c, i * 0.38, 2.1, 0, 0.07, 4, 0.07);
  for (const y of [0.25, 2.1, 4]) model(prison.door, cube, 0x3d464c, 0, y, 0, 6.3, 0.14, 0.1);
  compact(prison.door);
  // Cell block: five open cells behind bars under one roof.
  fixed(cube, 0xd2cdbd, x, 1.7, z - 15.2, 24, 3.4, 0.4, 0, surfaces.plaster);
  fixed(cube, 0x5a6064, x, 3.55, z - 11.7, 25, 0.3, 8, 0, surfaces.metal);
  obstacles.push([x, z - 15.2, 12.2, 0.6]);
  for (let i = 0; i <= 5; i++) {
    const u = x + (i - 2.5) * 4.7;
    fixed(cube, 0xd2cdbd, u, 1.7, z - 12, 0.3, 3.4, 6.2, 0, surfaces.plaster);
    obstacles.push([u, z - 12, 0.5, 3.4]);
    if (i === 5) break;
    const m = u + 2.35;
    block(0xc7c2b2, m - 1.35, 0.55, z - 13.6, 1.1, 0.12, 2.3);
    block(0x5d6f7a, m - 1.35, 0.68, z - 13.6, 1.05, 0.14, 2.2);
    block(0xe8e6dd, m - 1.35, 0.8, z - 14.4, 0.8, 0.12, 0.45);
    block(0xe3e4e0, m + 1.6, 0.4, z - 14.4, 0.5, 0.8, 0.6);
    fixed(cube, 0xffffff, m, 2.7, z - 15, 1.1, 0.5, 0.06, 0, paneMaterial);
    fixed(cube, 0xffffff, m, 3.35, z - 12, 0.18, 0.05, 1.5, 0, lampMaterial);
    const bars = i === 2 ? (prison.cage = new T.Group()) : null, tone = 0x434c52;
    if (bars) {
      scene.add(bars);
      bars.position.set(m, 0, z - 9);
    } else obstacles.push([m, z - 9, 2.3, 0.35]);
    for (let k = -8; k <= 8; k++) bars ? model(bars, trunk, tone, k * 0.265, 1.7, 0, 0.028, 3.4, 0.028) : fixed(trunk, tone, m + k * 0.265, 1.7, z - 9, 0.028, 3.4, 0.028);
    for (const y of [0.9, 2.4]) bars ? model(bars, cube, tone, 0, y, 0, 4.4, 0.08, 0.05) : block(tone, m, y, z - 9, 4.4, 0.08, 0.05);
    if (bars) compact(bars);
  }
  // Guard house, towers, basketball corner and people.
  hall(x + 16.6, z - 9, 7, 6, 3, 0xc9c4b3, "plaster", 0x4b5256, "metal");
  for (const [f, g] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const u = x + f * 19.4, v = z + g * 14.4;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fixed(cube, 0x5d5448, u + a, 2.6, v + b, 0.18, 5.2, 0.18);
    fixed(cube, 0x7b6e5c, u, 5.2, v, 2.8, 0.16, 2.8, 0, surfaces.planks);
    for (const [a, b, w, d] of [[0, 1.35, 2.8, 0.1], [0, -1.35, 2.8, 0.1], [1.35, 0, 0.1, 2.8], [-1.35, 0, 0.1, 2.8]]) fixed(cube, 0x7b6e5c, u + a, 5.75, v + b, w, 1, d, 0, surfaces.planks);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block(0x5d5448, u + a * 1.3, 6.6, v + b * 1.3, 0.1, 1.5, 0.1);
    fixed(cone, 0x454c50, u, 7.8, v, 2.3, 1.1, 2.3);
    obstacles.push([u, v, 1.3, 1.3]);
    const lamp = model(scene, round, new T.MeshBasicMaterial({ color: 0xfff0c8 }), u - f * 1.4, 6.1, v - g * 0.4, 0.22, 0.22, 0.22);
    prison.lamps.push(lamp);
  }
  fixed(trunk, 0x4d565c, x - 14, 1.6, z - 8, 0.08, 3.2, 0.08);
  block(0xf0efe9, x - 14, 3.2, z - 7.7, 1.7, 1.1, 0.06);
  model(scene, new T.TorusGeometry(0.24, 0.02, 6, 18), 0xd9562b, x - 14, 2.95, z - 7.35).rotation.x = pi / 2;
  model(scene, round, 0xc9682c, x - 12.4, 0.14, z - 4, 0.13, 0.13, 0.13);
  // Stacks of crates hide a crouching or standing player. The way from the cell to the gate stays free.
  for (const [a, b] of [[-7, -1], [6.5, 3.5], [-6, 7.5]]) {
    for (const [c, y, w] of [[-0.85, 0.65, 1.6], [0.85, 0.65, 1.6], [-0.1, 1.75, 1.9]]) fixed(cube, y > 1 ? 0x8a7350 : 0x9b835c, x + a + c, y, z + b, w, y > 1 ? 0.9 : 1.3, 1.7, 0, surfaces.planks);
    obstacles.push([x + a, z + b, 2, 1.2]);
  }
  const guard = { coat: 0x33424c, cap: 0x1b242a, legs: 0x222a30, badge: true, shoes: 0x15171a };
  addGuard(person(x + 5, z + 13.6, guard), [[5, 13.6], [-14, 13.6], [-14, 0], [-14, 13.6]]);
  addGuard(person(x + 9, z - 5, { ...guard, beard: 0x5a4634 }), [[9, -5], [-9.5, -5], [9, -5], [13.7, 8.4]]);
  person(x - 4.7, z - 11.4, { coat: 0xd2701f, legs: 0xd2701f, top: "tee", beard: 0x4a3b2c });
  person(x + 9.4, z - 11.2, { coat: 0xd2701f, legs: 0xd2701f, top: "tank", hair: 0x8a5f33, long: true });
  person(x - 12.6, z - 2.4, { coat: 0xd2701f, legs: 0xd2701f, top: "tee", glasses: true });
  prison.walls = obstacles.slice(first);
  prison.beam = model(scene, cube, new T.MeshBasicMaterial({ color: 0xff4a2a }), 0, 0, 0);
  prison.beam.visible = false;
  obstacles.push(prison.bars, prison.gate);
  prison.bars[2] = -1; // The cage is open until someone is locked up.
}
function shutCage(shut) {
  prison.bars[2] = shut ? 2.3 : -1;
}
// Restore the cell before the first movement and camera updates.
function restorePrison() {
  shutCage(!!s.jail);
  prison.saw = prison.pick = prison.alarm = prison.hunt = 0;
  prison.out = false;
  prison.gate[2] = -1;
  prison.guards.forEach(resetGuard);
  // Seconds of the sentence that were left when the bars gave way. 0 means nobody is escaping.
  s.escape = s.jail || !renderer ? 0 : Math.max(0, Math.min(99, Math.floor(s.escape) || 0));
  if (s.escape && inYard()) s.foot = !(s.car = s.ride = s.scooter = false);
  if (!s.jail) return;
  s.foot = !!renderer;
  s.car = s.ride = s.scooter = false;
  yaw = camYaw = pi;
  cameraHeight = null;
  velocity = 0;
  route = [];
  phone = false;
  keys = {};
}
function sendToJail(level) {
  lockUp(20 + level * 15, "Vangla", "Oota, maksa või põgene", "Valvur • Tere tulemast Kärdla vanglasse!");
}
function lockUp(seconds, top, low, text) {
  s.jail = seconds;
  [s.x, s.y] = myCell;
  restorePrison();
  waypoint = gps = armed = null;
  officer.off = true;
  banner = { top, low, until: clock + 4 };
  say(text);
  save();
}
function leaveJail(text) {
  s.jail = 0;
  shutCage(false);
  [s.x, s.y] = [jailhouse[0], jailhouse[1] + 20];
  yaw = camYaw = pi;
  cameraHeight = null;
  say(text);
  save();
}
function jailKey(k, e) {
  if (renderer && mapOpen) return false;
  if ("wasde".includes(k) || k.startsWith("arrow")) keys[k] = true;
  if (e.repeat) return true;
  if (k === "1") {
    if (s.money < bail) say("Kautsjon on " + bail + " €. Raha jääb puudu.");
    else {
      s.money -= bail;
      leaveJail("Valvur • Vaba! Ära enam tagasi tule.");
    }
  }
  return !["m", "escape", "c", "f", "k", "q", "tab"].includes(k);
}
function updatePrison(dt) {
  const [x, z] = jailhouse, alarm = prison.alarm > clock, near = dist(x, z) < 170;
  if (s.jail) {
    s.jail = Math.max(0, s.jail - dt);
    route = [];
    s.x = Math.max(myCell[0] - 1.7, Math.min(myCell[0] + 1.7, s.x));
    s.y = Math.max(myCell[1] - 2.2, Math.min(myCell[1] + 2.2, s.y));
    if (renderer && keys.e) {
      const before = Math.floor(prison.saw * 4);
      prison.saw += dt;
      if (Math.floor(prison.saw * 4) > before) gadgetSound("water");
    } else prison.saw = Math.max(0, prison.saw - dt * 0.4);
    if (!s.jail) leaveJail("Valvur • Vaba! Ära enam tagasi tule.");
    else if (prison.saw > 6) {
      s.escape = Math.max(1, Math.ceil(s.jail));
      s.jail = prison.saw = 0;
      shutCage(false);
      crime(2, "Trellid on läbi! Hiili valvurite selja taga väravani.");
      save();
    }
  }
  if (!renderer) return;
  trackEscape();
  if (!near) return;
  updateGuards(dt);
  // An alarm locks the gate again.
  if (alarm) prison.pick = 0;
  else if (atPrisonGate() && keys.e && !heroControlsLocked() && Math.abs(velocity) < 1) {
    if (Math.floor((prison.pick + dt) * 3) > Math.floor(prison.pick * 3)) gadgetSound("water");
    prison.pick += dt;
  } else if (prison.pick < pickTime) prison.pick = Math.max(0, prison.pick - dt * 0.4);
  // The gate never shuts on someone standing in it.
  const shut = hunted() && (alarm || prison.pick < pickTime);
  if (!shut) prison.gate[2] = -1;
  else if (Math.abs(s.x - x) > 3.5 || Math.abs(s.y - z - 17) > 0.8) prison.gate[2] = 3.2;
  const slide = (m, to, speed) => (m.position.x += (to - m.position.x) * Math.min(1, dt * speed));
  slide(prison.cage, myCell[0] + (s.jail ? 0 : 3.9), 3);
  slide(prison.door, x + (!s.jail && prison.gate[2] < 0 && dist(x, z + 17) < 13 ? 6.6 : 0), shut ? 6 : 3);
  prison.lamps.forEach((m, i) => m.material.color.setHex(alarm && Math.floor(clock * 5 + i) % 2 ? 0xff2a1a : 0xfff0c8));
}
// ---- Escape: guards on patrol, their stun gun and the alarm at the gate ----
const inYard = () => Math.abs(s.x - jailhouse[0]) < 22.5 && Math.abs(s.y - jailhouse[1]) < 18;
const hunted = () => s.escape > 0 && !race && !craft;
const pickTime = 2.5; // Seconds of holding E at the gate.
const atPrisonGate = () => breakingOut() && Math.abs(s.x - jailhouse[0]) < 3.2 && s.y > jailhouse[1] + 14.4 && s.y < jailhouse[1] + 17;
const breakingOut = () => hunted() && inYard();
function addGuard(p, posts) {
  p.still = true;
  const gun = new T.Group();
  p.arms[1].fore.add(gun);
  model(gun, cube, 0xf0c419, 0, -0.33, 0.03, 0.045, 0.16, 0.05);
  model(gun, cube, 0x1b1d20, 0, -0.3, -0.02, 0.04, 0.05, 0.09);
  compact(gun);
  const g = { p, posts, gun, talk: { d: 0, at: new T.Vector3(), text: "", who: p } };
  resetGuard(g);
  prison.guards.push(g);
}
function resetGuard(g) {
  const body = g.p.g;
  Object.assign(g, { to: 1, wait: 0, wary: 0, aim: 0, rest: 0, shot: 0, step: 0, talkEnd: 0 });
  g.gun.visible = false;
  body.position.x = g.p.x = jailhouse[0] + g.posts[0][0];
  body.position.z = g.p.z = jailhouse[1] + g.posts[0][1];
}
function prisonWall(x, z, room) {
  for (const wall of prison.walls)
    if (Math.abs(x - wall[0]) < wall[2] + room && Math.abs(z - wall[1]) < wall[3] + room) return true;
  return prison.gate[2] > 0 && Math.abs(x - prison.gate[0]) < 3.2 && Math.abs(z - prison.gate[1]) < 0.35;
}
// Unlike the patrol cars, a guard cannot look through a thin prison wall.
function guardSees(x, z, d) {
  for (let t = 0.4; t < d - 0.2; t += 0.3)
    if (prisonWall(x + ((s.x - x) * t) / d, z + ((s.y - z) * t) / d, 0)) return false;
  return true;
}
function shout(g, text, time = 2.5) {
  g.talk.text = text;
  g.talkEnd = clock + time;
}
function trackEscape() {
  if (!s.escape) return;
  if (inYard()) {
    // The patrol cars are called only when somebody gets out of the gate.
    if (!prison.out) {
      copDue = clock + 9;
      calm = 0;
    }
  } else if (!prison.out) {
    prison.out = true;
    prison.hunt = clock + 20;
    crime(3, "Häire! Vang on väravast väljas. Politsei otsib sind!");
    copDue = clock + 3;
    save();
  }
  if (!prison.out) return;
  if (!stars) {
    s.escape = 0;
    prison.out = false;
  } else if (prison.hunt > clock) {
    // The towers tell the patrols where the fugitive runs, so the first seconds outside do not count as hiding.
    calm = 0;
    lastSeen.x = s.x;
    lastSeen.z = s.y;
  }
}
function catchFugitive() {
  clearPolice();
  const left = Math.min(99, s.escape + 15);
  lockUp(left, "Vahele jäid", "Põgenemine pikendas karistust. Istud veel " + clockText(left), "Valvur • Käes! Tagasi kongi.");
  prison.guards.forEach((g) => shout(g, "Käes! Tagasi kongi."));
}
function updateGuards(dt) {
  const loose = hunted(), low = isCrouching(), [x, z] = jailhouse;
  prison.beam.visible = false;
  for (const g of prison.guards) {
    const body = g.p.g, at = body.position;
    const dx = s.x - at.x, dz = s.y - at.z, d = Math.hypot(dx, dz), toPlayer = Math.atan2(dx, dz);
    const off = angleGap(toPlayer, body.rotation.y), side = Math.abs(off);
    // Sneaking shortens both sight and hearing. Running is heard from behind.
    const seen = loose && d < (low ? 11 : 22) && (side < 0.95 || d < (low ? 1.3 : velocity > 5 ? 8 : 3)) && guardSees(at.x, at.z, d);
    let hunting = loose && prison.alarm > clock;
    g.wary = Math.max(0, Math.min(1, g.wary + dt * (seen ? (d < 8 ? 2.5 : 1.4) : -0.5)));
    if (seen && (hunting || g.wary >= 1)) {
      if (!hunting) {
        shout(g, "Seis! Vang on lahti!");
        say("Valvur • Kinni võtke! Vang jookseb!");
        hunting = true;
      }
      prison.alarm = clock + 8;
      prison.spot[0] = s.x;
      prison.spot[1] = s.y;
    } else if (seen && g.talkEnd < clock) shout(g, "Mis seal liigub?", 1);
    if (hunting && seen && d < 1.25) return catchFugitive();
    let face = null, pace = 0, goalX = 0, goalZ = 0;
    if (g.aim && !seen) {
      // Out of sight in time.
      g.aim = 0;
      g.rest = clock + 1;
    }
    if (hunting && seen && (g.aim || (d < 7.5 && d > 2 && clock > g.rest && !heroControlsLocked()))) {
      // A second of warning. The last moment of it no longer follows the player, so a quick step aside helps.
      const before = Math.ceil(g.aim * 4);
      g.aim += dt;
      if (Math.ceil(g.aim * 4) > before) gadgetSound("water");
      if (g.aim < 0.9) face = toPlayer;
      if (g.aim >= 1.15) {
        g.aim = 0;
        g.rest = clock + 4;
        g.shot = clock + 0.25;
        gadgetSound("potato");
        if (d < 8.5 && side < 1 && Math.abs(d * sin(off)) < 0.75) {
          startHeroFall(dx, dz, 2.5, true);
          say("Elektripüss tabas! Jalad ei kuula sõna.");
        }
      }
    } else if (hunting) {
      // They stay inside the gate: outside the police take over.
      const apart = seen ? 0 : g === prison.guards[0] ? 0.9 : -0.9;
      goalX = Math.max(x - 20.5, Math.min(x + 20.5, prison.spot[0] + apart));
      goalZ = Math.min(z + 15.8, prison.spot[1]);
      pace = 6.5;
    } else if (g.wary > 0.3 && seen) face = toPlayer;
    else if (g.wait > 0) g.wait -= dt;
    else {
      goalX = x + g.posts[g.to][0];
      goalZ = z + g.posts[g.to][1];
      pace = 1.5;
    }
    if (pace) {
      const ax = goalX - at.x, az = goalZ - at.z, far = Math.hypot(ax, az);
      if (far < 0.4) {
        if (!hunting) {
          g.to = (g.to + 1) % g.posts.length;
          g.wait = 2.5;
        }
        pace = 0;
      } else face = guardStep(g, Math.atan2(ax, az), Math.min(far, pace * dt));
    }
    const turnRate = hunting ? 9 : 3.5;
    // Standing still they look both ways.
    if (face === null && !g.aim && g.shot < clock) body.rotation.y += sin(clock * 1.7) * 1.3 * dt;
    else if (face !== null) body.rotation.y += angleGap(face, body.rotation.y) * Math.min(1, dt * turnRate);
    // The place everyone returns to in updatePeople moves along.
    g.p.x = at.x;
    g.p.z = at.z;
    at.y = ground(at.x, at.z);
    poseGuard(g, pace, dt);
    if (hunting) feel(g.p, "angry");
    if (g.talkEnd > clock && d < 40) {
      g.talk.at.set(at.x, at.y + 2.05, at.z);
      bubble = g.talk;
    }
  }
}
// Walks towards the goal and around whatever stands in the way. Returns the direction it took.
const guardBends = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1];
function guardStep(g, want, length) {
  const at = g.p.g.position;
  // Keep going around on the same side.
  const flip = clock < (g.bendEnd || 0) ? g.bendSide : 1;
  for (const bend of guardBends) {
    const a = want + bend * flip;
    if (prisonWall(at.x + sin(a) * 0.9, at.z + cos(a) * 0.9, 0.05) || prisonWall(at.x + sin(a) * length, at.z + cos(a) * length, 0.05)) continue;
    if (bend) {
      g.bendSide = Math.sign(bend * flip);
      g.bendEnd = clock + 1;
    }
    at.x += sin(a) * length;
    at.z += cos(a) * length;
    return a;
  }
  return want;
}
function poseGuard(g, pace, dt) {
  const { frame, limbs, head } = g.p, run = pace > 3, swing = !pace ? 0 : run ? 0.85 : 0.42;
  g.step += dt * (run ? 11 : 5.2);
  frame.rotation.set(run ? 0.16 : 0, 0, 0);
  frame.position.y = pace ? Math.abs(sin(g.step)) * (run ? 0.05 : 0.02) - (run ? 0.04 : 0.01) : 0;
  for (const { f, leg, shin, arm, fore } of limbs) {
    const turn = sin(g.step) * f * swing;
    leg.rotation.set(turn - 0.03, 0, f * 0.045);
    shin.rotation.x = 0.05 + (pace ? Math.max(0, sin(g.step + f * 0.9) * f) * (run ? 1.3 : 0.55) : 0);
    arm.rotation.set(-turn * 0.9, 0, f * 0.09);
    fore.rotation.x = run ? -1.3 : -0.14;
  }
  if (pace) head.rotation.set(0, sin(clock * 1.1 + g.p.phase) * 0.35, 0);
  const fired = g.shot > clock;
  g.gun.visible = g.aim > 0 || fired;
  if (!g.gun.visible) return;
  const { arm, fore } = g.p.arms[1], body = g.p.g, a = body.rotation.y;
  arm.rotation.set(-pi / 2, 0, 0);
  fore.rotation.x = 0;
  // The red line shows where the gun points, the thick yellow one is the shot.
  const { beam } = prison, x = body.position.x + sin(a) * 0.65 + cos(a) * 0.2, z = body.position.z + cos(a) * 0.65 - sin(a) * 0.2;
  const y = body.position.y + 1.4, reach = Math.max(0.5, Math.hypot(s.x - x, s.y - z)), w = fired ? 0.035 : 0.012;
  beam.visible = true;
  beam.material.color.setHex(fired ? 0xffe14a : 0xff4a2a);
  beam.position.set(x + (sin(a) * reach) / 2, y - 0.12, z + (cos(a) * reach) / 2);
  beam.scale.set(w, w, reach);
  beam.rotation.set(0, a, 0);
}
function drawEscape(W) {
  if (!breakingOut() || mapOpen) return;
  let aimed = false, wary = 0;
  for (const g of prison.guards) {
    aimed ||= g.aim > 0;
    wary = Math.max(wary, g.wary);
  }
  const [text, tone] = aimed ? ["Elektripüss! Põika kõrvale või kao kastide taha!", ui.red]
    : prison.alarm > clock ? ["Häire! Lukku ei saa muukida – kao valvurite silmist", ui.red]
    : wary > 0.15 ? ["Valvur märkas midagi…", ui.gold]
    : prison.pick >= pickTime ? ["Värav on lahti!", ui.gold]
    : atPrisonGate() ? ["Hoia E all, et väravalukk lahti muukida", ui.gold]
    : ["Hiili väravani ja muugi lukk lahti  •  kükitades märgatakse sind hiljem", ui.cream];
  shade(text, W / 2, 118, 24, tone, "center");
  if (prison.pick > 0.05) box(W / 2 - 120, 132, 240 * Math.min(1, prison.pick / pickTime), 7, ui.gold, 4);
}
function drawJail(W, H) {
  drawEscape(W);
  if (!s.jail || (renderer && mapOpen)) return;
  const x = W / 2 - 230, y = H - 232;
  sheet(x, y, 460, 148);
  txt("VANGLA", x + 24, y + 38, 22, ui.gold, "left", 900);
  txt(clockText(Math.ceil(s.jail)), x + 436, y + 40, 28, ui.cream, "right", 900);
  const action = renderer ? ["E", "Hoia all, et trellid läbi saagida"] : ["…", "Oota, kuni aeg saab täis"];
  [action, ["1", "Maksa kautsjon " + bail + " €"]].forEach(([key, text], i) => {
    box(x + 24, y + 54 + i * 36, 28, 28, ui.cream, 7);
    txt(key, x + 38, y + 75 + i * 36, 18, ui.solid, "center", 900);
    txt(text, x + 64, y + 75 + i * 36, 19, ui.cream, "left", 600);
  });
  box(x + 24, y + 128, 412, 7, "#33454b", 4);
  if (prison.saw > 0.05) box(x + 24, y + 128, 412 * Math.min(1, prison.saw / 6), 7, ui.gold, 4);
}
