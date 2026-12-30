// Every other vehicle: sedan, hatchback, van, pickup, scooter and motorcycle.
// A vehicle is saved as [colour, plate, kind]; without a kind it is the BMW from car.js.
// top: speed limit in m/s, pull: acceleration, base: wheelbase, tone: engine note.
const dealerFleet = {
  e36: { name: "BMW E36", top: 36, pull: 5.2, base: 2.7, tone: 1, wheel: .315, roof: 1.37 },
  e46: { name: "BMW E46", top: 41, pull: 6.4, base: 2.725, tone: 1.04, wheel: .318, roof: 1.37 },
  e60: { name: "BMW E60", top: 45, pull: 7.1, base: 2.888, tone: .92, wheel: .339, roof: 1.47 },
  e92: { name: "BMW E92", top: 48, pull: 8.3, base: 2.76, tone: 1.14, wheel: .329, roof: 1.395 },
  omega: {
    name: "Opel Omega", top: 35, pull: 5.1, base: 2.73, tone: .84, wheel: .316,
    L: 2.395, W: .893, belt: .92, nose: .763, tail: .918, roof: 1.455,
    axles: [-1.4, 1.33], cab: [-1.07, -.35, .968, 1.71],
    glass: [[.067, .453], [.495, .793], [.825, .933]],
  },
  passat: {
    name: "Volkswagen Passat 1.9 TDI", diesel: true, top: 37, pull: 5.5, base: 2.703, tone: .77, wheel: .314,
    L: 2.345, W: .875, belt: .95, nose: .798, tail: .96, roof: 1.5,
    axles: [-1.39, 1.313], cab: [-1.195, -.48, 1.82, 2.165],
    glass: [[.064, .397], [.44, .727], [.759, .95]],
  },
};
const fleet = {
  sedan: { name: "Žiguli", top: 31, pull: 6.4, base: 2.42, tone: 0.85, wheel: 0.29, L: 2.02, W: 0.8, belt: 0.86, nose: 0.8, tail: 0.84, roof: 1.4, axles: [-1.24, 1.18], cab: [-0.72, -0.3, 0.86, 1.22], glass: [[0.06, 0.4], [0.45, 0.76], [0.81, 0.94]], square: 1 },
  hatch: { name: "Väikeauto", top: 33, pull: 7.2, base: 2.36, tone: 1.1, wheel: 0.28, L: 1.78, W: 0.81, belt: 0.9, nose: 0.72, tail: 0.9, roof: 1.45, axles: [-1.14, 1.2], cab: [-1.02, -0.3, 1.2, 1.62], glass: [[0.1, 0.5], [0.55, 0.86]] },
  van: { name: "Kaubik", top: 30, pull: 5.6, base: 2.95, tone: 0.65, wheel: 0.33, L: 2.38, W: 0.92, belt: 1.05, nose: 0.9, tail: 1.05, roof: 2.02, axles: [-1.5, 1.42], cab: [-1.72, -0.98, 2.24, 2.36], glass: [[0.06, 0.27]], blind: true },
  pickup: { name: "Pikap", top: 34, pull: 7.6, base: 3.05, tone: 0.7, wheel: 0.37, L: 2.55, W: 0.93, belt: 1.08, nose: 1.0, tail: 1.06, roof: 1.76, axles: [-1.58, 1.46], cab: [-0.92, -0.32, 0.6, 0.82], glass: [[0.08, 0.48], [0.54, 0.88]], bed: true, grip: 1.35 },
  scooter: { name: "Roller", top: 17, pull: 5, base: 1.28, tone: 1.9, wheel: 0.22, bike: true, seat: [0.87, 0.3], feet: [0.13, 0.33, -0.12], hands: [0.3, 1.05, -0.36], lean: 0.02 },
  moto: { name: "Mootorratas", top: 25, pull: 4.2, base: 1.45, tone: 1.35, wheel: 0.31, bike: true, seat: [0.9, 0.24], feet: [0.17, 0.41, 0.2], hands: [0.32, 1.04, -0.42], lean: 0.3 },
};
// Colour, plate, kind, wanted place and heading. Free ones have the key in and bring no police.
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
].map(([colour, plate, kind, x, z, a]) => [colour, plate, kind, ...worldAt(x, z), a]);
function vehicle([colour, plate, kind]) {
  const spec = Object.hasOwn(fleet, kind) ? fleet[kind] : Object.hasOwn(dealerFleet, kind) ? dealerFleet[kind] : null;
  if (!spec) return e36(colour, plate);
  if (spec.diesel && colour === 0x69374a) colour = 0x85898d; // Previous dealer paint.
  const build = { e36, e46: coupe46, e60: sedan60, e92: coupe92 }[kind];
  const car = build ? build(colour, plate) : spec.bike ? twoWheeler(colour, plate, kind, spec) : plainCar(colour, plate, spec);
  car.userData.look = [colour, plate, kind];
  car.userData.kit = spec;
  return car;
}
function placeFleet(mine, byPlate) {
  for (const [colour, plate, kind, x, z, a] of fleetSpots) {
    if (plate === mine) continue;
    const spec = fleet[kind];
    parkCar(byPlate.get(plate) || vehicle([colour, plate, kind]), ...clearSpot(x, z, spec.bike ? 4.4 : 5.4, spec.bike ? 1.2 : 2.6), a);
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
function plainWheel(parent, R, f, wide = 0.1) {
  // Steel rim with a ring of holes and a hub cap.
  const P = carParts, wheel = new T.Group();
  parent.add(wheel);
  const tyre = new T.LatheGeometry([[0.62, -1], [0.92, -1.02], [0.99, -0.7], [1, 0], [0.99, 0.7], [0.92, 1.02], [0.62, 1]].map(([r, y]) => new T.Vector2(r * R, y * wide)), 28);
  model(wheel, tyre, P.tyre, 0, 0, 0).rotation.z = pi / 2;
  model(wheel, trunk, P.alloy, f * wide * 0.35, 0, 0, R * 0.66, wide, R * 0.66).rotation.z = pi / 2;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * pi * 2;
    model(wheel, trunk, P.dark, f * wide * 0.86, sin(a) * R * 0.46, cos(a) * R * 0.46, R * 0.09, 0.01, R * 0.09).rotation.z = pi / 2;
  }
  model(wheel, round, P.chrome, f * wide * 0.88, 0, 0, 0.02, R * 0.24, R * 0.24);
  compact(wheel);
  return wheel;
}
function plainCar(colour, plate, k) {
  const car = new T.Group(), shell = new T.Group(), P = carParts;
  car.add(shell);
  scene.add(car);
  const paint = new T.MeshPhysicalMaterial({ color: colour, roughness: 0.38, metalness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1 });
  detailMaterials();
  const mix = (a, b, t) => a + (b - a) * t, { L, W, belt, wheel: R, axles, cab } = k, arch = R + 0.07, sill = R * 0.72;
  const soft = k.square ? 0.05 : 0.13;
  const wide = (z) => W - soft * smooth(L * 0.62, L, -z) - soft * 0.7 * smooth(L * 0.68, L, z);
  // The bonnet and boot curve down over the last few centimetres instead of ending in a sharp edge.
  const roll = k.square ? 0.025 : k.blind || k.bed ? 0.05 : 0.075;
  const deck = (z) => mix(mix(k.nose, belt, smooth(-L, cab[0], z)), k.tail, smooth(cab[3] - 0.1, L, z)) - (k.bed && z > 0 ? 0 : roll * smooth(L - 0.32, L, Math.abs(z)) ** 2);
  const under = (z) => axles.reduce((y, a) => (Math.abs(z - a) < arch ? Math.max(y, R + Math.sqrt(arch * arch - (z - a) ** 2)) : y), sill);
  const flank = (z, y) => {
    const t = Math.max(0, (y - sill) / (belt - sill));
    const flare = axles.reduce((n, a) => n + (k.bed ? 0.045 : 0.02) * Math.exp(-(((z - a) / (arch * 1.05)) ** 2)), 0);
    return wide(z) * (0.95 + 0.05 * smooth(0, 0.4, t) - 0.035 * smooth(0.75, 1, t) + 0.008 * Math.exp(-(((t - 0.72) / 0.05) ** 2))) + flare * (1 - t * 0.6);
  };
  const stations = Array.from({ length: 49 }, (_, i) => -L + (i / 48) * L * 2);
  for (const a of axles) for (let i = 0; i <= 14; i++) stations.push(a - arch * cos((i / 14) * pi));
  stations.sort((a, b) => a - b);
  const count = stations.length - 1, zAt = (u) => stations[Math.round(u * count)];
  for (const f of [-1, 1])
    patchMesh(shell, paint, count, 10, (u, v) => {
      const z = zAt(u), hi = deck(z) - 0.03, y = Math.max(mix(sill, hi, v), Math.min(under(z), hi));
      return [f * flank(z, y), y, z];
    });
  // Bonnet and boot, or the open bed of the pickup.
  patchMesh(shell, paint, count, 20, (u, v) => {
    const z = zAt(u), x = v * 2 - 1, a = Math.abs(x);
    const y = deck(z) - 0.03 + 0.03 * Math.sqrt(Math.max(0, 1 - a ** 6)) + (1 - a * a) * 0.022;
    return [x * flank(z, deck(z)), k.bed && z > cab[3] + 0.06 && z < L - 0.09 && a < 0.88 ? 0.74 : y, z];
  });
  if (k.bed) {
    model(shell, cube, P.dark, 0, 0.75, (cab[3] + L) / 2, W * 1.66, 0.03, L - cab[3] - 0.2);
    for (const f of [-1, 1]) bone(shell, P.trim, [f * 0.68, belt, cab[3] + 0.12], [f * 0.52, k.roof - 0.05, cab[3] + 0.1], 0.03);
    bone(shell, P.trim, [-0.52, k.roof - 0.05, cab[3] + 0.1], [0.52, k.roof - 0.05, cab[3] + 0.1], 0.03);
  }
  for (const end of [-1, 1]) {
    patchMesh(shell, paint, 14, 6, (u, v) => {
      const x = u * 2 - 1, z = end * L, y = mix(sill + 0.04, deck(z) - 0.03 + 0.03 * Math.sqrt(1 - x ** 6) + (1 - x * x) * 0.022, v);
      return [x * flank(z, Math.min(y, deck(z) - 0.03)), y, z + end * ((1 - x * x) * 0.06 + (k.square ? 0.012 : 0.045) * sin(v * pi))];
    });
    // Bumper: a chrome or black bar on older shapes, a painted one that wraps the corners on the hatchback.
    const wrapBar = (y0, y1, out, material) => patchMesh(shell, material, 30, 6, (u, v) => {
      const q = (u * 2 - 1) * 1.2, turn = Math.max(0, Math.abs(q) - 1), x = Math.max(-1, Math.min(1, q)), swell = out * (0.35 + 0.65 * sin(v * pi));
      const z = end * (L - turn * 1.5), y = mix(y0, y1, v);
      return [x * (flank(z, y) + swell), y, z + end * ((1 - x * x) * 0.06 + swell) * (turn ? 0.7 : 1)];
    });
    const low = sill + 0.02;
    wrapBar(low, low + 0.27, k.square ? 0.05 : 0.075, k.square || k.bed ? P.chrome : k.blind ? P.trim : paint);
    if (!k.square) wrapBar(low + 0.1, low + 0.16, 0.088, P.trim);
    if (end < 0) {
      model(shell, rounded(W * 0.95, 0.075, 0.03, 0.025), P.dark, 0, low + 0.045, -L - 0.115);
      if (!k.square) for (const f of [-1, 1]) {
        model(shell, rounded(0.17, 0.08, 0.03, 0.035), P.dark, f * W * 0.72, low + 0.055, -L - 0.095);
        model(shell, round, P.lamp, f * W * 0.72, low + 0.055, -L - 0.115, 0.036, 0.036, 0.014);
      }
    }
  }
  model(shell, cube, P.dark, 0, sill + 0.2, 0, W * 1.35, 0.34, L * 1.86);
  // Cabin: side line t runs front to back, h from belt to roof.
  const side = (f, t, h, out = 0) => {
    const z = mix(mix(cab[0], cab[3], t), mix(cab[1], cab[2], t), h), low = flank(mix(cab[0], cab[3], t), belt) - 0.05;
    return [f * (mix(low, low * (k.blind ? 0.93 : 0.8), h) + 0.025 * sin(h * pi) + out), mix(belt - 0.02, k.roof - 0.05, h), z];
  };
  const strip = (material, a, b, lo, hi, out) => {
    for (const f of [-1, 1]) patchMesh(shell, material, 8, 8, (u, v) => side(f, mix(a, b, u), mix(lo, hi, v), out));
  };
  // Painted pillars with real openings between them, then rubber and glass.
  let from = 0;
  for (const [a, b] of [...k.glass, [1, 1]]) {
    strip(paint, from, a, 0, 1, 0);
    from = b;
    if (a === 1) break;
    strip(paint, a, b, 0, 0.08, 0);
    strip(paint, a, b, 0.9, 1, 0);
    strip(P.trim, a - 0.014, a + 0.012, 0.05, 0.93, 0.005);
    strip(P.trim, b - 0.012, b + 0.014, 0.05, 0.93, 0.005);
    strip(k.square ? P.chrome : P.trim, a, b, 0.05, 0.1, 0.007);
    strip(P.trim, a, b, 0.88, 0.93, 0.005);
    strip(clearGlass, a, b, 0.08, 0.9, -0.004);
  }
  for (const [t, bow] of [[0, -0.1], [1, 0.07]]) {
    const pane = (material, edge, lo, hi, out, from = -edge) => patchMesh(shell, material, 14, 8, (u, v) => {
      const h = mix(lo, hi, v), [w, y, z] = side(1, t, h), x = mix(from, edge, u);
      return [x * w, y + out * 0.4, z + (bow + Math.sign(bow) * out) * (1 - x * x) + Math.sign(bow) * out];
    });
    if (t && k.blind) {
      // Two rear doors with small windows, hinges and a handle.
      pane(paint, 1, 0, 1, 0);
      for (const f of [-1, 1]) {
        model(shell, rounded(0.52, 0.5, 0.01, 0.05), P.trim, f * 0.37, 1.55, cab[3] + 0.055);
        model(shell, rounded(0.47, 0.45, 0.01, 0.04), P.glass, f * 0.37, 1.55, cab[3] + 0.063);
        model(shell, cube, P.trim, f * W * 0.84, 1.15, cab[3] + 0.05, 0.05, 0.09, 0.04);
      }
      model(shell, cube, P.dark, 0, 1.3, cab[3] + 0.062, 0.012, 1.15, 0.02);
      model(shell, rounded(0.05, 0.2, 0.03, 0.015), P.trim, 0.07, 1.2, cab[3] + 0.075);
      continue;
    }
    pane(paint, 1, 0, 1, 0, 0.9);
    pane(paint, -0.9, 0, 1, 0, -1);
    pane(paint, 0.9, 0, 0.06, 0);
    pane(paint, 0.9, 0.94, 1, 0);
    pane(P.trim, 0.92, 0.04, 0.09, 0.006);
    pane(P.trim, 0.92, 0.92, 0.96, 0.006);
    for (const f of [-1, 1]) pane(P.trim, f * 0.92, 0.05, 0.95, 0.006, f * 0.885);
    pane(clearGlass, 0.9, 0.06, 0.95, 0.002);
  }
  patchMesh(shell, paint, 14, 12, (u, v) => {
    const x = v * 2 - 1, [w, y, z] = side(1, u, 1);
    return [x * w, y + 0.05 * Math.sqrt(Math.max(0, 1 - x ** 4)) * Math.sqrt(sin(Math.max(0.02, Math.min(0.98, u)) * pi)), z + mix(-0.1, 0.07, u) * (1 - x * x)];
  });
  const room = { belt, roof: k.roof, dash: cab[0] + (k.blind ? 0.42 : 0.24), w: W * 0.8, back: k.blind ? 0.1 : cab[3] - 0.16 };
  // Keep the driver in the front window and the rear headrests under the roof.
  room.front = Math.min(room.dash + 0.82, side(1, k.glass[0][1], 0.6)[2] - 0.05);
  room.rear = k.blind || k.bed ? null : Math.min(room.front + 0.74, cab[2] - 0.16);
  carInterior(shell, room);
  if (k.blind) model(shell, cube, P.trim, 0, (belt + k.roof) / 2, room.front + 0.3, W * 1.62, k.roof - belt - 0.08, 0.03);
  const skinAt = (a, z) => [a * flank(z, deck(z)), deck(z) - 0.03 + 0.03 * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 6)) + (1 - a * a) * 0.022, z];
  const run = (n, fn) => Array.from({ length: n + 1 }, (_, i) => skinAt(...fn(i / n)));
  const hood = cab[0] - 0.05, boot = cab[3] + 0.09;
  seam(shell, run(16, (q) => [mix(-0.88, 0.88, q), -L + 0.13]));
  for (const f of [-1, 1]) {
    seam(shell, run(14, (q) => [f * 0.88, mix(-L + 0.13, hood, q)]));
    if (!k.bed && !k.blind && L - boot > 0.3) seam(shell, run(10, (q) => [f * 0.87, mix(boot, L - 0.03, q)]));
    bone(shell, P.trim, [f * W * 0.38 - 0.08, belt + 0.035, cab[0] - 0.12], [f * W * 0.38 + 0.3, belt + 0.075, cab[0] - 0.03], 0.008);
    for (const z of axles) {
      wheelArch(shell, f * (W - 0.17), R, z, arch - 0.004);
      // Rolled edge around the arch; the pickup wears wide black ones.
      const lip = model(shell, new T.TorusGeometry(arch, k.bed ? 0.035 : 0.014, 6, 24, pi), k.bed ? P.trim : paint, f * (flank(z, R + arch) - (k.bed ? 0.005 : 0.012)), R, z);
      lip.rotation.y = pi / 2;
    }
    patchMesh(shell, k.square ? P.chrome : P.trim, 20, 2, (u, v) => {
      const z = mix(axles[0] + arch + 0.03, axles[1] - arch - 0.03, u), y = sill + (belt - sill) * 0.42 + v * (k.square ? 0.02 : 0.055);
      return [f * (flank(z, y) + 0.01), y, z];
    });
    patchMesh(shell, P.trim, 20, 2, (u, v) => {
      const z = mix(axles[0] + arch, axles[1] - arch, u), y = sill - 0.02 + v * 0.07;
      return [f * (flank(z, y) + 0.012), y, z];
    });
    if (k.bed) model(shell, rounded(0.09, 0.05, 1.3, 0.02), P.chrome, f * (W + 0.03), sill - 0.02, -0.1);
  }
  let outlet;
  if (k.diesel) {
    outlet = new T.Vector3(-W * 0.6, sill - 0.035, L + 0.161);
    model(shell, trunk, P.chrome, outlet.x, outlet.y, outlet.z - 0.12, 0.039, 0.24, 0.039).rotation.x = pi / 2;
    model(shell, trunk, P.dark, outlet.x, outlet.y, outlet.z, 0.033, 0.004, 0.033).rotation.x = pi / 2;
  } else {
    const pipe = model(shell, trunk, P.chrome, -W * 0.6, sill + 0.02, L + 0.03, 0.028, 0.16, 0.028);
    pipe.rotation.x = pi / 2;
  }
  bone(shell, P.trim, [W * 0.75, belt, cab[0] - 0.1], [W * 0.72, belt + 0.62, cab[0] + 0.2], 0.005);
  for (const f of [-1, 1]) {
    const lampY = deck(-L) - 0.14, tailY = deck(L) - 0.18, x = W * 0.72;
    if (k.square) {
      model(shell, rounded(0.42, 0.19, 0.03, 0.03), P.chrome, f * (x - 0.06), lampY, -L - 0.035);
      for (const d of [-0.09, 0.09]) model(shell, round, P.lamp, f * (x - 0.06) + d, lampY, -L - 0.055, 0.075, 0.075, 0.025);
    } else {
      // Dark housing, chrome bowl and bulb behind a clear cover.
      const unit = new T.Group();
      shell.add(unit);
      // Follow the bowed nose so the inner bulb stays ahead of the paint.
      unit.position.set(f * (x - 0.095), lampY, -L - 0.08);
      unit.rotation.y = f * -0.15;
      model(unit, rounded(0.37, 0.2, 0.04, 0.07), P.dark, 0, 0, 0.012);
      model(unit, round, P.chrome, f * -0.05, 0, -0.012, 0.085, 0.085, 0.025);
      model(unit, round, P.lamp, f * -0.05, 0, -0.03, 0.05, 0.05, 0.018);
      model(unit, round, P.chrome, f * 0.09, 0, -0.012, 0.055, 0.055, 0.02);
      model(unit, rounded(0.37, 0.2, 0.012, 0.07), cabinTone.lens, 0, 0, -0.045);
    }
    model(shell, rounded(0.08, 0.14, 0.03, 0.02), P.amber, f * (W * 0.98 - (k.square ? 0.075 : 0.085)), lampY, -L + (k.square ? 0.005 : 0.02)).rotation.y = f * -0.6;
    const tailZ = L + (k.square ? 0.04 : k.blind || k.bed ? 0.05 : 0.07);
    model(shell, rounded(k.blind || k.bed ? 0.13 : 0.3, k.blind || k.bed ? 0.32 : 0.15, 0.03, 0.02), P.red, f * (W * (k.blind || k.bed ? 0.87 : 0.74)), tailY, tailZ).rotation.y = f * 0.12;
    // Indicator and reversing light share the red cluster.
    if (k.blind || k.bed) for (const [d, tone] of [[0.09, P.amber], [-0.1, P.white]]) model(shell, rounded(0.1, 0.07, 0.03, 0.012), tone, f * W * 0.87, tailY + d, tailZ + 0.016).rotation.y = f * 0.12;
    else for (const [d, tone] of [[0.09, P.amber], [-0.09, P.white]]) model(shell, rounded(0.075, 0.11, 0.03, 0.012), tone, f * (W * 0.74 + d), tailY, tailZ + 0.016 - d * 0.12).rotation.y = f * 0.12;
    bone(shell, P.trim, [f * W * 0.89, belt - 0.02, cab[0] + 0.3], [f * (W + 0.08), belt + 0.09, cab[0] + 0.3], 0.027);
    model(shell, rounded(0.14, k.blind ? 0.22 : 0.1, 0.005, 0.03), P.chrome, f * (W + 0.1), belt + 0.1, cab[0] + 0.343);
    model(shell, rounded(0.17, k.blind ? 0.26 : 0.13, 0.07, 0.04), k.square ? P.chrome : P.trim, f * (W + 0.1), belt + 0.1, cab[0] + 0.3);
    for (const [a, b] of k.glass.slice(0, 2)) {
      const z0 = mix(cab[0], cab[3], b);
      model(shell, rounded(0.16, 0.03, 0.02, 0.013), P.chrome, f * (flank(z0, belt - 0.12) + 0.012), belt - 0.12, z0 - 0.12).rotation.y = pi / 2;
      patchMesh(shell, P.dark, 1, 8, (u, v) => {
        const y = mix(sill + 0.05, belt - 0.04, v), z = z0 + 0.03 + u * 0.011;
        return [f * (flank(z, y) + 0.003), y, z];
      });
    }
  }
  model(shell, rounded(W * 0.82, 0.15, 0.03, 0.03), P.dark, 0, deck(-L) - 0.14, -L - (k.square ? 0.065 : 0.1));
  if (k === dealerFleet.passat || k === dealerFleet.omega) {
    const y = deck(-L) - .14, z = -L - .136;
    for (const j of [-1,0,1]) model(shell, cube, P.chrome, 0, y + j*.053, z+.012, W*.8, .009, .008);
    const badge = (x1,y1,x2,y2) => bone(shell, P.chrome, [x1,y+y1,z-.012], [x2,y+y2,z-.012], .008);
    model(shell, round, P.dark, 0, y, z, .074, .074, .01);
    model(shell, new T.TorusGeometry(.064,.008,6,24), P.chrome, 0, y, z-.012);
    if (k === dealerFleet.passat) {
      // Variant roof rails and vertical tail lamps.
      for (const f of [-1,1]) {
        badge(f*.032,.05,0,.002);
        badge(f*.057,.02,f*.026,-.047);
        badge(f*.026,-.047,0,-.013);
        bone(shell,P.trim,[f*.56,1.56,-.21],[f*.56,1.56,1.7],.022);
        for (const a of [-.21,1.7]) bone(shell,P.trim,[f*.56,1.47,a],[f*.56,1.56,a],.021);
        model(shell, rounded(.144,.28,.05,.035), P.red, f*.69, .739, L+.041);
      }
    } else {
      badge(-.104,.018,.014,.006);
      badge(.014,.006,-.014,-.006);
      badge(-.014,-.006,.104,-.018);
      model(shell, rounded(.95,.075,.026,.015), P.red, 0, .736, L+.104);
    }
  } else for (let i = -5; i <= 5; i++) model(shell, cube, P.chrome, i * W * 0.07, deck(-L) - 0.14, -L - (k.square ? 0.09 : 0.122), 0.012, 0.11, 0.012);
  compact(shell);
  shell.children.forEach((m) => m.isMesh && (m.material.side = T.DoubleSide));
  plateMesh(shell, plate, sill + 0.17, -L - 0.152, pi);
  plateMesh(shell, plate, sill + (k.blind ? 0.45 : 0.17), L + (k.blind ? 0.114 : 0.152), 0);
  const wheels = axles.flatMap((z) => [-1, 1].map((f) => {
    const steer = new T.Group();
    steer.position.set(f * (W - 0.11), R, z);
    car.add(steer);
    return { steer: z < 0 ? steer : null, wheel: k.square || k.blind ? plainWheel(steer, R, f) : alloyWheel(steer, R, f, k.bed ? 0.13 : 0.105, k.bed ? 6 : 8) };
  }));
  contact(car, W * 2.5, L * 2.25, 0.85);
  car.userData = { wheels, shell, outlet, driver: carDriver(shell, room, plate.charCodeAt(1) + plate.length) };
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
  contact(bike, 0.75, 2.1, 0.7);
  bike.userData = { wheels, shell };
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
  const lean = kit.lean, [sy, sz] = kit.seat, c = cos(lean), n = sin(lean);
  hero.rotation.x = -lean;
  hero.position.set(0, sy + bounce - 0.94 * c, sz + 0.94 * n);
  const own = ([x, y, z]) => {
    const u = y - hero.position.y, v = z - hero.position.z;
    return [x, u * c - v * n, u * n + v * c];
  };
  heroHead.rotation.x = lean * 0.85;
  for (const { f, leg, shin, arm, fore } of hero.userData.limbs) {
    const foot = kit === saddles.cycle ? [0.12, 0.56 + cos(spin) * f * 0.19, sin(spin) * f * 0.19] : [kit.feet[0], kit.feet[1] + 0.07, kit.feet[2]];
    reachFor([f * 0.093, 0.94, 0], [leg, shin], 0.42, 0.42, -1, own([f * foot[0], foot[1], foot[2]]));
    reachFor([f * 0.212, 1.4, 0], [arm, fore], 0.28, 0.3, 1, own([f * kit.hands[0], kit.hands[1], kit.hands[2]]));
  }
}
