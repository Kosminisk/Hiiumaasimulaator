// Shared car details: interior, driver, panel gaps, bumpers and wheels. The bodies are in car.js and fleet.js.
let clearGlass, cabinTone;
function detailMaterials() {
  // Tinted but see-through, so that seats and driver show behind the reflections.
  clearGlass ??= new T.MeshPhysicalMaterial({ color: 0x1a2629, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.5, envMapIntensity: 1.5, depthWrite: false, side: T.DoubleSide });
  cabinTone ??= { cloth: new T.MeshStandardMaterial({ color: 0x34363b, roughness: 0.95 }), plastic: new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.75 }), lens: new T.MeshPhysicalMaterial({ color: 0x6f838c, roughness: 0.02, transparent: true, opacity: 0.13, envMapIntensity: 1.6, depthWrite: false }) };
}
const bodyShapes = new Map();
function modelledBody(shell, kind, paint) {
  // A body from Blender (tools/make_cars.py). Cars of one kind share their geometry.
  if (!bodyShapes.has(kind)) {
    const parts = {};
    for (const [name, [verts, count, text]] of Object.entries(carBodies[kind])) {
      const raw = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer, geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(Float32Array.from(new Int16Array(raw, 0, verts * 3), (n) => n / 8000), 3));
      geo.setAttribute("normal", new T.BufferAttribute(Float32Array.from(new Int8Array(raw, verts * 6, verts * 3), (n) => n / 120), 3));
      geo.setIndex(new T.BufferAttribute(new Uint16Array(raw, verts * 9 + (verts % 2), count), 1));
      parts[name] = geo;
    }
    bodyShapes.set(kind, parts);
  }
  detailMaterials();
  const looks = { ...carParts, paint, steel: carParts.chrome, glass: clearGlass, lens: cabinTone.lens };
  for (const [name, geo] of Object.entries(bodyShapes.get(kind))) {
    const m = model(shell, geo, looks[name], 0, 0, 0);
    m.castShadow = name !== "glass" && name !== "lens";
    m.receiveShadow = true;
  }
}
function carInterior(shell, c) {
  // c: belt and roof height, dash, front and rear seat positions, half width; rear is null for two seats.
  detailMaterials();
  const { cloth, plastic } = cabinTone, lift = Math.max(0, (c.roof - c.belt - 0.4) * 0.5), at = c.belt + lift;
  model(shell, cube, plastic, 0, c.belt + 0.02, (c.dash + c.back) / 2, c.w * 2, 0.012, c.back - c.dash);
  model(shell, rounded(c.w * 1.96, 0.13, 0.3, 0.05), plastic, 0, c.belt + 0.035, c.dash + 0.06);
  model(shell, rounded(0.32, 0.09, 0.16, 0.035), plastic, -c.w * 0.5, c.belt + 0.1, c.dash + 0.1);
  model(shell, rounded(0.2, 0.07, 0.03, 0.015), carParts.dark, 0, c.belt + 0.09, c.dash + 0.2);
  c.wheelZ = Math.min(c.dash + 0.36, c.front - 0.32);
  const wheel = model(shell, new T.TorusGeometry(0.175, 0.016, 8, 26), carParts.dark, -c.w * 0.5, at + 0.045, c.wheelZ);
  wheel.rotation.x = -0.45;
  model(wheel, cube, plastic, 0, 0, 0, 0.35, 0.032, 0.025);
  model(wheel, cube, plastic, 0, -0.09, 0, 0.04, 0.17, 0.025);
  model(wheel, round, carParts.dark, 0, 0, 0, 0.078, 0.052, 0.035);
  bone(shell, plastic, [-c.w * 0.5, at + 0.045, c.wheelZ], [-c.w * 0.5, c.belt + 0.055, c.dash + 0.12], 0.03);
  for (const z of c.rear ? [c.front, c.rear] : [c.front])
    for (const f of [-1, 1]) {
      const back = model(shell, rounded(0.44, 0.34 + lift, 0.09, 0.09), cloth, f * c.w * 0.5, c.belt + 0.06 + lift / 2, z + 0.06);
      back.rotation.x = 0.16;
      const rest = model(shell, rounded(0.23, 0.13, 0.07, 0.05), cloth, f * c.w * 0.5, at + 0.31, z + 0.12);
      rest.rotation.x = 0.12;
      for (const e of [-0.05, 0.05]) bone(shell, carParts.chrome, [f * c.w * 0.5 + e, at + 0.2, z + 0.1], [f * c.w * 0.5 + e, at + 0.27, z + 0.11], 0.006);
    }
  if (c.roof - c.belt < 0.75) model(shell, rounded(0.2, 0.05, 0.025, 0.02), plastic, 0, c.roof - 0.1, c.dash + 0.52);
}
function carDriver(shell, c, look = 0) {
  // Head, shoulders and arms on the wheel. Hidden while the car is parked.
  const coat = [0x33506b, 0x6b3a32, 0x4a5a3c, 0x2b2f36][look % 4], hair = [0x3a2a1e, 0x8a6a3f, 0x1d1a18, 0x9a9590][(look * 3) % 4], tan = 0xd09a78;
  const g = new T.Group(), lift = Math.max(0, (c.roof - c.belt - 0.4) * 0.5);
  shell.add(g);
  g.position.set(-c.w * 0.5, c.belt + lift, c.front - 0.05);
  const far = c.wheelZ + 0.02 - g.position.z, torso = Math.max(0.16, lift);
  flesh(g, sculpt("driver" + coat + hair + far.toFixed(2) + ":" + torso.toFixed(2), 0.017, () => [
    [coat, [-0.16, 0.04, 0], [0.16, 0.04, 0], 0.075, 0.075, 0.05],
    [coat, [0, 0, 0], [0, -torso, -0.01], 0.15, 0.16, 0.05, 0.8, 1.15],
    [tan, [0, 0.09, 0], [0, 0.16, -0.01], 0.048, 0.048, 0.03],
    [tan, [0, 0.21, -0.015], [0, 0.25, -0.01], 0.07, 0.078, 0.03, 1.15],
    [hair, [0, 0.285, 0.012], [0, 0.235, 0.05], 0.079, 0.072, 0.01, 1.1],
    [tan, [0, 0.215, -0.09], [0, 0.2, -0.1], 0.014, 0.016, 0.02],
    ...[-1, 1].flatMap((f) => [
      [coat, [f * 0.19, 0.02, 0], [f * 0.22, -0.13, far * 0.5], 0.055, 0.045, 0.04],
      [coat, [f * 0.22, -0.13, far * 0.5], [f * 0.15, 0.03, far * 0.95], 0.043, 0.034, 0.03],
      [tan, [f * 0.15, 0.03, far * 0.95], [f * 0.145, 0.06, far], 0.032, 0.03, 0.02],
    ]),
  ]));
  g.visible = false;
  return g;
}
function showDrivers() {
  const show = (car, on) => car.userData.driver && (car.userData.driver.visible = on);
  for (const car of parked) show(car, false);
  for (const t of traffic) show(t.car, true);
  for (const cop of cops) show(cop.car, cop.on);
  if (myCar) show(myCar, s.car);
}
function seam(shell, points, wide = 0.009, material = carParts.dark, up = 0.004) {
  // A thin dark gap between two panels, laid along the surface.
  patchMesh(shell, material, 1, points.length - 1, (u, v) => {
    const i = Math.round(v * (points.length - 1)), [x, y, z] = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, o = (u - 0.5) * wide;
    return [x + (dz / L) * o, y + up, z - (dx / L) * o];
  });
}
function wheelArch(shell, x, R, z, arch) {
  // Dark liner, so the wheel sits in a real hollow.
  const g = new T.CylinderGeometry(arch, arch, 0.3, 20, 1, true, 0, pi);
  const m = model(shell, g, carParts.dark, x, R, z);
  m.rotation.set(0, 0, pi / 2);
}
function alloyWheel(parent, R, f, wide = 0.105, spokes = 7, tone) {
  // Deep rim, tapered spokes, ventilated disc with a caliper, and a tyre with grooves.
  const P = carParts, wheel = new T.Group(), alloy = tone || P.alloy;
  parent.add(wheel);
  const lathe = (list, material, n = 36) => (model(wheel, new T.LatheGeometry(list.map(([r, y]) => new T.Vector2(r * R, y * wide)), n), material, 0, 0, 0).rotation.z = pi / 2);
  lathe([[0.66, -0.95], [0.72, -1.04], [0.9, -1.06], [0.965, -0.9], [0.99, -0.72], [0.99, -0.42], [0.965, -0.4], [0.965, -0.34], [0.995, -0.32], [1, 0], [0.995, 0.32], [0.965, 0.34], [0.965, 0.4], [0.99, 0.42], [0.99, 0.72], [0.965, 0.9], [0.9, 1.06], [0.72, 1.04], [0.66, 0.95]], P.tyre);
  lathe([[0.56, -0.7], [0.6, 0.3], [0.67, 0.92], [0.705, 0.98], [0.69, 1.02], [0.655, 0.99], [0.63, 0.6]].map(([r, y]) => [r, -y * f]), alloy);
  const plate = (r, x, d, material) => (model(wheel, trunk, material, f * x, 0, 0, r * R, d, r * R).rotation.z = pi / 2);
  plate(0.57, -0.03, 0.02, P.dark);
  plate(0.46, 0.012, 0.018, P.chrome);
  plate(0.2, 0.03, 0.03, P.dark);
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * pi * 2, geo = new T.CylinderGeometry(0.036 * R * 3, 0.052 * R * 3, R * 0.52, 5, 1);
    const spoke = model(wheel, geo, alloy, f * wide * 0.74, cos(a) * R * 0.4, sin(a) * R * 0.4, 0.4, 1, 1);
    spoke.rotation.x = a;
  }
  plate(0.17, wide * 0.74, 0.035, alloy);
  plate(0.09, wide * 0.93, 0.012, P.trim);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * pi * 2 + 0.3;
    model(wheel, trunk, P.dark, f * wide * 0.9, cos(a) * R * 0.13, sin(a) * R * 0.13, 0.008, 0.012, 0.008).rotation.z = pi / 2;
  }
  compact(wheel);
  wheel.children.forEach((m) => m.isMesh && (m.material.side = T.DoubleSide));
  return wheel;
}
