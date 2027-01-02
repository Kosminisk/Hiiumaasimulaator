// Heltermaa small craft harbour beside the ferry, and the bronze man and goat on the shore.
// Local metres from places[7]: u runs out to sea, v along the shore.
function makeMarina() {
  const harbour = arrivalHarbour();
  if (!harbour) return;
  const [hx, hz] = places[7], { ux, uz } = harbour, turn = Math.atan2(ux, uz);
  const at = (u, v) => [hx + ux * u - uz * v, hz + uz * u + ux * v];
  const marina = new T.Group(), wood = mat(0x8a6a48), pale = mat(0xe8e6df);
  const deck = (u, v, long, wide, along) => { // A pontoon; `along` runs out to sea.
    const [x, z] = at(u, v);
    model(marina, cube, wood, x, SEA + 0.35, z, wide, 0.25, long).rotation.y = along ? turn : turn + pi / 2;
    for (let d = -long / 2; d <= long / 2; d += 4) {
      const [a, b] = at(u + (along ? d : 0), v + (along ? 0 : d));
      model(marina, trunk, 0x3c3128, a, SEA, b, 0.18, 1.3, 0.18);
    }
    piers.push([x, z, Math.atan2(along ? uz : ux, along ? ux : -uz), long / 2]);
  };
  deck(170, -95, 48, 2.4, true);
  for (const u of [162, 174, 186]) deck(u, -95, 20, 1.4, false);
  // Boats lie between the fingers; every other one carries a mast.
  const berths = [[168, -101], [168, -89], [180, -101], [180, -89], [192, -101]];
  berths.forEach(([u, v], i) => {
    const boat = boatModel([0x1f4e79, 0xa8322a, 0x1f6b52, 0xd8a31a, 0x20303c][i], ["ELLA", "LEIGE", "TUUL", "KAJAKAS", "HÜLGE"][i]);
    const [x, z] = at(u, v);
    boat.position.set(x, SEA, z);
    boat.rotation.y = turn + (v < -95 ? -pi / 2 : pi / 2);
    scene.add(boat);
    if (i % 2) return;
    model(marina, trunk, pale, x, SEA + 4, z, 0.07, 7, 0.07);
    model(marina, cube, pale, x, SEA + 1.9, z, 0.09, 0.22, 2.6).rotation.y = boat.rotation.y;
  });
  // Stone breakwater round the seaward and outer side, open towards the ferry.
  const stones = [];
  for (let v = -140; v <= -74; v += 1.6) stones.push([200, v]);
  for (let u = 160; u <= 200; u += 1.6) stones.push([u, -140]);
  const rock = new T.InstancedMesh(new T.DodecahedronGeometry(1.5), mat(0x8c8983), stones.length * 2), tmp = new T.Object3D();
  stones.forEach(([u, v], i) => [0, 1].forEach((row) => {
    const [x, z] = at(u + sin(i * 7 + row) * 0.7, v + cos(i * 5 + row) * 0.7);
    tmp.position.set(x + row, SEA + 0.1 - row * 0.5, z);
    tmp.rotation.set(i, i * 2.3 + row, i * 0.7);
    tmp.scale.setScalar(0.7 + 0.35 * Math.abs(sin(i * 3 + row)));
    tmp.updateMatrix();
    rock.setMatrixAt(i * 2 + row, tmp.matrix);
  }));
  scene.add(rock);
  for (const [u, v, half, t] of [[200, -107, 33, Math.atan2(ux, -uz)], [180, -140, 20, Math.atan2(uz, ux)]]) piers.push([...at(u, v), t, half]);
  compact(marina);
  scene.add(marina);
  makeHarbourStatue(...clearSpot(...at(32, -30), 4, 2.5), turn);
}
function makeHarbourStatue(x, z, turn) {
  // The man points to sea, the goat stands on its hind legs beside him.
  const statue = new T.Group(), bronze = mat(0x3f4b45);
  const part = (a, b, r) => rod(statue, bronze, a, b, r);
  const ball = (px, py, pz, w, h = w, d = w) => model(statue, round, bronze, px, py, pz, w, h, d);
  model(statue, cube, 0x77736b, 0.35, 0.2, 0, 2.6, 0.4, 1.4);
  for (const f of [-0.16, 0.16]) part([-0.5 + f, 0.4, 0], [-0.5 + f * 0.6, 1.35, 0], 0.11);
  part([-0.5, 1.3, 0], [-0.5, 2.15, 0], 0.27);
  ball(-0.5, 2.43, 0, 0.18);
  model(statue, cube, bronze, -0.5, 2.6, 0.04, 0.42, 0.08, 0.46);
  part([-0.72, 2.05, 0], [-0.86, 1.35, 0.05], 0.08);
  part([-0.3, 2.02, 0], [0.35, 2.2, 0.55], 0.08);
  for (const f of [-0.18, 0.18]) {
    part([0.9, 0.4, f], [1.05, 0.85, f], 0.07); // Hind legs.
    part([1.05, 0.85, f], [0.88, 1.15, f], 0.09);
    part([0.75, 1.8, f], [0.42, 1.55, f], 0.055); // Front legs in the air.
    part([0.6, 2.38, f * 0.5], [0.76, 2.62, f], 0.03); // Horns.
  }
  part([0.92, 1.1, 0], [0.72, 1.95, 0], 0.24);
  part([0.72, 1.9, 0], [0.56, 2.28, 0], 0.11);
  ball(0.46, 2.32, 0, 0.14, 0.14, 0.14);
  ball(0.33, 2.24, 0, 0.09);
  compact(statue);
  statue.position.set(x, ground(x, z), z);
  statue.rotation.y = turn - pi / 2; // +x of the figures faces inland, the raised arm out over the water.
  scene.add(statue);
  obstacles.push([x, z, 1.4, 1.4]);
}
