// Every other vehicle: sedan, hatchback, van, pickup, scooter and motorcycle.
// A vehicle is saved as [colour, plate, kind]; without a kind it is the E36.
// top: speed limit in m/s, pull: acceleration, tone: engine note. The sizes come from carbodies.js.
const dealerFleet = {
  e36: { name: "WMB E36", top: 36, pull: 5.2, tone: 1 },
  e46: { name: "WMB E46", top: 41, pull: 6.4, tone: 1.04 },
  e60: { name: "WMB E60", top: 45, pull: 7.1, tone: .92 },
  e92: { name: "WMB E92", top: 48, pull: 8.3, tone: 1.14 },
  omega: { name: "Obel Omega", top: 35, pull: 5.1, tone: .84 },
  passat: { name: "Wolksvagen Passat 1.9 TDI", diesel: true, top: 37, pull: 5.5, tone: .77 },
  ponyche: { name: "Ponyche 911", top: 52, pull: 8.9, tone: 1.25 },
  gls: { name: "Mertsedees GLS 600", top: 49, pull: 8.4, tone: 0.79 },
};
const fleet = {
  sedan: { name: "Žiguli", top: 31, pull: 6.4, tone: 0.85, square: 1 },
  hatch: { name: "Väikeauto", top: 33, pull: 7.2, tone: 1.1 },
  van: { name: "Kaubik", top: 30, pull: 5.6, tone: 0.65 },
  pickup: { name: "Pikap", top: 34, pull: 7.6, tone: 0.7, grip: 1.35 },
  superb: { name: "Skooda Superb", top: 40, pull: 5.7, tone: 0.81, diesel: true },
  scooter: { name: "Roller", top: 23.6, pull: 6.5, base: 1.28, tone: 1.9, wheel: 0.22, bike: true, seat: [0.87, 0.3], feet: [0.13, 0.33, -0.12], hands: [0.3, 1.05, -0.36], lean: 0.02 },
  moto: { name: "Mootorratas", top: 34.75, pull: 5.5, base: 1.45, tone: 1.35, wheel: 0.31, bike: true, seat: [0.9, 0.24], feet: [0.17, 0.41, 0.2], hands: [0.32, 1.04, -0.42], lean: 0.3 },
};
// Sizes come from the bodies, so the drawing, the wheels and the collisions agree.
for (const [kind, kit] of Object.entries({ ...fleet, ...dealerFleet })) if (!kit.bike) Object.assign(kit, carBodies[kind].at);
// Colour, plate, kind, wanted place, heading and optional clearance from the road.
const fleetSpots = [
  [0xc9b458, "210 LAD", "sedan", 712, 262, 1.2],
  [0x2f7f8c, "455 KLK", "hatch", 787, 556, 0.4],
  [0x7d2f25, "880 MAA", "pickup", 520, 420, 2.2],
  [0xd9d6cc, "612 KAU", "van", 965, 470, 1.9],
  [0x8fc4b7, "11 RO", "scooter", 744, 262, 0.6],
  [0xd9573a, "22 RO", "scooter", 958, 486, 1.4],
  [0xf0c23c, "33 RO", "scooter", 590, 765, 2.4],
  [0x1f2937, "77 MC", "moto", 725, 268, 0.9],
  [0xa32020, "88 MC", "moto", 110, 372, 1.8],
  [0x2d5b3c, "99 MC", "moto", 560, 300, 0.2],
  [0x345f68, "217 HII", "superb", 798, 550, 0.55, 8],
].map(([colour, plate, kind, x, z, a, gap]) => [colour, plate, kind, ...worldAt(x, z), a, gap]);
function vehicle([colour, plate, kind]) {
  const spec = Object.hasOwn(fleet, kind) ? fleet[kind] : Object.hasOwn(dealerFleet, kind) ? dealerFleet[kind] : null;
  if (!spec) return blenderCar(colour, plate, "e36");
  if (spec.diesel && colour === 0x69374a) colour = 0x85898d; // Previous dealer paint.
  const car = spec.bike ? twoWheeler(colour, plate, kind, spec) : blenderCar(colour, plate, kind);
  car.userData.look = [colour, plate, kind];
  car.userData.kit = spec;
  return car;
}
function placeFleet(mine, byPlate) {
  for (const [colour, plate, kind, x, z, a, gap] of fleetSpots) {
    if (plate === mine) continue;
    const spec = fleet[kind];
    parkCar(byPlate.get(plate) || vehicle([colour, plate, kind]), ...clearSpot(x, z, gap ?? (spec.bike ? 4.4 : 5.4), spec.bike ? 1.2 : 2.6), a);
  }
}
function plateMesh(parent, plate, y, z, turn, w = 0.5, h = 0.11) {
  const map = canvasTexture(256, 56, (g) => {
    g.fillStyle = "#f4f3ec";
    g.fillRect(0, 0, 256, 56);
    g.fillStyle = "#1f4f9c";
    g.fillRect(0, 0, 24, 56);
    g.fillStyle = "#17181a";
    g.font = "700 45px Arial";
    g.textAlign = "center";
    g.fillText(plate, 140, 45, 215);
  });
  model(parent, new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, roughness: 0.5 }), 0, y, z).rotation.y = turn;
}
function blenderWheels(car, { W, wheel: R, axles, rim, track }, paint) {
  return axles.flatMap((z) => [-1, 1].map((f) => {
    const steer = new T.Group(), wheel = new T.Group();
    steer.position.set(track?.[f < 0 ? 0 : 1] ?? f * (W - 0.125), R, z);
    car.add(steer);
    steer.add(wheel);
    wheel.scale.setScalar(R / 0.31);
    modelledBody(wheel, rim, paint);
    if (f < 0) wheel.children.forEach((m) => (m.rotation.y = pi));
    return { steer: z < 0 ? steer : null, wheel };
  }));
}
function blenderCar(colour, plate, kind) {
  // Every car: a body and wheels from tools/make_cars.py around the shared interior, driver and number plates.
  const { at } = carBodies[kind], { L, W, wheel: R, axles, low, roof, glass, dash, plates } = at, P = carParts;
  const car = new T.Group(), shell = new T.Group();
  car.add(shell);
  scene.add(car);
  const basePaint = at.importMaterials?.paint;
  const paint = carGloss(new T.MeshPhysicalMaterial({
    color: colour, roughness: basePaint?.roughness ?? 0.34, metalness: basePaint?.metalness ?? 0.42,
    clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25,
  }), "paint");
  const front = dash + 0.72, blind = kind === "van" || kind === "vito", rear = blind ? null : Math.min(front + 0.8, glass[3] - 0.24);
  const room = { belt: at.belt - 0.03, roof: roof - 0.035, dash, front, rear, back: blind ? 0.1 : Math.min(rear + 0.55, glass[2] - 0.2), w: W * 0.75 };
  if (at.originalCabin) {
    detailMaterials();
    room.wheelZ = Math.min(dash + 0.36, front - 0.32);
  } else {
    carInterior(shell, room);
    if (blind) model(shell, cube, P.trim, 0, (at.belt + roof) / 2, front + 0.3, W * 1.62, roof - at.belt - 0.1, 0.03);
    model(shell, cube, P.dark, 0, low + 0.19, 0, W * 1.3, 0.32, L * 1.75);
    model(shell, cube, P.dark, 0, low + 0.06, 0, W * 1.76, 0.08, axles[1] - axles[0] - 2 * at.arch);
    for (const f of [-1, 1]) for (const z of axles) wheelArch(shell, f * (W - 0.17), R, z, at.arch);
    compact(shell);
  }
  modelledBody(shell, kind, paint);
  if (!at.originalCabin) {
    plateMesh(shell, plate, ...plates[0], pi);
    plateMesh(shell, plate, ...plates[1], 0);
  }
  const wheels = blenderWheels(car, at, paint), rim = steeringWheel(shell, room), mount = rim.parent;
  if (at.originalCabin) {
    mount.visible = false;
    if (at.steering) mount.position.fromArray(at.steering);
  }
  const [seatX, seatY, seatZ] = at.driverSeat ?? [mount.position.x, room.roof - 0.89, front - 0.1];
  const seat = { x: seatX, y: seatY, z: seatZ, wheel: [mount.position.y, mount.position.z], rim: 0.175, tilt: mount.rotation.x };
  contact(car, W * 2.5, L * 2.2, 0.85);
  const outlet = at.pipe && new T.Vector3(...at.pipe);
  car.userData = { wheels, shell, outlet, rim, seat, size: at, look: [colour, plate], driver: carDriver(shell, seat, plate.charCodeAt(1) + plate.length) };
  return car;
}
let bikePaint;
function twoWheeler(colour, plate, kind, k) {
  const bike = new T.Group(), shell = new T.Group(), P = carParts, R = k.wheel, half = k.base / 2, moto = kind === "moto";
  bike.add(shell);
  scene.add(bike);
  bikePaint ??= new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const c = colour, body = sculpt(kind + colour, 0.019, () => moto ? [
    [c, [0, 0.86, -0.24], [0, 0.8, 0.06], 0.155, 0.11, 0.05, 1, 0.8],
    [0x17181a, [0, 0.79, 0.12], [0, 0.8, 0.42], 0.075, 0.09, 0.03, 1, 1.35],
    [c, [0, 0.8, 0.48], [0, 0.88, 0.74], 0.08, 0.035, 0.04, 1, 1.2],
    [c, [0, 0.58, -0.2], [0, 0.48, 0.12], 0.06, 0.05, 0.02, 1, 2.1],
    [0x3c4044, [0, 0.42, -0.08], [0, 0.44, 0.14], 0.12, 0.12, 0.03, 1, 1.1],
  ] : [
    [c, [0, 0.44, 0.34], [0, 0.62, 0.52], 0.15, 0.13, 0.08, 1.2, 0.95],
    [c, [0, 0.62, 0.2], [0, 0.66, 0.62], 0.1, 0.09, 0.06, 1, 1.25],
    [0x2a1c15, [0, 0.77, 0.14], [0, 0.78, 0.56], 0.065, 0.065, 0.03, 1, 1.9],
    [c, [0, 0.28, -0.26], [0, 0.28, 0.24], 0.05, 0.05, 0.04, 1, 3.2],
    [c, [0, 0.32, -0.33], [0, 0.92, -0.44], 0.05, 0.05, 0.05, 1, 3.4],
    [c, [0, 0.98, -0.45], [0, 1.0, -0.48], 0.085, 0.08, 0.04, 1, 1.2],
  ]);
  if (moto) {
    for (const f of [-1, 1]) {
      bone(shell, P.trim, [f * 0.075, 0.45, 0.1], [f * 0.085, R, half], 0.022);
      bone(shell, P.trim, [f * 0.09, 0.78, 0.36], [f * 0.09, R + 0.03, half - 0.02], 0.02);
      bone(shell, P.trim, [f * 0.03, 0.93, -0.42], [f * 0.1, 0.5, -0.12], 0.02);
      bone(shell, P.chrome, [f * 0.12, 0.36, 0.2], [f * 0.24, 0.36, 0.2], 0.014);
      for (const y of [0, 1, 2, 3]) model(shell, rounded(0.14, 0.012, 0.18, 0.005), P.alloy, 0, 0.52 + y * 0.03, -0.03);
    }
    bone(shell, P.chrome, [0.1, 0.52, -0.16], [0.13, 0.3, -0.1], 0.024);
    bone(shell, P.chrome, [0.13, 0.3, -0.1], [0.15, 0.32, 0.32], 0.026);
    bone(shell, P.chrome, [0.15, 0.32, 0.32], [0.17, 0.44, 0.78], 0.046);
  } else {
    bone(shell, P.trim, [0.1, 0.3, 0.3], [0.13, 0.34, 0.8], 0.04);
    bone(shell, P.chrome, [-0.14, 0.86, 0.7], [0.14, 0.86, 0.7], 0.012);
    for (const f of [-1, 1]) bone(shell, P.chrome, [f * 0.14, 0.86, 0.7], [f * 0.1, 0.72, 0.6], 0.012);
  }
  model(shell, rounded(0.13, 0.06, 0.03, 0.02), P.red, 0, moto ? 0.86 : 0.68, moto ? 0.78 : 0.72);
  compact(shell);
  flesh(shell, body).material = bikePaint;
  plateMesh(shell, plate, moto ? 0.68 : 0.52, half + (moto ? 0.12 : 0.1), 0, 0.2, 0.09);
  // Everything that turns with the handlebar hangs on the front steering group.
  const wheels = [-1, 1].map((end) => {
    const steer = new T.Group(), rear = end > 0;
    steer.position.set(0, R, end * half);
    bike.add(steer);
    const wheel = new T.Group();
    steer.add(wheel);
    model(wheel, new T.TorusGeometry(R - 0.052, 0.054, 12, 40), P.tyre, 0, 0, 0).rotation.y = pi / 2;
    model(wheel, new T.TorusGeometry(R - 0.105, 0.014, 8, 32), P.alloy, 0, 0, 0).rotation.y = pi / 2;
    for (let i = 0; i < 5; i++) bone(wheel, P.alloy, [0, 0, 0], [0, sin(i * 1.2566) * (R - 0.1), cos(i * 1.2566) * (R - 0.1)], 0.014);
    model(wheel, trunk, P.dark, 0.05, 0, 0, R * 0.45, 0.008, R * 0.45).rotation.z = pi / 2;
    model(wheel, trunk, P.alloy, 0, 0, 0, 0.035, 0.15, 0.035).rotation.z = pi / 2;
    compact(wheel);
    const gear = new T.Group();
    steer.add(gear);
    const guard = new T.TorusGeometry(R + 0.025, 0.05, 6, 20, 1.7);
    const g = model(gear, guard, mat(colour), 0, 0, 0);
    g.rotation.set(0, pi / 2, 0);
    g.geometry.rotateZ(rear ? 1.5 : 0.75);
    if (rear) g.geometry.rotateY(pi);
    if (!rear) {
      const [hx, hy, hz] = k.hands, at = (y, z) => [y - R, z + half];
      const headY = hy - 0.05, headZ = hz - 0.1;
      for (const f of moto ? [-1, 1] : [1]) bone(gear, P.chrome, [f * 0.085, 0, 0], [f * (moto ? 0.085 : 0.03), ...at(headY, headZ)], 0.022);
      for (const f of [-1, 1]) {
        bone(gear, P.chrome, [0, ...at(headY, headZ)], [f * hx * 0.6, ...at(hy, hz - 0.05)], 0.013);
        bone(gear, P.dark, [f * hx * 0.6, ...at(hy, hz - 0.05)], [f * (hx + 0.06), ...at(hy, hz + 0.02)], 0.018);
        bone(gear, P.chrome, [f * hx * 0.7, ...at(hy, hz)], [f * hx * 0.85, ...at(hy + 0.17, hz - 0.03)], 0.006);
        model(gear, round, P.chrome, f * hx * 0.87, ...at(hy + 0.2, hz - 0.03), 0.06, 0.045, 0.012);
      }
      const lampAt = at(headY - (moto ? 0.06 : -0.03), headZ - (moto ? 0.1 : 0.11));
      model(gear, round, P.trim, 0, lampAt[0], lampAt[1] + 0.02, 0.1, 0.1, 0.08);
      model(gear, round, P.lamp, 0, lampAt[0], lampAt[1] - 0.045, 0.082, 0.082, 0.03);
    }
    compact(gear);
    return { steer: rear ? null : steer, wheel };
  });
  // Pivot body and axles together while the contact shadow stays on the road.
  const frame = new T.Group();
  frame.add(...bike.children);
  bike.add(frame);
  contact(bike, 0.75, 2.1, 0.7);
  bike.userData = { wheels, shell, frame };
  return bike;
}

// ---- The rider ----
const saddles = {
  horse: { seat: [1.62, 0.04], feet: [0.33, 0.93, -0.08], hands: [0.09, 1.72, -0.4], lean: 0.03, splay: 0.2 },
  shopScooter: { seat: [1.1, 0.2], feet: [0.17, 0.39, -0.25], hands: [0.35, 1.25, -0.57], lean: 0.12 },
  cycle: { seat: [1.12, 0.17], hands: [0.35, 1.26, -0.56], lean: 0.5 },
};
function rideKit() {
  if (craft) return craft.kind === "boat" ? craftSeat : null;
  if (s.car) return myCar.userData.kit?.bike ? myCar.userData.kit : null;
  return s.foot ? null : ridingScooter() ? saddles.shopScooter : s.ride ? saddles.horse : saddles.cycle;
}
function reachFor(root, joint, a, b, bend, target) {
  // Two bones towards a target in the figure's own space. bend is the way the joint folds.
  const [dx, dy, dz] = target.map((v, i) => v - root[i]);
  const D = Math.min(a + b - 0.004, Math.hypot(dx, dy, dz)), k = Math.acos(Math.max(-1, Math.min(1, (D * D - a * a - b * b) / (2 * a * b)))) * bend;
  const long = a + b * cos(k), out = Math.asin(Math.max(-1, Math.min(1, dx / long)));
  joint[0].rotation.z = out;
  joint[0].rotation.x = Math.atan2(dz, dy) - Math.atan2(-b * sin(k), -long * cos(out));
  joint[1].rotation.x = k;
}
function seatHero(kit) {
  // Hips on the seat, feet on pedals, pegs or stirrups, hands on the bars or reins.
  const bounce = kit === saddles.horse ? Math.abs(sin(spin)) * Math.min(1, Math.abs(velocity) / 8) * 0.07 : 0;
  const lift = kit.bike || kit === saddles.shopScooter ? wheelie.angle : 0;
  const lean = kit.lean + lift * .55, [sy, sz] = kit.seat, c = cos(lean), n = sin(lean);
  hero.rotation.x = -lean;
  hero.position.set(0, sy + bounce - 0.94 * c, sz + 0.94 * n);
  const own = ([x, y, z]) => {
    const u = y - hero.position.y, v = z - hero.position.z;
    return [x, u * c - v * n, u * n + v * c];
  };
  heroHead.rotation.x = lean * 0.85 - lift * .8;
  for (const { f, leg, shin, arm, fore } of hero.userData.limbs) {
    const foot = kit === saddles.cycle ? [0.12, 0.56 + cos(spin) * f * 0.19, sin(spin) * f * 0.19] : [kit.feet[0], kit.feet[1] + 0.07, kit.feet[2]];
    reachFor([f * 0.093, 0.94, 0], [leg, shin], 0.42, 0.42, -1, own([f * foot[0], foot[1], foot[2]]));
    reachFor([f * 0.212, 1.4, 0], [arm, fore], 0.28, 0.3, 1, own([f * kit.hands[0], kit.hands[1], kit.hands[2]]));
  }
}
