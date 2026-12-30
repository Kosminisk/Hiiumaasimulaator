// Kärdla prison. Being caught with two or more stars outside a mission leads here: wait, pay bail or saw through the bars.
const myCell = [jailhouse[0], jailhouse[1] - 12]; // Middle of the player's cell.
const prison = { saw: 0, alarm: 0, gate: 0, bars: [myCell[0], myCell[1] + 3, 2.3, 0.35], lamps: [] };
const bail = economy.bail;
function makePrison() {
  const [x, z] = jailhouse, wallTone = 0xb7b3a7, grey = surfaces.concrete;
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
  const guard = { coat: 0x33424c, cap: 0x1b242a, legs: 0x222a30, badge: true, shoes: 0x15171a };
  person(x + 5, z + 13.6, guard);
  person(x + 9, z - 5, { ...guard, beard: 0x5a4634 });
  person(x - 4.7, z - 11.4, { coat: 0xd2701f, legs: 0xd2701f, top: "tee", beard: 0x4a3b2c });
  person(x + 9.4, z - 11.2, { coat: 0xd2701f, legs: 0xd2701f, top: "tank", hair: 0x8a5f33, long: true });
  person(x - 12.6, z - 2.4, { coat: 0xd2701f, legs: 0xd2701f, top: "tee", glasses: true });
  obstacles.push(prison.bars);
  prison.bars[2] = -1; // The cage is open until someone is locked up.
}
function shutCage(shut) {
  prison.bars[2] = shut ? 2.3 : -1;
}
// Restore the cell before the first movement and camera updates.
function restorePrison() {
  shutCage(!!s.jail);
  prison.saw = prison.alarm = 0;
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
  s.jail = 20 + level * 15;
  [s.x, s.y] = myCell;
  restorePrison();
  waypoint = gps = armed = null;
  officer.off = true;
  banner = { top: "Vangla", low: "Oota, maksa või põgene", until: clock + 4 };
  say("Valvur • Tere tulemast Kärdla vanglasse!");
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
    if (prison.saw > 6) {
      s.jail = prison.saw = 0;
      shutCage(false);
      prison.alarm = clock + 25;
      crime(2, "Valvur • Kinni võtke! Vang jookseb!");
      save();
    } else if (!s.jail) leaveJail("Valvur • Vaba! Ära enam tagasi tule.");
  }
  if (!renderer || !near) return;
  const slide = (m, to, speed) => (m.position.x += (to - m.position.x) * Math.min(1, dt * speed));
  slide(prison.cage, myCell[0] + (s.jail ? 0 : 3.9), 3);
  slide(prison.door, x + (!s.jail && dist(x, z + 17) < 13 ? 6.6 : 0), alarm ? 1.6 : 3);
  prison.lamps.forEach((m, i) => m.material.color.setHex(alarm && Math.floor(clock * 5 + i) % 2 ? 0xff2a1a : 0xfff0c8));
}
function drawJail(W, H) {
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
