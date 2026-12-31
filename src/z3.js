// Two-seat roadster. Local origin is between the axles, with the nose at -Z.
function makeZ3() {
  const colour = 0x70c4ed,
    plate = "003 JON",
    P = carParts;
  const car = new T.Group(),
    shell = new T.Group();
  car.add(shell);
  detailMaterials();
  const paint = carGloss(new T.MeshPhysicalMaterial({
    color: colour,
    roughness: 0.27,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  }), "paint");
  const saddle = new T.MeshStandardMaterial({ color: 0xb26b40, roughness: 0.72 });
  const piece = (g, m, ...p) => model(shell, g, m, ...p);
  const pad = (m, x, y, z, w, h, d, r) => piece(rounded(w, h, d, r), m, x, y, z);
  const { at } = carBodies.z3, { axles, wheel: R } = at;
  // Body, windscreen frame and wheels come from tools/make_cars.py. This file adds the open cockpit and Joonas.
  piece(cube, P.dark, 0, 0.33, 0, 1.2, 0.33, 3.4);
  for (const f of [-1, 1]) for (const a of axles) wheelArch(shell, 0.67 * f, R, a, at.arch);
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
  modelledBody(shell, "z3", paint);
  plateMesh(shell, plate, ...at.plates[0], pi);
  plateMesh(shell, plate, ...at.plates[1], 0);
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
  const wheels = blenderWheels(car, at, paint);
  contact(car, 2.04, 4.35, 0.86);
  car.userData = {
    shell,
    wheels,
    driver,
    look: [colour, plate, "z3"],
    kit: { name: "WMB Z3", top: 40, pull: 6.4, tone: 1, ...at },
  };
  scene.add(car);
  return car;
}
