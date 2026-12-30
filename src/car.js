// The BMW E36 coupé: model, driving, parked cars and light traffic.
function compact(group) {
  // Merge parts that share a material, so one model needs only a few draw calls.
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(),
    sets = new Map(),
    old = [];
  group.traverse((m) => {
    if (!m.isMesh || m.material.map) return;
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(m.matrixWorld.clone().premultiply(inverse));
    for (const name of Object.keys(geo.attributes))
      if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    if (!sets.has(m.material)) sets.set(m.material, []);
    sets.get(m.material).push(geo);
    old.push(m);
  });
  old.forEach((m) => m.parent.remove(m));
  for (const [material, parts] of sets) {
    const m = new T.Mesh(join(parts), material);
    m.castShadow = true;
    group.add(m);
  }
}
let contactMap;
function contact(parent, w, d, strength) {
  // Soft dark patch where something touches the ground; sun shadows alone look floaty.
  contactMap ??= canvasTexture(128, 128, (g) => {
    const fade = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(0.55, "rgba(0,0,0,.75)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
  });
  const m = model(
    parent,
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({ map: contactMap, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    0,
    0.025,
    0,
  );
  m.rotation.x = -pi / 2;
  return m;
}
function patchMesh(parent, material, nu, nv, fn) {
  // A smooth surface from a function; both sides are drawn.
  const pos = [],
    idx = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...fn(i / nu, j / nv));
      if (i && j) {
        const k = j * (nu + 1) + i;
        idx.push(k - nu - 2, k - nu - 1, k - 1, k - 1, k - nu - 1, k);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Turn normals away from the middle of the car.
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  let sum = 0;
  for (let i = 0; i < p.count; i++)
    sum += p.getX(i) * n.getX(i) + (p.getY(i) - 0.6) * n.getY(i) + p.getZ(i) * n.getZ(i) * 0.4;
  if (sum < 0) {
    geo.setIndex(idx.reverse());
    geo.computeVertexNormals();
  }
  const m = new T.Mesh(geo, material);
  parent.add(m);
  return m;
}
function rounded(w, h, d, r) {
  const shape = new T.Shape(),
    a = w / 2 - r,
    b = h / 2 - r;
  shape.absarc(a, b, r, 0, pi / 2);
  shape.absarc(-a, b, r, pi / 2, pi);
  shape.absarc(-a, -b, r, pi, pi * 1.5);
  shape.absarc(a, -b, r, pi * 1.5, pi * 2);
  const g = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -d / 2);
  return g;
}
let carParts;
function carMaterials() {
  const make = (color, roughness, metalness = 0, extra = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  carParts = {
    glass: make(0x0c1215, 0.05, 0.4, { envMapIntensity: 1.6 }),
    trim: make(0x17181a, 0.65),
    dark: make(0x08090a, 0.95),
    chrome: make(0xd8dadc, 0.16, 1),
    alloy: make(0xb9bdc1, 0.3, 0.85),
    tyre: make(0x17171a, 0.92),
    amber: make(0xd9780f, 0.2, 0, { emissive: 0x6b2c00, emissiveIntensity: 0.5 }),
    red: make(0x8d0c10, 0.2, 0, { emissive: 0xa00808, emissiveIntensity: 0.55 }),
    lamp: make(0xf5f3ea, 0.1, 0.1, { emissive: 0xfff0cf, emissiveIntensity: 1.5 }),
    white: make(0xeceae2, 0.4),
    blue: make(0x2a6fb5, 0.4),
  };
}
const AXLES = [-1.36, 1.34];
function e36(colour, plate) {
  // Real proportions: 4.43 m long, 1.71 m wide, 1.37 m high, 2.70 m wheelbase.
  const car = new T.Group(),
    shell = new T.Group();
  car.add(shell);
  const P = carParts;
  const paint = new T.MeshPhysicalMaterial({ color: colour, roughness: 0.36, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1 });
  detailMaterials();
  const lerp = (a, b, t) => a + (b - a) * t;
  const curve = (points, z) => {
    for (let i = 1; i < points.length; i++)
      if (z <= points[i][0]) {
        // Hermite curve through the points, so the bonnet has no ripples.
        const [a, u] = points[i - 1],
          [b, v] = points[i],
          L = b - a,
          t = Math.max(0, (z - a) / L),
          slope = (k) => {
            const p = points[Math.max(0, k - 1)],
              q = points[Math.min(points.length - 1, k + 1)];
            return ((q[1] - p[1]) / (q[0] - p[0])) * L;
          };
        const t2 = t * t,
          t3 = t2 * t;
        return (
          (2 * t3 - 3 * t2 + 1) * u +
          (t3 - 2 * t2 + t) * slope(i - 1) +
          (3 * t2 - 2 * t3) * v +
          (t3 - t2) * slope(i)
        );
      }
    return points.at(-1)[1];
  };
  const wide = (z) => 0.85 - 0.13 * smooth(1.35, 2.35, -z) - 0.1 * smooth(1.45, 2.4, z);
  const shoulder = (z) => curve([[-2.19, 0.715], [-1.6, 0.8], [-0.8, 0.88], [0.4, 0.905], [1.5, 0.92], [2.19, 0.885]], z);
  const top = (z) => curve([[-2.19, 0.745], [-1.6, 0.86], [-0.8, 0.945], [0.4, 0.95], [1.5, 0.965], [2.19, 0.935]], z);
  const under = (z) => {
    let y = 0.2 + 0.1 * smooth(1.75, 2.1, z);
    for (const a of AXLES) {
      const d = Math.abs(z - a);
      if (d < 0.375) y = Math.max(y, 0.31 + Math.sqrt(0.375 ** 2 - d * d));
    }
    return y;
  };
  // Side section from sill to shoulder, with a crease at the door handles.
  const flank = (z, y) => {
    const t = (y - 0.2) / (shoulder(z) - 0.2);
    const bulge = AXLES.reduce((n, a) => n + 0.018 * Math.exp(-(((z - a) / 0.42) ** 2)), 0);
    return wide(z) * (0.955 + 0.045 * smooth(0, 0.38, t) - 0.03 * smooth(0.72, 1, t)) + bulge * (1 - t * 0.6);
  };
  const LEN = 2.19,
    stations = [];
  for (let i = 0; i <= 62; i++) stations.push(-LEN + (i / 62) * LEN * 2);
  for (const a of AXLES)
    for (let i = 0; i <= 14; i++) stations.push(a - 0.375 * cos((i / 14) * pi));
  stations.sort((a, b) => a - b);
  const zAt = (u) => stations[Math.round(u * (stations.length - 1))];
  const count = stations.length - 1;
  for (const f of [-1, 1])
    patchMesh(shell, paint, count, 12, (u, v) => {
      const z = zAt(u),
        hi = shoulder(z),
        y = Math.max(lerp(0.2, hi, v), Math.min(under(z), hi));
      return [f * flank(z, y), y, z];
    });
  // Bonnet, cowl and boot lid as one crowned surface with two soft ridges.
  patchMesh(shell, paint, count, 24, (u, v) => {
    const z = zAt(u),
      x = v * 2 - 1,
      a = Math.abs(x),
      edge = flank(z, shoulder(z));
    const rise = Math.sqrt(Math.max(0, 1 - a ** 5));
    const ridge = z < -0.7 ? 0.012 * Math.exp(-(((a - 0.45) / 0.1) ** 2)) : 0;
    return [x * edge, lerp(shoulder(z), top(z), rise) + (1 - a * a) * 0.018 + ridge, z];
  });
  for (const end of [-1, 1])
    patchMesh(shell, paint, 14, 8, (u, v) => {
      const z = end * LEN,
        x = u * 2 - 1,
        hi = shoulder(z) + (top(z) - shoulder(z)) * Math.sqrt(1 - Math.abs(x) ** 5) + (1 - x * x) * 0.018,
        y = lerp(end > 0 ? 0.3 : 0.22, hi, v);
      return [x * flank(z, Math.min(y, shoulder(z))), y, z + end * (1 - x * x) * 0.075];
    });
  model(shell, cube, P.dark, 0, 0.45, 0, 1.12, 0.46, 4.1);
  model(shell, cube, P.dark, 0, 0.24, 0, 1.5, 0.08, 1.9);

  // Cabin. Every side line runs from the belt up to the roof, like the real pillars.
  const belt = (t) => lerp(-0.8, 1.56, t),
    roofZ = (t) => lerp(-0.14, 0.93, t);
  const cabin = (f, t, h, out = 0) => {
    const z = lerp(belt(t), roofZ(t), h),
      bw = Math.min(flank(belt(t), 0.9) - 0.075, 0.76) - 0.035 * smooth(0.75, 1, t),
      rw = 0.545 - 0.02 * t;
    const x = lerp(bw, rw, h) + 0.03 * sin(h * pi) + out;
    return [f * x, lerp(0.915, 1.318, h), z];
  };
  const strip = (material, a, b, lo, hi, out) => {
    for (const f of [-1, 1])
      patchMesh(shell, material, 8, 8, (u, v) => cabin(f, lerp(a, b, u), lerp(lo, hi, v), out));
  };
  strip(clearGlass, 0, 1, 0, 1, 0);
  strip(paint, 0, 0.05, 0, 1, 0.008);
  strip(paint, 0.79, 1, 0, 1, 0.008);
  strip(paint, 0, 1, 0.94, 1, 0.008);
  strip(P.trim, 0.5, 0.535, 0, 0.95, 0.006);
  strip(P.trim, 0.04, 0.81, 0, 0.055, 0.009);
  strip(P.trim, 0.04, 0.81, 0.915, 0.945, 0.01);
  const pane = (t, bow, material, x0, x1, lo, hi, lift = 0) =>
    patchMesh(shell, material, 16, 8, (u, v) => {
      const h = lerp(lo, hi, v),
        [w, y, z] = cabin(1, t, h),
        x = lerp(x0, x1, u);
      return [x * w, y + lift + (1 - x * x) * 0.03 * h, z + bow * (1 - x * x) * (1 - h * 0.45)];
    });
  pane(0, -0.12, clearGlass, -1, 1, 0, 1);
  pane(1, 0.11, clearGlass, -1, 1, 0, 1);
  const room = { belt: 0.94, roof: 1.34, dash: -0.6, front: 0.2, rear: 0.78, back: 1.4, w: 0.68 };
  carInterior(shell, room);
  for (const [t, bow] of [[0, -0.12], [1, 0.11]]) {
    pane(t, bow, paint, -1, -0.91, 0, 1, 0.006);
    pane(t, bow, paint, 0.91, 1, 0, 1, 0.006);
    pane(t, bow, P.trim, -0.92, 0.92, 0, 0.07, 0.006);
  }
  patchMesh(shell, paint, 16, 12, (u, v) => {
    const t = u,
      x = v * 2 - 1,
      [w, y, z] = cabin(1, t, 1, 0.008);
    const bow = lerp(-0.12, 0.11, t) * 0.55;
    return [x * w, y + (1 - x * x) * 0.03 + 0.022 * sin(t * pi) + 0.004, z + bow * (1 - x * x)];
  });
  model(shell, rounded(0.5, 0.42, 0.006, 0.05), P.glass, 0, 1.374, 0.16).rotation.x = pi / 2;

  // Bumpers with the dark rubbing strip that E36 models wear.
  const bumper = (end, y0, y1, out, material) =>
    patchMesh(shell, material, 30, 6, (u, v) => {
      // The strip wraps around the corners to the wheel arches.
      const a = (u * 2 - 1) * 1.22,
        side = Math.max(0, Math.abs(a) - 1),
        x = Math.max(-1, Math.min(1, a)),
        z = end * (LEN - side * 1.6),
        w = flank(z, lerp(y0, y1, v)) + out * (0.4 + 0.6 * sin(v * pi));
      return [x * w, lerp(y0, y1, v), z + end * ((1 - x * x) * 0.09 + out * (0.5 + 0.5 * sin(v * pi))) * (side ? 0.6 : 1)];
    });
  for (const end of [-1, 1]) {
    bumper(end, end > 0 ? 0.29 : 0.2, 0.55, 0.045, paint);
    bumper(end, 0.42, 0.48, 0.062, P.trim);
  }
  for (const f of [-1, 1]) {
    patchMesh(shell, P.trim, 20, 2, (u, v) => {
      const z = lerp(-0.94, 0.93, u),
        y = lerp(0.475, 0.53, v);
      return [f * (flank(z, y) + 0.011), y, z];
    });
    patchMesh(shell, P.trim, 20, 2, (u, v) => {
      const z = lerp(-0.97, 0.95, u),
        y = lerp(0.19, 0.25, v);
      return [f * (flank(z, y) + 0.014), y, z];
    });
    // Door gaps, handle and mirror.
    for (const [z0, lean] of [[-0.73, 0], [0.56, 0.04]])
      patchMesh(shell, P.dark, 1, 10, (u, v) => {
        const y = lerp(0.27, 0.9, v),
          z = z0 + u * 0.011 + lean * v;
        return [f * (flank(z, y) + 0.003), y, z];
      });
    model(shell, rounded(0.2, 0.036, 0.02, 0.016), paint, f * (flank(0.4, 0.78) + 0.012), 0.78, 0.4).rotation.y = pi / 2;
    const mirror = model(shell, rounded(0.2, 0.125, 0.09, 0.045), paint, f * 0.9, 0.99, -0.53);
    mirror.rotation.y = f * -0.15;
    model(shell, cube, P.trim, f * 0.79, 0.945, -0.52, 0.09, 0.035, 0.07);
    model(shell, rounded(0.17, 0.095, 0.004, 0.035), P.chrome, f * 0.9, 0.99, -0.472);
    // Twin round lamps behind one flat lens, amber indicator at the corner.
    const slope = (x) => -(LEN + 0.075 * (1 - (x / 0.72) ** 2)) - 0.012;
    model(shell, rounded(0.36, 0.135, 0.03, 0.02), P.dark, f * 0.395, 0.645, slope(0.395) + 0.006).rotation.y = f * -0.1;
    for (const x of [0.305, 0.485]) {
      const ring = model(shell, trunk, P.chrome, f * x, 0.645, slope(x) - 0.004, 0.062, 0.02, 0.062);
      ring.rotation.x = pi / 2;
      model(shell, round, P.lamp, f * x, 0.645, slope(x) - 0.012, 0.05, 0.05, 0.016);
    }
    model(shell, rounded(0.125, 0.13, 0.03, 0.02), P.amber, f * 0.652, 0.643, slope(0.66) + 0.022).rotation.y = f * -0.38;
    // Kidney grille.
    model(shell, rounded(0.185, 0.13, 0.03, 0.045), P.chrome, f * 0.102, 0.65, slope(0.1) - 0.004);
    model(shell, rounded(0.15, 0.097, 0.03, 0.032), P.dark, f * 0.102, 0.65, slope(0.1) - 0.01);
    for (let k = -3; k <= 3; k++)
      model(shell, cube, P.trim, f * 0.102 + k * 0.021, 0.65, slope(0.1) - 0.032, 0.007, 0.09, 0.014);
    model(shell, rounded(0.17, 0.075, 0.03, 0.03), P.white, f * 0.5, 0.31, -2.272).rotation.y = f * -0.13;
    // L-shaped tail lights: red with an amber and clear upper corner.
    const tail = (x) => LEN + 0.075 * (1 - (x / 0.76) ** 2) + 0.004;
    model(shell, rounded(0.36, 0.155, 0.03, 0.02), P.red, f * 0.5, 0.755, tail(0.5)).rotation.y = f * 0.13;
    model(shell, rounded(0.2, 0.058, 0.03, 0.012), P.amber, f * 0.57, 0.8, tail(0.57) + 0.008).rotation.y = f * 0.15;
    model(shell, rounded(0.11, 0.055, 0.03, 0.012), P.white, f * 0.39, 0.8, tail(0.39) + 0.008).rotation.y = f * 0.1;
    const pipe = model(shell, trunk, P.chrome, -0.45 + f * 0.045, 0.285, 2.24, 0.032, 0.16, 0.032);
    pipe.rotation.x = pi / 2;
    // Wipers.
    rod(shell, P.trim, [f * 0.33 - 0.1, 0.965, -0.93], [f * 0.33 + 0.24, 1.01, -0.83], 0.008);
  }
  model(shell, rounded(0.86, 0.12, 0.03, 0.03), P.dark, 0, 0.31, -2.315);
  const badge = (x, y, z, tilt) => {
    const b = new T.Group();
    b.position.set(x, y, z);
    b.rotation.x = tilt;
    shell.add(b);
    model(b, trunk, P.chrome, 0, 0, 0, 0.041, 0.008, 0.041);
    model(b, trunk, P.trim, 0, 0.002, 0, 0.037, 0.008, 0.037);
    for (let k = 0; k < 4; k++) {
      const g = new T.CylinderGeometry(0.024, 0.024, 0.008, 8, 1, false, (k * pi) / 2, pi / 2);
      model(b, g, k % 2 ? P.white : P.blue, 0, 0.004, 0);
    }
  };
  // Gaps around the bonnet and the boot lid, wheel housings and aerial.
  const skin = (a, z) => [a * flank(z, shoulder(z)), lerp(shoulder(z), top(z), Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 5))) + (1 - a * a) * 0.018 + (z < -0.7 ? 0.012 * Math.exp(-(((Math.abs(a) - 0.45) / 0.1) ** 2)) : 0), z];
  const run = (n, fn) => Array.from({ length: n + 1 }, (_, i) => skin(...fn(i / n)));
  for (const f of [-1, 1]) {
    seam(shell, run(16, (q) => [f * 0.87, lerp(-2.12, -0.9, q)]));
    seam(shell, run(8, (q) => [f * 0.86, lerp(1.62, 2.17, q)]));
    for (const z of AXLES) wheelArch(shell, f * 0.68, 0.31, z, 0.372);
    // Clear lens over both round lamps.
    model(shell, rounded(0.36, 0.135, 0.012, 0.02), cabinTone.lens, f * 0.395, 0.645, -2.262).rotation.y = f * -0.1;
  }
  seam(shell, run(18, (q) => [lerp(-0.87, 0.87, q), -2.12]));
  seam(shell, run(18, (q) => [lerp(-0.86, 0.86, q), 1.62]));
  rod(shell, P.trim, [0.42, 0.95, 1.72], [0.46, 1.42, 1.98], 0.005);
  badge(0, 0.792, -2.16, -0.4);
  badge(0, 0.9, 2.268, pi / 2);
  compact(shell);
  // Paint and glass panels are single sheets, so draw both faces.
  shell.children.forEach((m) => {
    if (m.isMesh) m.material.side = T.DoubleSide;
  });
  const plateMap = canvasTexture(256, 56, (g) => {
    g.fillStyle = "#f4f3ec";
    g.fillRect(0, 0, 256, 56);
    g.fillStyle = "#1f4f9c";
    g.fillRect(0, 0, 26, 56);
    g.fillStyle = "#fff";
    g.font = "700 15px Arial";
    g.fillText("EST", 1, 48, 24);
    g.fillStyle = "#17181a";
    g.font = "700 46px Arial";
    g.textAlign = "center";
    g.fillText(plate, 143, 45, 215);
  });
  const plateMaterial = new T.MeshStandardMaterial({ map: plateMap, roughness: 0.5 });
  const flat = new T.PlaneGeometry(0.52, 0.112);
  model(shell, flat, plateMaterial, 0, 0.43, -2.355).rotation.y = pi;
  model(shell, flat, plateMaterial, 0, 0.7, 2.282);

  // Five double-spoke alloy wheels.
  const wheelSet = AXLES.flatMap((z) =>
    [-1, 1].map((f) => {
      const steer = new T.Group(),
        wheel = new T.Group();
      steer.position.set(f * 0.735, 0.31, z);
      car.add(steer);
      steer.add(wheel);
      const tyre = new T.LatheGeometry(
        [[0.2, -0.1], [0.285, -0.105], [0.307, -0.08], [0.31, 0], [0.307, 0.08], [0.285, 0.105], [0.2, 0.1]].map(([r, y]) => new T.Vector2(r, y)),
        36,
      );
      model(wheel, tyre, P.tyre, 0, 0, 0).rotation.z = pi / 2;
      const rim = new T.LatheGeometry(
        [[0.175, -0.07], [0.208, 0.05], [0.219, 0.1], [0.206, 0.101], [0.196, 0.06]].map(([r, y]) => new T.Vector2(r, y * f * -1)),
        36,
      );
      model(wheel, rim, P.alloy, 0, 0, 0).rotation.z = pi / 2;
      const disc = model(wheel, trunk, P.dark, f * 0.01, 0, 0, 0.19, 0.03, 0.19);
      disc.rotation.z = pi / 2;
      for (let k = 0; k < 5; k++)
        for (const j of [-0.11, 0.11]) {
          const a = (k / 5) * pi * 2 + j;
          rod(wheel, P.alloy, [f * 0.075, sin(a) * 0.03, cos(a) * 0.03], [f * 0.088, sin(a - j * 0.3) * 0.205, cos(a - j * 0.3) * 0.205], 0.0135);
        }
      const hub = model(wheel, trunk, P.alloy, f * 0.08, 0, 0, 0.05, 0.03, 0.05);
      hub.rotation.z = pi / 2;
      compact(wheel);
      wheel.children.forEach((m) => {
    if (m.isMesh) m.material.side = T.DoubleSide;
  });
      return { steer: z < 0 ? steer : null, wheel };
    }),
  );
  contact(car, 2.15, 4.9, 0.85);
  car.userData = { wheels: wheelSet, shell, look: [colour, plate], driver: carDriver(shell, room, plate.charCodeAt(0) + plate.length) };
  scene.add(car);
  return car;
}
const carStart = [773.6, 247.8, pi]; // Nose towards the road, not the sea.
let myCar,
  engine,
  steerNow = 0;
const parked = [],
  traffic = [];
function makeCars() {
  carMaterials();
  setupVehicles();
  placeCars();
}
function resetCars() {
  resetBMW();
  // Reuse every model by plate, including cars swapped into traffic.
  const cars = [myCar, ...parked, ...traffic.map((t) => t.car)];
  const byPlate = new Map(cars.map((car) => [car.userData.look[1], car]));
  for (const car of [...parked]) unpark(car);
  pendingTraffic.clear();
  traffic.length = 0;
  for (const car of cars) {
    settleBody(car);
    turnWheels(car, 0, 0);
  }
  resetCarMotion();
  myCar = byPlate.get("036 HIU");
  placeCar(myCar, ...carStart);
  parkCar(islandVehicles.car, ...surfAt);
  placeCars(byPlate);
}
function placeCars(byPlate = new Map()) {
  const mine = myCar.userData.look[1];
  // Estoril blue, Boston green and arctic silver outside the shop and at the harbour.
  for (const [colour, plate, x, z, a] of [
    [0x123c86, "318 BMW", 764.4, 247.6, pi],
    [0x0b4a45, "325 KRD", 767.5, 247.9, pi],
    [0xb4b9bd, "320 HEL", ...clearSpot(980, 484, 6, 2.5), 1.9],
  ]) {
    if (mine !== plate) parkCar(byPlate.get(plate) || e36(colour, plate), x, z, a);
  }
  placeFleet(mine, byPlate);
  // A few cars keep to the right-hand lane of the main road.
  const path = smoothRoads[0],
    total = path.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), 0);
  [0x20242b, 0xd8d6cc, 0xc7a01b].forEach((colour, i) => {
    const plate = ["777 EST", "101 KDL", "246 KPU"][i];
    if (mine !== plate) traffic.push({ car: byPlate.get(plate) || vehicle([colour, plate, ["", "van", "sedan"][i]]), at: (total * (i + 0.6)) / 3, way: i % 2 ? -1 : 1, total, speed: 0 });
  });
}
function along(path, d) {
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1],
      [a, b] = path[i],
      L = Math.hypot(a - x, b - z);
    if (d <= L) return [x + ((a - x) * d) / L, z + ((b - z) * d) / L, (a - x) / L, (b - z) / L];
    d -= L;
  }
  const [x, z] = path.at(-1);
  return [x, z, 0, 1];
}
function placeCar(car, x, z, heading, dt = 1) {
  // Tilt with the slope under the axles.
  const base = car.userData.kit?.base || 2.7,
    fx = (sin(heading) * base) / 2,
    fz = (-cos(heading) * base) / 2,
    a = ground(x + fx, z + fz),
    b = ground(x - fx, z - fz),
    lift = offRoad(x, z) < 3.4 || paved(x, z) ? 0.075 : 0.02;
  car.position.set(x, (a + b) / 2 + lift, z);
  car.rotation.order = "YXZ";
  car.rotation.y = -heading;
  car.rotation.x += (Math.atan2(a - b, base) - car.rotation.x) * Math.min(1, dt * 8);
}
function turnWheels(car, travel, angle) {
  for (const { steer, wheel } of car.userData.wheels) {
    wheel.rotation.x -= travel / (car.userData.kit?.wheel || 0.31);
    if (steer) steer.rotation.y = -angle;
  }
}
function toggleCar() {
  if (!renderer || mapOpen || race) return;
  if (s.car) {
    leaveCar();
    return;
  }
  if (!s.foot && (drive?.steps[drive.step]?.foot || nearWardrobe())) {
    s.foot = true;
    s.ride = false;
    velocity = 0;
    route = [];
    return;
  }
  const found = nearCar();
  if (found) takeCar(found);
  else if (s.foot) {
    // Lead the way instead of only saying that the car is far.
    if (!drive) setWaypoint(s.carAt[0], s.carAt[1]);
    say("Auto on " + Math.round(dist(s.carAt[0], s.carAt[1])) + " m kaugusel  •  " + (drive ? "punane täpp kaardil" : "R viib kohale"));
  }
  else {
    // Step off the bike or the horse and walk.
    s.foot = true;
    velocity = 0;
    route = [];
  }
}
function leaveCar() {
  if (!s.car) return;
  settleBody(myCar);
  s.car = false;
  s.foot = true;
  s.carAt = [s.x, s.y, yaw];
  velocity = 0;
  route = [];
  for (const side of [-1.9, 1.9, 3]) {
    const x = s.x + cos(yaw) * side,
      z = s.y + sin(yaw) * side;
    if (inside(x, z) && !blocked(x, z)) {
      s.x = x;
      s.y = z;
      break;
    }
  }
  save();
}
// Sideways speed of the car, its height above the ground and what the tyres are doing.
const ride = { stuck: 0, side: 0, y: null, vy: 0, air: 0, pitch: 0, impact: 0, rebound: 0, push: 0, spin: 0, points: 0, held: 0, times: 1, rest: 0 };
function resetCarMotion() {
  steerNow = ride.stuck = 0;
  lastSpot = null;
  Object.assign(ride, { side: 0, y: null, vy: 0, air: 0, ramp: 0, pitch: 0, impact: 0, rebound: 0, push: 0, lean: 0, spin: 0, points: 0, held: 0, times: 1, rest: 0 });
}
function driveCar(turn, gas, dt) {
  // Forces along the car, then a turn that leaves some of the old direction as a slide.
  if (ride.air > 0.12) return; // No grip in the air.
  const kit = myCar.userData.kit || { top: 36, pull: 8, base: 2.7 },
    rough = offRoad(s.x, s.y) > 4.5 && !paved(s.x, s.y),
    // Grip follows the wet surface even after rain stops. The pickup's
    // all-terrain tyres recover some traction on the loose shoulder.
    traction = kit.bike ? 1 : (1 - 0.26 * wetness.value) *
      (rough ? Math.min(0.94, 0.78 + ((kit.grip || 1) - 1) * 0.4) : 1),
    brake = keys[" "],
    tune = kit.bike ? 0 : s.tune || 0,
    condition = 1 - carDamage() * .007,
    top = condition * (kit.top * (keys.shift ? 1.39 : 1) + 2 * tune) * (rough ? 0.62 * (kit.grip || 1) : 1),
    speed = Math.abs(velocity),
    pull = kit.pull * (keys.shift ? 1.3 : 1) + 0.6 * tune;
  // Opposite throttle brakes to a full stop before engaging the other
  // direction. A held handbrake must never pull a stopped vehicle backwards.
  const changing = velocity * gas < 0;
  if (brake && !changing) gas = 0;
  let force = 0;
  if (changing) force = gas * (kit.bike ? 15 : 11.6);
  else if (gas > 0 && !myCar.userData.kit && myCar !== islandVehicles.car) {
    // BMWs lose pulling force at speed. Keep full throttle and upgrades useful.
    const launch = (keys.shift ? 5.4 : 5) + 0.25 * (s.tune || 0);
    force = Math.max(-5, Math.min(launch / (1 + speed * 0.052), (top - speed) * 1.4));
  } else if (gas > 0) force = pull * Math.max(-0.6, 1 - (velocity / top) ** 2);
  else if (gas < 0) {
    // Push two-wheelers back at walking pace; cars have a powered reverse.
    const reverse = kit.bike ? 3 : 9;
    force = -(kit.bike ? 4 : 6) * (1 - speed / reverse);
  }
  if (!gas) force -= Math.sign(velocity) * (rough ? 3 : 1.4);
  if (brake) force -= Math.sign(velocity) * 9;
  if (kit.bike) force *= rough ? 0.8 : 1;
  else if (changing || brake) force = Math.sign(force) * Math.min(11.6, Math.abs(force)) * traction;
  else if (gas) force *= traction * condition;
  // Damping independent of the number of physics updates in a frame.
  ride.push += (force - ride.push) * (1 - Math.exp(-dt * 7));
  const next = velocity + force * dt;
  velocity = (changing || brake || !gas) && next * velocity <= 0 ? 0 : next;
  if ((!gas || brake) && Math.abs(velocity) < 0.08) velocity = 0;
  // The wheels turn less at speed; the tyres can only hold a certain sideways pull.
  steerNow += (turn - steerNow) * Math.min(1, dt * (turn ? 5 : 9));
  const wheel = (steerNow * (kit.bike ? 0.42 : 0.6)) / (1 + speed * 0.045),
    // Leaving some grip for steering while braking keeps the car controllable.
    hold = (kit.bike ? (rough ? 9 : 13) : 13 * traction * (changing ? 0.72 : 1)) * (brake ? 1.7 : 1);
  let rate = (velocity / kit.base) * Math.tan(wheel);
  if (speed > 1) rate = Math.max(-hold / speed, Math.min(hold / speed, rate));
  // The body has inertia. In a slide it answers more slowly, and gas pushes the tail further out.
  const loose = !kit.bike && Math.abs(ride.side) > 1.8 && speed > 5;
  if (loose && gas > 0) rate -= Math.sign(ride.side) * 0.22;
  ride.spin += (rate - ride.spin) * Math.min(1, dt * (loose ? 4.5 : 12));
  if (speed < 1) ride.spin = rate;
  const d = ride.spin * dt, v = velocity;
  yaw += d;
  velocity = v * cos(d) + ride.side * sin(d);
  ride.side = ride.side * cos(d) - v * sin(d);
  // Rear-wheel drive: full gas in a bend breaks the tail loose, lifting off or steering against it brings it back.
  const kick = gas > 0 && keys.shift && Math.abs(steerNow) > 0.55 && speed > 8,
    against = steerNow * ride.side > 0;
  const grip = kit.bike ? (brake ? 3 : 11) : brake ? 1.2 : loose ? (against ? 4.5 : gas > 0 ? 1.9 : 3.4) : kick ? 2.6 : rough ? 4 : 7.5;
  ride.lean = Math.max(-0.75, Math.min(0.75, Math.atan((velocity * rate) / 9.8)));
  ride.side *= Math.exp(-dt * grip * traction);
  if (Math.abs(ride.side) < 0.02 && Math.abs(ride.spin) < 0.01) ride.side = 0;
  driftScore(dt);
}
function driftScore(dt) {
  // Points for angle and speed. Linked slides raise the multiplier; the total pays out when the car is straight again.
  const speed = Math.hypot(velocity, ride.side);
  if (!myCar.userData.kit?.bike && Math.abs(ride.side) > 2.4 && speed > 7) {
    ride.held += dt;
    ride.times = Math.min(5, 1 + Math.floor(ride.held / 1.5));
    ride.points += Math.abs(ride.side) * speed * dt * ride.times * 2;
    ride.rest = 1.4;
  } else if (ride.points && (ride.rest -= dt) < 0) {
    const points = Math.round(ride.points), pay = Math.min(10, Math.floor(points / 600));
    if (points >= 300) {
      const best = points > s.drift;
      s.drift = Math.max(s.drift, points);
      s.money += pay;
      banner = { top: "Triiv " + points, low: (best ? "Uus rekord" : "Rekord " + s.drift) + (pay ? "  ·  +" + pay + " €" : ""), until: clock + 3 };
      save();
    }
    ride.points = ride.held = 0;
  }
}
const puffs = [];
function tyreSmoke(dt) {
  if (!puffs.length) {
    const map = canvasTexture(64, 64, (g) => {
      const haze = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      haze.addColorStop(0, "rgba(255,255,255,1)");
      haze.addColorStop(0.45, "rgba(255,255,255,.45)");
      haze.addColorStop(1, "rgba(255,255,255,0)");
      g.clearRect(0, 0, 64, 64);
      g.fillStyle = haze;
      g.fillRect(0, 0, 64, 64);
    });
    for (let i = 0; i < 26; i++) {
      const m = new T.Sprite(new T.SpriteMaterial({ map, color: 0xb9b5ad, transparent: true, depthWrite: false, rotation: i }));
      scene.add(m);
      m.visible = false;
      puffs.push({ m, age: 9 });
    }
  }
  const sliding = s.car && !myCar.userData.kit?.bike && ride.air < 0.05 && Math.abs(ride.side) > 2.6;
  for (const p of puffs) {
    p.age += dt;
    if (sliding && p.age > 0.9 && Math.random() < dt * 9) {
      const f = Math.random() < 0.5 ? -0.7 : 0.7, x = s.x - sin(yaw) * 1.3 + cos(yaw) * f, z = s.y + cos(yaw) * 1.3 + sin(yaw) * f;
      p.m.position.set(x, ground(x, z) + 0.45, z);
      p.age = 0;
    }
    p.m.visible = p.age < 0.9;
    // Lift the centre by the growing radius so the road never cuts off the fade.
    if (p.age > 0) p.m.position.y += dt * 1.3;
    p.m.scale.setScalar(0.7 + p.age * 2.6);
    p.m.material.opacity = Math.max(0, 0.42 - p.age * 0.47);
  }
}
// A small ring of reusable soot sprites shares the soft tyre smoke texture.
// Keep each puff in world space after it leaves the moving tailpipe.
const soot = { pool: [], next: 0, wait: 0 };
function dieselThrottle() {
  return s.car && myCar.userData.kit?.diesel && !keys[" "] &&
    ((velocity >= 0 && (keys.w || keys.arrowup)) || (velocity <= 0 && (keys.s || keys.arrowdown)));
}
function dieselSmoke(dt) {
  const pulling = dieselThrottle();
  if (pulling && !soot.pool.length) {
    for (let i = 0; i < 22; i++) {
      const m = new T.Sprite(new T.SpriteMaterial({
        map: puffs[0].m.material.map, color: 0x161518, transparent: true, depthWrite: false,
      }));
      m.visible = false;
      scene.add(m);
      soot.pool.push({ m, age: 1 });
    }
  }
  for (const p of soot.pool) {
    if (!p.m.visible) continue;
    p.age += dt;
    if (p.age >= 0.95) { p.m.visible = false; continue; }
    p.m.position.x += dt * p.dx;
    p.m.position.z += dt * p.dz;
    p.m.position.y += dt * (0.32 + p.age * 0.6);
    p.m.scale.setScalar(0.23 + p.age * 1.54);
    p.m.material.opacity = p.density * (1 - p.age / 0.95) ** 2;
  }
  if (!pulling) { soot.wait = 0; return; }
  soot.wait -= dt;
  if (soot.wait > 0) return;
  const p = soot.pool[soot.next], { shell, outlet } = myCar.userData;
  soot.next = (soot.next + 1) % soot.pool.length;
  soot.wait += keys.shift ? 0.045 : 0.07;
  p.age = 0;
  p.density = keys.shift ? 0.88 : 0.62;
  p.dx = -sin(yaw) * 1.8 + Math.random() - 0.5;
  p.dz = cos(yaw) * 1.8 + Math.random() - 0.5;
  shell.localToWorld(p.m.position.copy(outlet));
  p.m.scale.setScalar(0.23);
  p.m.material.opacity = p.density;
  p.m.visible = true;
}
function carHeight(dt) {
  // Sample the climb even if a slow frame carries us across a crest or a ramp.
  const dx = s.x - ride.x, dz = s.y - ride.z;
  if (ride.y === null || !Number.isFinite(dx + dz) || Math.hypot(dx, dz) > 12) {
    ride.ramp = rampHeight(s.x, s.y);
    ride.y = ground(s.x, s.y) + ride.ramp;
    ride.vy = ride.air = ride.pitch = ride.impact = ride.rebound = 0;
  } else if (dt > 0) {
    const steps = Math.ceil(dt * 120), h = dt / steps;
    const speed = Math.hypot(dx, dz) / dt;
    for (let i = 1; i <= steps; i++) {
      const x = ride.x + dx * i / steps, z = ride.z + dz * i / steps;
      const ramp = rampHeight(x, z), floor = ground(x, z) + ramp;
      const leftRamp = ride.ramp > 0 && ramp === 0;
      ride.ramp = ramp;
      ride.rebound += h;
      const fly = ride.y + ride.vy * h - 4.905 * h * h;
      // The suspension absorbs small bumps at town speeds. Once airborne,
      // keep momentum until contact, even if the road drops more than 9 m.
      if ((leftRamp || ride.air > 0 || speed >= 18) && fly > floor + 0.0001) {
        ride.vy -= 9.81 * h;
        ride.y = fly;
      } else {
        if (ride.air > 0 && ride.vy < -1.5 && !myCar.userData.kit?.bike) {
          ride.impact = Math.min(0.13, (-ride.vy - 1.5) * 0.022);
          ride.rebound = 0;
        }
        ride.vy = Math.max(-12, Math.min(12, (floor - ride.y) / h));
        ride.y = floor;
      }
      ride.air = ride.y - floor;
    }
  }
  ride.x = s.x;
  ride.z = s.y;
  return ride.y - ground(s.x, s.y);
}
// Two combustion pulses per revolution. The first oscillator supplies the
// exhaust thump, the second the sharp injector clatter, the third the crank.
function dieselSound() {
  const now = audioCtx.currentTime, speed = Math.abs(velocity);
  if (!engine.diesel) {
    const real = new Float32Array(33), imag = new Float32Array(33);
    for (let h = 1; h <= 32; h++) {
      real[h] = Math.exp(-h * 0.12);
      imag[h] = Math.sin(h * 0.57) * Math.exp(-h * 0.18);
    }
    engine.pulse ??= audioCtx.createPeriodicWave(real, imag);
    engine.notes[0][0].type = "triangle";
    engine.notes[1][0].setPeriodicWave(engine.pulse);
    engine.notes[2][0].type = "sine";
    engine.diesel = true;
  }
  const load = dieselThrottle() ? (keys.shift ? 1 : 0.7) : 0;
  const gear = velocity < 0 ? 0 : speed < 8 ? 0 : speed < 15 ? 1 : speed < 23 ? 2 : speed < 33 ? 3 : 4;
  const rpm = Math.min(4650, Math.max(880 + 540 * load, speed * [425, 246, 163, 115, 86][gear]));
  const firing = rpm / 30;
  for (const [i, ratio] of [1, 2, 0.5].entries())
    engine.notes[i][0].frequency.setTargetAtTime(firing * ratio, now, 0.075);
  engine.filter.frequency.setTargetAtTime(810 + load * 900 + rpm * 0.13, now, 0.07);
  engine.gain.gain.setTargetAtTime(0.031 + load * 0.022, now, 0.07);
}
function engineSound() {
  const scooter = ridingScooter();
  if (!s.car && !scooter && !craft?.tone) {
    engine?.gain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
    return;
  }
  try {
    if (!startAudio()) return;
    if (!engine) {
      const gain = audioCtx.createGain(),
        filter = audioCtx.createBiquadFilter(),
        notes = [1, 1.5, 0.5].map((k) => {
          const o = audioCtx.createOscillator();
          o.type = "sawtooth";
          o.connect(filter);
          o.start();
          return [o, k];
        });
      gain.gain.value = 0;
      filter.type = "lowpass";
      filter.connect(gain).connect(audioGroups.engine);
      engine = { gain, filter, notes };
    }
    if (s.car && !craft && myCar.userData.kit?.diesel) return dieselSound();
    if (engine.diesel) {
      for (const [o] of engine.notes) o.type = "sawtooth";
      engine.filter.frequency.cancelScheduledValues(audioCtx.currentTime);
      engine.diesel = false;
    }
    // Five gears: the note climbs, then drops on each change.
    const v = Math.abs(velocity) / 10,
      rev = craft ? 0.15 + craft.throttle * 0.85 : scooter ? Math.min(1, Math.abs(velocity) / scooter.speed) : 0.28 + (v < 4 ? v % 1 : v - 4) * 0.72;
    for (const [o, k] of engine.notes)
      o.frequency.setTargetAtTime((scooter ? 85 + scooter.accel + rev * 175 : (52 + rev * 120) * (craft?.tone || myCar.userData.kit?.tone || 1)) * k, audioCtx.currentTime, 0.05);
    engine.filter.frequency.value = 260 + rev * 900;
    engine.gain.gain.setTargetAtTime(0.018 + rev * 0.022, audioCtx.currentTime, 0.1);
  } catch {}
}
function settleBody(car) {
  const shell = car.userData.shell;
  shell.rotation.x = shell.rotation.z = 0;
  if (!car.userData.kit?.bike) shell.position.y = 0;
}
function suspendBody(shell, dt) {
  // Signed lateral acceleration also rolls the body correctly in reverse.
  // Route following supplies no tyre forces. Let the body settle on autopilot.
  const loaded = !route.length && ride.air < 0.1;
  const lateral = loaded ? Math.max(-13, Math.min(13, velocity * ride.spin)) : 0;
  const pitch = loaded ? ride.push * 0.0038 : 0;
  shell.rotation.z += (lateral * 0.0055 - shell.rotation.z) * (1 - Math.exp(-dt * 7));
  shell.rotation.x += (pitch - shell.rotation.x) * (1 - Math.exp(-dt * 9));
  // Damped impulse on the sprung mass only. Wheel contact and the ramp
  // trajectory stay independent of frame rate and suspension travel.
  const t = ride.rebound;
  shell.position.y = t < 1 ? -ride.impact * Math.exp(-8 * t) * sin(16 * t) : 0;
}
let lastSpot = null;
function updateCars(dt) {
  for (const [slot, due] of pendingTraffic) if (clock >= due) refillTraffic(slot);
  showDrivers();
  vehicleTick(dt);
  engineSound();
  if (s.car) {
    const moved = lastSpot ? (s.x - lastSpot[0]) * sin(yaw) - (s.y - lastSpot[1]) * cos(yaw) : 0;
    placeCar(myCar, s.x, s.y, yaw, dt);
    turnWheels(myCar, moved, steerNow * 0.5);
    const shell = myCar.userData.shell;
    const lift = carHeight(dt);
    if (!myCar.userData.kit?.bike) suspendBody(shell, dt);
    myCar.position.y += lift;
    const slope = ride.air > 0.1 ? Math.max(-0.3, Math.min(0.3, ride.vy * 0.035)) : rampPitch(s.x, s.y, yaw);
    ride.pitch += (slope - ride.pitch) * Math.min(1, dt * 7);
    if (ride.air > 0.1 || ride.ramp) myCar.rotation.x = ride.pitch;
    // Two-wheelers lean into the corner instead.
    if (myCar.userData.kit?.bike) {
      shell.rotation.z = shell.rotation.x = 0;
      myCar.rotation.z += (-(ride.lean || 0) - myCar.rotation.z) * Math.min(1, dt * 7);
    }
    s.carAt = [s.x, s.y, yaw];
  } else {
    placeCar(myCar, ...s.carAt, dt);
    const lift = rampHeight(s.carAt[0], s.carAt[1]);
    if (lift) {
      myCar.position.y += lift;
      myCar.rotation.x = rampPitch(...s.carAt);
    }
    myCar.rotation.z = myCar.userData.kit?.bike ? 0.15 : 0;
    ride.y = null;
    ride.air = ride.vy = 0;
    ride.side = 0;
  }
  tyreSmoke(dt);
  dieselSmoke(dt);
  lastSpot = [s.x, s.y];
  // The dealer's automatic stop is directly in front of the preview camera.
  const inShopView = (car) => shopping && Math.hypot(car.position.x - dealer[0], car.position.z - dealer[1]) < 6;
  myCar.visible = s.car || (dist(s.carAt[0], s.carAt[1]) < 260 && !inShopView(myCar));
  for (const car of parked) car.visible = dist(car.position.x, car.position.z) < 200 && !inShopView(car);
  for (const t of traffic) {
    const [x, z, dx, dz] = along(smoothRoads[0], t.at),
      px = x - dz * 1.6 * t.way,
      pz = z + dx * 1.6 * t.way;
    // Brake for the player or another car in the way.
    const ahead = (a, b) => {
      const u = (a - px) * dx * t.way + (b - pz) * dz * t.way,
        v = Math.abs((a - px) * dz - (b - pz) * dx);
      return u > 0 && u < 13 && v < 2.4;
    };
    const stop = t.stall > clock || ahead(s.x, s.y) || (!s.car && ahead(s.carAt[0], s.carAt[1]));
    t.speed += ((stop ? 0 : 15) - t.speed) * Math.min(1, dt * (stop ? 4 : 0.7));
    const heading = Math.atan2(dx * t.way, -dz * t.way);
    if (t.speed > 0 && trafficHitsHero(t.car, px, pz, heading, t.speed * dt, t.speed)) t.speed = 0;
    t.at += t.speed * t.way * dt;
    if (t.at < 12 || t.at > t.total - 12) {
      t.way *= -1;
      t.at = Math.max(12, Math.min(t.total - 12, t.at));
    }
    t.car.visible = dist(px, pz) < 220;
    placeCar(t.car, px, pz, Math.atan2(dx * t.way, -dz * t.way), dt);
    turnWheels(t.car, t.speed * dt, 0);
  }
}
