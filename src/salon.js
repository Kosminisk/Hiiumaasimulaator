// The walk-in car salon inside the Kärdla shop: shell, sliding door, sales desk and two show cars.
// Places are in the shop's own directions (u along the front, v towards the road).
const dealerDoor = shopPlan.at(0, 4.35), dealerDesk = shopPlan.at(0, -1.4);
const salon = { wanted: false, swing: 0, leaves: [], lit: [], cars: null, box: null, door: null };
function inSalon(x = s.x, z = s.y) {
  return Math.abs(x - shopPlan.x) < 5.9 && Math.abs(z - shopPlan.z) < 3.25;
}
function onSalonFoot() {
  return s.foot && !s.car && !s.scooter && !s.ride && !craft && !heroControlsLocked();
}
function nearDealerDoor() {
  return onSalonFoot() && !inSalon() && dist(...dealerDoor) < 1.65;
}
function nearDesk() {
  return onSalonFoot() && inSalon() && dist(...dealerDesk) < 1.2;
}
function salonDoor() {
  if (!salon.wanted && stars) return say("Politseiga sabas autopoodi ei lasta.");
  salon.wanted = !salon.wanted;
}
// Built with the shop while `plan` is set. `put` and `picture` are the shop's own helpers.
function salonShell(put, picture, green, wood) {
  const inside = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, emissive: 0x332d25 }),
    glow = new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.55, 1.4) }),
    above = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8a8578 }),
    screen = new T.MeshBasicMaterial({ color: 0x58c8e8 });
  salon.lit = [inside, above];
  // [u, v, width, depth, middle height, height, inward u, inward v]
  const walls = [[0, -3.175, 11.8, 0.15, 1.6, 3, 0, 1], [-5.825, 0, 0.15, 6.5, 1.6, 3, 1, 0], [5.825, 0, 0.15, 6.5, 1.6, 3, -1, 0], [0, 3.175, 2.3, 0.15, 2.9, 0.4, 0, -1]];
  for (const f of [-1, 1])
    walls.push([f * 1.71, 3.175, 1.12, 0.15, 1.6, 3, 0, -1], [f * 5.665, 3.175, 0.47, 0.15, 1.6, 3, 0, -1],
      [f * 3.85, 3.175, 3.16, 0.15, 0.31, 0.42, 0, -1], [f * 3.85, 3.175, 3.16, 0.15, 2.84, 0.52, 0, -1]);
  for (const [u, v, a, b, y, h, iu, iv] of walls) {
    put(cube, green, u, y, v, a, h, b, surfaces.planks);
    put(cube, 0xe6e1d4, u + iu * 0.09, y, v + iv * 0.09, iu ? 0.03 : a - 0.06, h, iv ? 0.03 : b - 0.3, inside);
  }
  put(cube, 0xaeb4b6, 0, 0, 0, 11.6, 0.1, 6.3, inside);
  put(cube, 0xd9d6cc, 0, 2.9, 0, 11.7, 0.06, 6.4, above);
  for (const u of [-3.8, 0, 3.8]) put(cube, 0xffffff, u, 2.86, 0, 0.24, 0.04, 4.2, glow);
  for (const u of [-3.8, 3.8]) put(cube, 0x2b3740, u, 0.055, -0.1, 2.3, 0.012, 5.3, inside);
  // The sales desk with its screen.
  put(cube, 0x7a4f2c, 0, 0.56, -2.45, 2.4, 1.02, 0.6, inside);
  put(cube, 0xe8e2d2, 0, 1.1, -2.45, 2.56, 0.07, 0.76, inside);
  put(cube, 0x1b2024, 0.6, 1.4, -2.55, 0.62, 0.42, 0.06);
  put(cube, 0xffffff, 0.6, 1.4, -2.515, 0.54, 0.34, 0.01, screen);
  picture(0, 2.2, -3.06, 2.6, 0.55, lettering("MÜÜGILETT  •  E", "#174d9d"), 0.4);
  // See-through shop windows and the door frame.
  for (const f of [-1, 1]) {
    for (const y of [0.52, 2.58]) put(cube, wood, f * 3.85, y, 3.25, 3.28, 0.12, 0.14, surfaces.planks);
    for (const u of [-1.58, 0, 1.58]) put(cube, wood, f * 3.85 + u, 1.55, 3.25, u ? 0.12 : 0.06, 2.06, 0.14, surfaces.planks);
    const [p, q] = shopPlan.at(f * 3.85, 3.24);
    model(scene, new T.PlaneGeometry(3.16, 2.06), glassMaterial, p, shopPlan.level + 1.55, q).rotation.y = shopPlan.turn;
    put(cube, wood, f * 1.21, 1.36, 3.26, 0.12, 2.72, 0.14, surfaces.planks);
  }
  put(cube, wood, 0, 2.74, 3.26, 2.54, 0.12, 0.14, surfaces.planks);
  // Two sliding leaves that move apart behind the wall.
  const root = new T.Group();
  root.position.set(shopPlan.x, shopPlan.level, shopPlan.z);
  root.rotation.y = shopPlan.turn;
  scene.add(root);
  for (const f of [-1, 1]) {
    const leaf = new T.Group();
    leaf.position.set(f * 0.575, 0, 3.03);
    root.add(leaf);
    for (const u of [-0.54, 0.54]) model(leaf, cube, 0x24292c, u, 1.36, 0, 0.07, 2.66, 0.06);
    for (const y of [0.09, 0.95, 2.66]) model(leaf, cube, 0x24292c, 0, y, 0, 1.15, 0.08, 0.06);
    model(leaf, cube, 0xb9bec0, -f * 0.42, 1.3, 0.06, 0.04, 0.6, 0.04);
    compact(leaf);
    model(leaf, new T.PlaneGeometry(1.08, 2.55), glassMaterial, 0, 1.36, 0);
    salon.leaves.push(leaf);
  }
  salon.box = planBox(shopPlan, 0, 0, 6.15, 3.55);
  obstacles.push(salon.box);
}
// Runs after all scenery is placed, so nothing is ever put inside and the GPS keeps going around the house.
function salonWalls() {
  obstacles.splice(obstacles.indexOf(salon.box), 1);
  const wall = (u, v, w, d, under) => {
    const box = planBox(shopPlan, u, v, w, d);
    box.under = under; // The camera looks over it.
    obstacles.push(box);
  };
  wall(0, -3.2, 6.15, 0.35);
  for (const f of [-1, 1]) {
    wall(f * 5.825, 0, 0.325, 3.55);
    wall(f * 3.55, 3.2, 2.6, 0.35);
    wall(f * 3.8, -0.1, 1.2, 2.5, true);
  }
  wall(0, -2.45, 1.4, 0.6, true);
  salon.door = planBox(shopPlan, 0, 3.2, 1, 0.35);
  obstacles.push(salon.door);
}
function showSalonCars() {
  salon.cars = [["e36", 0x1769aa, -3.8], ["ponyche", 0xe8b21a, 3.8]].map(([kind, colour, u]) => {
    const car = blenderCar(colour, "NÄIDIS", kind), [x, z] = shopPlan.at(u, -0.1), [a, b] = shopPlan.at(u, 0.9);
    car.userData.driver.visible = false;
    car.position.set(x, shopPlan.level + 0.06, z);
    car.rotation.y = Math.atan2(x - a, z - b); // Nose to the front windows.
    return car;
  });
}
function animateSalon(dt) {
  const seen = dist(...dealer) < 90;
  if (seen && !salon.cars) showSalonCars();
  if (salon.cars) for (const car of salon.cars) car.visible = seen;
  // The room stays lit after dark; the window panes already carry how dark it is.
  for (const material of salon.lit) material.emissiveIntensity = 1 + 12 * paneMaterial.emissiveIntensity;
  const inside = inSalon();
  if (!inside && (!s.foot || s.car || dist(...dealerDoor) > 4)) salon.wanted = false;
  const open = inside || salon.wanted;
  salon.swing = Math.max(0, Math.min(1, salon.swing + (open ? dt : -dt) * 2.5));
  salon.leaves.forEach((leaf, i) => (leaf.position.x = (i ? 1 : -1) * (0.575 + 1.1 * salon.swing)));
  // A closing door never becomes solid around somebody standing in it.
  const [x, z, w, d] = salon.door, solid = !open && !(Math.abs(s.x - x) < w && Math.abs(s.y - z) < d);
  const at = obstacles.indexOf(salon.door);
  if (solid && at < 0) obstacles.push(salon.door);
  else if (!solid && at >= 0) obstacles.splice(at, 1);
}
