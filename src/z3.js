// Two-seat roadster. Local origin is between the axles, with the nose at -Z.
function makeZ3() {
  const colour = 0x70c4ed,
    plate = "003 JON",
    P = carParts;
  const car = new T.Group(),
    shell = new T.Group();
  car.add(shell);
  detailMaterials();
  const paint = new T.MeshPhysicalMaterial({
    color: colour,
    roughness: 0.27,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const saddle = new T.MeshStandardMaterial({ color: 0xb26b40, roughness: 0.72 });
  const piece = (g, m, ...p) => model(shell, g, m, ...p);
  const pad = (m, x, y, z, w, h, d, r) => piece(rounded(w, h, d, r), m, x, y, z);
  const panel = (m, n, k, fn) => patchMesh(shell, m, n, k, fn);
  const mix = T.MathUtils.lerp,
    axles = [-1.225, 1.225],
    R = 0.31,
    arch = 0.357,
    L = 1.945;
  const bell = (a, w) => Math.exp(-((a / w) ** 2));
  // Pinch the waist behind the front gills, then swell over the rear wheels.
  function shoulder(z) {
    return (
      0.784 +
      0.087 * bell(z - 1.22, 0.55) +
      0.028 * bell(z + 1.23, 0.45) -
      0.161 * smooth(1.34, L, -z) -
      0.055 * smooth(1.64, L, z)
    );
  }
  function flank(z, t) {
    return (
      0.802 +
      0.047 * bell(z + 1.23, 0.5) +
      0.074 * bell(z - 1.2, 0.51) -
      0.115 * smooth(1.56, L, Math.abs(z)) -
      0.049 * (1 - smooth(0, 0.27, t)) -
      0.043 * smooth(0.8, 1, t) +
      0.008 * bell(t - 0.78, 0.042)
    );
  }
  function deck(z, q) {
    const hood = 1 - smooth(-0.55, -0.26, z);
    const ridge = 0.024 * bell(Math.abs(q) - 0.69, 0.13) * hood;
    return [q * flank(z, 1), shoulder(z) + 0.045 * (1 - q ** 6) + ridge, z];
  }
  const stations = Array.from({ length: 75 }, (_, i) => mix(-L, L, i / 74));
  for (const a of axles) for (let j = 0; j <= 22; j++) stations.push(a + arch * cos((j * pi) / 22));
  stations.sort((a, b) => a - b);
  const n = stations.length - 1,
    station = (u) => stations[Math.round(n * u)];
  panel(paint, 36, 32, (u, v) => deck(mix(-L, -0.29, u), 2 * v - 1));
  panel(paint, 24, 28, (u, v) => deck(mix(0.99, L, u), 2 * v - 1));
  piece(cube, P.dark, 0, 0.33, 0, 1.26, 0.33, 3.8);
  for (const f of [-1, 1]) {
    panel(paint, n, 18, (u, v) => {
      const z = station(u);
      let low = 0.159;
      for (const a of axles) if (Math.abs(z - a) < arch - 1e-6) low = R + Math.sqrt(arch ** 2 - (z - a) ** 2);
      const y = mix(low, shoulder(z), v);
      return [f * flank(z, (y - 0.159) / (shoulder(z) - 0.159)), y, z];
    });
    for (const a of axles) wheelArch(shell, 0.67 * f, R, a, arch);
    panel(paint, 24, 5, (u, v) => deck(mix(-0.29, 0.99, u), f * (1 - v * 0.13)));
    panel(P.trim, 24, 5, (u, v) => {
      const [x, y, z] = deck(mix(-0.29, 0.99, u), f * 0.87);
      return [x, y - v * 0.36, z];
    });
    const side = (z, y) => [f * (flank(z, (y - 0.159) / (shoulder(z) - 0.159)) + 0.004), y, z];
    // Continuous hood shut line and cut lines around the doors.
    seam(
      shell,
      Array.from({ length: 24 }, (_, i) => deck(mix(-L, -0.29, i / 23), f * mix(0.36, 0.78, i / 23))),
      0.007,
      P.trim,
      0.002,
    );
    const outline = [
      [-0.294, 0.79],
      [-0.275, 0.42],
      [-0.22, 0.28],
      [0.48, 0.28],
      [0.56, 0.31],
      [0.73, 0.65],
      [0.74, 0.81],
    ];
    for (let i = 1; i < outline.length; i++) {
      const [z0, y0] = outline[i - 1],
        [z1, y1] = outline[i];
      panel(P.trim, 10, 1, (u, v) => side(mix(z0, z1, u) + (v - 0.5) * 0.009, mix(y0, y1, u) + (v - 0.5) * 0.009));
    }
    pad(paint, 0.773 * f, 0.194, 0, 0.055, 0.067, 1.67, 0.022);
    piece(round, P.trim, 0.836 * f, 0.694, 0.538, 0.014, 0.028, 0.101);
    piece(round, P.chrome, 0.849 * f, 0.698, 0.538, 0.013, 0.012, 0.079);
    // Three horizontal blades and enamel badge in each bonnet vent.
    piece(round, P.dark, 0.823 * f, 0.64, -0.559, 0.033, 0.091, 0.204);
    for (let j = -1; j <= 1; j++) piece(round, P.chrome, 0.855 * f, 0.64 + 0.037 * j, -0.552, 0.01, 0.009, 0.164);
    piece(round, P.trim, 0.865 * f, 0.643, -0.658, 0.011, 0.05, 0.05);
    piece(round, P.blue, 0.875 * f, 0.643, -0.658, 0.004, 0.036, 0.036);
    piece(round, P.amber, 0.825 * f, 0.549, -0.389, 0.012, 0.022, 0.038);
    bone(shell, P.trim, [0.721 * f, 0.801, -0.134], [0.865 * f, 0.878, -0.147], 0.022);
    piece(round, paint, 0.881 * f, 0.896, -0.144, 0.111, 0.063, 0.078);
    piece(round, P.alloy, 0.879 * f, 0.9, -0.095, 0.092, 0.049, 0.036);
  }
  // Nose and tail caps, with the license plate on the bumper below the grilles.
  for (const f of [-1, 1]) {
    panel(paint, 32, 14, (u, v) => {
      const q = u * 2 - 1,
        z = L * f,
        y = mix(0.159, deck(z, q)[1], v);
      return [q * flank(z, (y - 0.159) / (shoulder(z) - 0.159)), y, z + f * 0.027 * (1 - q * q) * sin(v * pi)];
    });
    pad(paint, 0, 0.353, f * 1.933, 1.453, 0.184, 0.128, 0.071);
  }
  pad(P.dark, 0, 0.237, -1.994, 0.82, 0.078, 0.024, 0.035);
  for (const f of [-1, 1]) {
    pad(P.chrome, 0.149 * f, 0.545, -1.969, 0.254, 0.142, 0.023, 0.052);
    pad(P.dark, 0.149 * f, 0.545, -1.989, 0.231, 0.123, 0.012, 0.047);
    for (let j = -3; j <= 3; j++)
      piece(cube, P.alloy, f * 0.149 + j * 0.026, 0.545, -2.011, 0.008, 0.109 - Math.abs(j) * 0.007, 0.008);
    const lamp = pad(P.glass, f * 0.49, 0.543, -1.958, 0.347, 0.129, 0.048, 0.052);
    lamp.rotation.z = f * 0.061;
    for (let j = 0; j < 2; j++) {
      const x = f * (0.405 + 0.122 * j),
        y = 0.535 + 0.012 * j;
      piece(round, P.chrome, x, y, -1.998, 0.064, 0.055, 0.016);
      piece(round, P.lamp, x, y, -2.009, 0.047, 0.044, 0.011);
    }
    piece(round, P.amber, 0.636 * f, 0.555, -1.992, 0.033, 0.053, 0.013);
    pad(P.trim, 0.549 * f, 0.271, -1.995, 0.159, 0.079, 0.014, 0.031);
    piece(round, P.white, 0.549 * f, 0.273, -2.014, 0.06, 0.025, 0.01);
    pad(P.red, 0.531 * f, 0.693, 1.969, 0.306, 0.138, 0.049, 0.06).rotation.z = f * 0.087;
    pad(P.amber, 0.573 * f, 0.718, 2.003, 0.172, 0.037, 0.009, 0.015);
    piece(round, P.white, 0.432 * f, 0.704, 2.007, 0.042, 0.022, 0.007);
    piece(round, P.red, 0.559 * f, 0.393, 2.006, 0.082, 0.021, 0.01);
  }
  for (const x of [-0.54, -0.453]) {
    piece(trunk, P.chrome, x, 0.191, 1.917, 0.039, 0.224, 0.039).rotation.x = pi / 2;
    piece(trunk, P.dark, x, 0.191, 2.029, 0.032, 0.006, 0.032).rotation.x = pi / 2;
  }
  piece(round, paint, 0, 0.839, 1.813, 0.263, 0.029, 0.074);
  piece(round, P.red, 0, 0.853, 1.845, 0.23, 0.012, 0.027);
  piece(round, P.trim, 0, 0.669, -1.921, 0.049, 0.014, 0.048);
  piece(round, P.blue, 0, 0.678, -1.921, 0.034, 0.009, 0.033);
  piece(round, P.trim, 0, 0.756, 1.973, 0.049, 0.048, 0.01);
  piece(round, P.blue, 0, 0.756, 1.982, 0.036, 0.035, 0.005);
  // Sculpted cowl, clear curved windscreen and folding fabric roof behind seats.
  const screen = (q, v) => [
    q * mix(0.702, 0.611, v),
    mix(0.795, 1.285, v) - 0.025 * q * q,
    mix(-0.317, 0.123, v) + 0.091 * q * q,
  ];
  panel(clearGlass, 26, 6, (u, v) => screen(2 * u - 1, v));
  for (const v of [0, 1])
    for (let i = 0; i < 10; i++) bone(shell, P.trim, screen(i / 5 - 1, v), screen((i + 1) / 5 - 1, v), 0.023);
  for (const f of [-1, 1]) rod(shell, paint, screen(f, 0), screen(f, 1), 0.033);
  pad(P.trim, 0, 0.799, -0.17, 1.34, 0.117, 0.277, 0.051);
  pad(P.trim, -0.341, 0.889, -0.14, 0.36, 0.103, 0.154, 0.048);
  pad(P.trim, 0, 1.197, 0.164, 0.195, 0.054, 0.023, 0.019);
  pad(P.trim, 0, 0.7, 0.907, 1.33, 0.364, 0.152, 0.055);
  pad(P.tyre, 0, 0.906, 1.067, 1.367, 0.085, 0.282, 0.041);
  pad(P.trim, 0, 0.561, 0.34, 0.19, 0.16, 1.014, 0.045);
  bone(shell, P.chrome, [0, 0.613, 0.134], [0, 0.738, 0.151], 0.013);
  piece(round, P.dark, 0, 0.742, 0.15, 0.036, 0.042, 0.036);
  for (const f of [-1, 1]) {
    const x = f * 0.342;
    pad(saddle, x, 0.497, 0.455, 0.481, 0.105, 0.541, 0.052);
    pad(saddle, x, 0.771, 0.714, 0.493, 0.553, 0.107, 0.081).rotation.x = 0.15;
    pad(saddle, x, 1.085, 0.766, 0.253, 0.146, 0.11, 0.061);
    for (const v of [-1, 1]) piece(round, saddle, x + v * 0.193, 0.779, 0.65, 0.056, 0.241, 0.077).rotation.x = 0.15;
    piece(new T.TorusGeometry(0.181, 0.032, 8, 24, pi), P.chrome, x, 0.963, 0.923);
    for (const v of [-1, 1]) bone(shell, P.chrome, [x + 0.181 * v, 0.826, 0.923], [x + 0.181 * v, 0.964, 0.923], 0.032);
  }
  const wheel = piece(new T.TorusGeometry(0.162, 0.017, 8, 28), P.trim, -0.342, 0.86, 0.148);
  wheel.rotation.x = -0.36;
  model(wheel, cube, P.trim, 0, 0, 0, 0.321, 0.031, 0.03);
  model(wheel, cube, P.trim, 0, -0.077, 0, 0.033, 0.148, 0.029);
  model(wheel, round, P.dark, 0, 0, 0, 0.067, 0.057, 0.036);
  bone(shell, P.trim, [-0.342, 0.86, 0.148], [-0.342, 0.747, -0.111], 0.041);
  compact(shell);
  for (const m of shell.children) if (m.isMesh) m.material.side = T.DoubleSide;
  plateMesh(shell, plate, 0.371, -2.014, pi);
  plateMesh(shell, plate, 0.604, 1.988, 0);
  // Joonas wears his shop uniform. Keep the vertex-coloured skin out of compact().
  const driver = new T.Group(),
    look = giverLooks.Joonas;
  shell.add(driver);
  driver.position.set(-0.342, -0.536, 0.548);
  driver.rotation.y = pi;
  flesh(driver, bodyGeo("torso", look));
  const head = flesh(driver, bodyGeo("head", look));
  head.position.set(0, 1.66, 0.018);
  const details = new T.Group();
  head.add(details);
  headExtras(details, look);
  model(details, cube, P.white, 0, 0.079, 0.104, 0.052, 0.029, 0.008);
  compact(details);
  const arms = new T.Group();
  driver.add(arms);
  for (const f of [-1, 1]) {
    const elbow = [0.207 * f, 1.245, 0.164],
      hand = [0.145 * f, 1.439, 0.403];
    bone(arms, look.coat, [0.184 * f, 1.411, 0.012], elbow, 0.067);
    bone(arms, 0xc98f6b, elbow, hand, 0.041);
    model(arms, round, 0xc98f6b, ...hand, 0.044, 0.047, 0.043);
    bone(arms, look.legs, [0.101 * f, 1.052, 0], [0.124 * f, 1.106, 0.379], 0.094);
  }
  bone(arms, P.trim, [-0.184, 1.45, 0.055], [0.105, 1.042, 0.149], 0.016);
  model(arms, cube, P.white, 0.107, 1.353, 0.14, 0.087, 0.043, 0.01);
  compact(arms);
  const wheels = axles.flatMap((z) =>
    [-1, 1].map((f) => {
      const steer = new T.Group();
      steer.position.set(f * (z < 0 ? 0.736 : 0.749), R, z);
      car.add(steer);
      return { steer: z < 0 ? steer : null, wheel: alloyWheel(steer, R, f, z < 0 ? 0.103 : 0.115, 5, P.alloy) };
    }),
  );
  contact(car, 2.04, 4.35, 0.86);
  car.userData = {
    shell,
    wheels,
    driver,
    look: [colour, plate, "z3"],
    kit: { name: "BMW Z3", wheel: R, base: 2.45, top: 40, pull: 6.4, tone: 1, roof: 1.3 },
  };
  scene.add(car);
  return car;
}
