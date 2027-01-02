// Heltermaa harbour: the terminal quay, approach lanes, car park and terminal house.
// Laid out after the real harbour at real size in local metres: a runs out to sea from the ferry ramp,
// b to the west of it. The mapped apron and quay come from real-quays.js (© OpenStreetMap, ODbL).
// Keeps within 35 m of the ferry axis: beyond that belongs to the small craft basin.
const QUAY_TOP = 0.14, QUAY_BEAM = 4.5; // The game's ferry is narrower than the mapped berth.
var quayDeck, harbourSpot; // var: inside() asks before this file has run.
function onQuay(x, z) {
  return !!quayDeck?.(x, z);
}
// The mapped quay is 112 m long and would run past the inlet: 3/4 of it here, berth edge unchanged.
const quayFit = ([a, b]) => [a * 0.73, -11 + QUAY_BEAM + (b + 11 - QUAY_BEAM) * 0.75];
function harbourClip(points, [a0, a1, b0, b1]) {
  for (const [axis, limit, sign] of [[0, a0, 1], [0, a1, -1], [1, b0, 1], [1, b1, -1]]) {
    const out = [], within = (p) => (p[axis] - limit) * sign >= 0;
    points.forEach((q, i) => {
      const p = points.at(i - 1);
      if (within(p) !== within(q)) {
        const t = (limit - p[axis]) / (q[axis] - p[axis]);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
      if (within(q)) out.push(q);
    });
    points = out;
  }
  return points;
}
// The compressed island: on the shore by places[7] that arrival.js measures.
function makeHarbour() {
  const measured = measureHarbour();
  if (!measured) return;
  harbourSpot = measured;
  const { ux, uz, shore } = measured, [hx, hz] = places[7];
  // The ferry's lowered ramp rests just past the edge of the quay.
  const ox = hx + ux * (shore + 2), oz = hz + uz * (shore + 2);
  const { at, local, isDeck } = buildHarbour(ox, oz, Math.atan2(uz, ux), quayFit);
  // The terrain must not poke through the concrete, and grass does not grow on it.
  for (let j = Math.floor((oz - 130 - MAP.z) / CELL); j < (oz + 130 - MAP.z) / CELL; j++)
    for (let i = Math.floor((ox - 130 - MAP.x) / CELL); i < (ox + 130 - MAP.x) / CELL; i++)
      if (isDeck(...local(MAP.x + i * CELL, MAP.z + j * CELL))) heights[j * GW + i] = Math.min(heights[j * GW + i], 0);
  for (const [a0, a1, b0, b1] of [[-46, 0, -14, 14], [-34, -2, 14, 28]]) {
    const [x, z] = at((a0 + a1) / 2, (b0 + b1) / 2);
    pavements.push([x, z, (b1 - b0) / 2 + 1, (a1 - a0) / 2 + 1]);
  }
  harbourSpot.quay = at(-4, 0);
  harbourSpot.mooring = at(48, 16); // Open water west of the berth, clear of the ferry.
}
// Everything in metres round (ox, oz), where the ramp rests; heading is atan2(z, x) of the way out to sea.
// For the 1:1 island: buildHarbour(17297.33, 14611.69, -0.526) is the mapped ramp. fit shrinks the quay.
function buildHarbour(ox, oz, heading, fit = (p) => p) {
  const ux = cos(heading), uz = sin(heading);
  const at = (a, b) => [ox + ux * a - uz * b, oz + uz * a + ux * b];
  const local = (x, z) => [(x - ox) * ux + (z - oz) * uz, (z - oz) * ux - (x - ox) * uz];
  const wet = (a, b) => ground(...at(a, b)) < SEA - 0.1 && !onQuay(...at(a, b));
  const port = new T.Group();
  port.position.set(ox, 0, oz);
  port.rotation.y = Math.atan2(-uz, ux);
  scene.add(port);

  const ring = (points) => [points.flat()];
  const rect = (a0, a1, b0, b1) => ring([[a0, b0], [a1, b0], [a1, b1], [a0, b1]]);
  const lift = new T.Group();
  lift.position.y = QUAY_TOP - 0.022;
  port.add(lift);
  const isDeck = buildRealQuays(lift, T, { isWater: wet, nearRoad: (a, b) => a < 1 && Math.abs(b) < 5, heightAt: () => 0 }, (surfaces) => {
    // The ramp end of the mapped apron, moved to this quay: the real frame is detailHarbours'.
    const ax = 17297.33, az = 14611.69, c = cos(0.526), n = sin(0.526);
    const apron = surfaces[0].find(([r]) => r.some((x, i) => !(i % 2) && Math.hypot(x - ax, r[i + 1] - az) < 12))[0];
    const mapped = [];
    for (let i = 0; i < apron.length; i += 2) {
      const dx = apron[i] - ax, dz = apron[i + 1] - az;
      mapped.push([dx * c - dz * n, dx * n + dz * c + QUAY_BEAM]);
    }
    return [[
      ring(harbourClip(mapped, [-46, 0, -14, 14])), // Approach and lanes.
      ring(harbourClip(mapped, [0, 114, -33, -11 + QUAY_BEAM]).map(fit)), // The long quay with its pointed end.
      rect(-34, -2, 14, 28), // Forecourt of the terminal.
    ], []];
  });
  quayDeck = (x, z) => Math.abs(x - ox) < 130 && Math.abs(z - oz) < 130 && isDeck(...local(x, z));
  // A collision box in quay coordinates, cut small so it follows the quay's angle.
  const wall = (a, b, long, wide) => {
    const m = Math.ceil(long / 0.8), n = Math.ceil(wide / 0.8);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++) {
        const [x, z] = at(a + ((i + 0.5) / m - 0.5) * long, b + ((j + 0.5) / n - 0.5) * wide);
        obstacles.push([x, z, Math.max(0.15, long / m / 2), Math.max(0.15, wide / n / 2)]);
      }
  };

  // Check-in booths and queue lanes, as at the mapped terminal.
  const queue = detailHarbours(port, T, {}, [-30, 9.4, 0, 2, "ROHUKÜLA", -6, 27]);
  for (const { x, z, w, d } of queue.barriers) wall(x, z, w * 2, d * 2);

  // Everything painted, and the repeated hardware, as instances of one box, rock and post each.
  const shapes = [cube, new T.IcosahedronGeometry(0.8, 0), new T.CylinderGeometry(0.5, 0.5, 1, 10)];
  const batches = shapes.map(() => []), pose = new T.Object3D();
  const put = (shape, colour, a, y, b, w, h, d, turn = 0) => {
    pose.position.set(a, y, b);
    pose.rotation.set(shape === 1 ? turn : 0, turn, 0);
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    batches[shape].push([pose.matrix.clone(), new T.Color(colour)]);
  };
  const paint = (a, b, long, wide, colour = 0xe9e7dc, lift = 0.008) => put(0, colour, a, QUAY_TOP + lift, b, long, 0.012, wide);
  // Two-way approach with a dashed middle, a crossing and marked parking.
  paint(-23, 0, 46, 10, 0x4d5054);
  for (const b of [-4.6, 4.6]) paint(-23, b, 46, 0.14, 0xe9e7dc, 0.016);
  for (let a = -44; a < -3; a += 4) paint(a, 0, 2, 0.14, 0xe9e7dc, 0.016);
  for (let b = -4; b <= 4; b += 1.15) paint(-24, b, 3.2, 0.6, 0xf4f2ea, 0.022);
  for (let a = -36; a <= -3; a += 3) paint(a, -10.4, 0.12, 5.4);
  // Fenders on the berth and beside the ramp.
  for (let a = 4; a <= 60; a += 4) put(2, 0x17191b, a, -0.2, -6.35, 0.7, 1, 0.5);
  for (const b of [-5, 5]) put(2, 0x17191b, 0.3, -0.25, b, 0.5, 0.9, 0.9);
  // Lamp posts along the approach and the quay.
  for (const [a, b] of [[-38, -5.6], [-18, -5.6], [-4, -5.6], [-38, 4.9], [-4, 4.9], [10, -14], [27, -17], [45, -19], [64, -13]]) {
    if (!isDeck(a, b)) continue;
    put(2, 0x70787f, a, 3.4, b, 0.18, 6.6, 0.18);
    put(0, 0xe8eef2, a, 6.75, b, 0.9, 0.2, 0.4);
    wall(a, b, 0.3, 0.3);
  }
  // Boulders against the open sides of the quay.
  let seed = 71;
  const rand = () => ((seed = (seed * 48271) % 2147483647), seed / 2147483647); // Not rnd(): it would move the island's scenery.
  for (const [line, wide] of [
    [[[1, 14.6], [-9, 14.6]], 2],
    [[[2, -33.4], [65, -33.4], [114, -13.8]].map(fit), 2], // The mapped seaward side.
  ])
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1], [p, q] = line[i], long = Math.hypot(p - a, q - b);
      for (let t = 0; t < long; t += 0.7)
        for (let k = 0; k < wide; k++) {
          const u = a + ((p - a) * t) / long + (rand() - 0.5) * 0.9, v = b + ((q - b) * t) / long + (rand() - 0.5) * 0.9;
          if (isDeck(u, v) || !wet(u, v)) continue;
          const size = 0.7 + rand() * 0.6;
          put(1, [0x8d8a83, 0x77746e, 0x9c968c][Math.floor(rand() * 3)], u, SEA + rand() * 0.2, v, size, size * 0.7, size, rand() * 6);
        }
    }

  // The terminal: white brick, steep red roof, its front and name towards the lanes.
  const house = new T.Group(), roof = 0xa8322a, dark = 0x2d3a42;
  port.add(house);
  const slab = (colour, a, y, b, w, h, d) => model(house, cube, colour, a, y, b, w, h, d);
  const gable = (a, y, b, long, wide, high) => {
    const shape = new T.Shape([new T.Vector2(-wide / 2, 0), new T.Vector2(wide / 2, 0), new T.Vector2(0, high)]);
    const geo = new T.ExtrudeGeometry(shape, { depth: long, bevelEnabled: false });
    geo.translate(0, 0, -long / 2);
    model(house, geo, roof, a, y, b).rotation.y = pi / 2;
  };
  slab(0x8d8a83, -18, 0.3, 22.5, 20.2, 0.6, 9.2);
  slab(0xeceae3, -18, 2.2, 22.5, 20, 3.8, 9);
  gable(-18, 4.1, 22.5, 21, 10.6, 3.6);
  for (let y = 0.8; y < 4; y += 0.4) slab(0xd2cfc6, -18, y, 22.5, 20.12, 0.035, 9.12);
  slab(0xeceae3, -11, 2.6, 17.4, 5.4, 4.6, 2.4); // The porch with the name.
  gable(-11, 4.9, 17.9, 6, 3.8, 1.7);
  slab(roof, -18, 3.55, 17.6, 20.4, 0.3, 1.1);
  for (const a of [-26.5, -24, -21.5, -19, -16.5]) {
    slab(dark, a, 2.1, 17.98, 1.4, 1.5, 0.08);
    slab(0xf8faf5, a, 2.1, 17.95, 0.07, 1.5, 0.08);
  }
  slab(dark, -11, 1.5, 16.18, 2.2, 2.4, 0.08);
  compact(house);
  wall(-18, 22.5, 20, 9);
  wall(-11, 17.4, 5.4, 2.4);
  const name = canvasTexture(768, 128, (g) => {
    g.fillStyle = "#30363c";
    g.fillRect(0, 0, 768, 128);
    g.fillStyle = "#fff";
    g.font = "bold 96px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("HELTERMAA", 384, 68, 720);
  });
  const board = new T.MeshStandardMaterial({ map: name, roughness: 0.6 });
  model(port, new T.PlaneGeometry(5, 0.85), board, -11, 3.9, 16.14).rotation.y = pi;

  shapes.forEach((geo, i) => {
    const mesh = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), batches[i].length);
    batches[i].forEach(([matrix, colour], j) => {
      mesh.setMatrixAt(j, matrix);
      mesh.setColorAt(j, colour);
    });
    mesh.receiveShadow = true;
    mesh.castShadow = i > 0;
    port.add(mesh);
  });

  // Cars queue for the ferry and stand in the car park. The middle stays free for the road.
  const seaward = Math.atan2(-ux, -uz);
  for (const [a, b, turn, colour, kind] of [
    [-21, 7.4, 0, 0x8c1f1a, "e36"], [-15, 7.4, 0, 0x2d4f78, "van"], [-8, 7.4, 0, 0xd9d6cd, "e36"], [-19, 11.4, 0, 0x3d4247, "e36"],
    [-34.5, -10.4, -pi / 2, 0x556b3a, "e36"], [-31.5, -10.4, -pi / 2, 0xb9bcc0, "e36"], [-16.5, -10.4, -pi / 2, 0x20252b, "e36"],
  ]) {
    const car = blenderCar(colour, `${Math.round(100 - a * 7)} HLT`, kind), [x, z] = at(a, b);
    car.position.set(x, QUAY_TOP, z);
    car.rotation.y = seaward + turn;
    wall(a, b, turn ? 2 : 4.4, turn ? 4.4 : 2);
  }
  [[-14, 14.6, 0x2c5a68], [-8.5, 15.2, 0x8c4a2f], [-26, 5, 0xd9a52c], [20, -9, 0xe0a428], [-27, -6.5, 0x4a4f63]].forEach(([a, b, coat], i) => {
    const one = person(...at(a, b), { coat, long: i % 2 === 1, slim: i % 2 === 1 });
    one.g.rotation.y = seaward + i * 1.7;
  });
  return { at, local, isDeck };
}
