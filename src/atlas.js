// The rest of the island: villages, sights and harbours at their real positions.
// Map units come from real coordinates: x = (longitude - 22) * 1000, z = (59.12 - latitude) * 1930.
// The road list itself is in game.html. Road numbers follow the real road register.
const villages = [
  ["Kõrgessaare", 474, 280], ["Reigi", 512, 318], ["Luidja", 392, 364], ["Kalana", 98, 384],
  ["Lehtma", 676, 118], ["Palade", 872, 330], ["Hellamaa", 934, 384], ["Suuremõisa", 948, 474],
  ["Sarve", 1034, 530], ["Vaemla", 842, 526], ["Kassari", 826, 630], ["Orjaku", 790, 640],
  ["Jausa", 690, 690], ["Emmaste", 622, 752], ["Nurste", 512, 668], ["Mänspäe", 516, 612],
  ["Männamaa", 648, 500], ["Valgu", 676, 540], ["Tubala", 722, 336],
].map(([name, x, z]) => [name, ...worldAt(x, z)]);
const landmarks = [
  { name: "Suuremõisa loss", at: [930, 462], kind: "Vaatamisväärsus", icon: "♜", note: "Barokne mõisahäärber pargi keskel" },
  { name: "Pühalepa kirik", at: [925, 432], kind: "Vaatamisväärsus", icon: "✝", note: "Saare vanim kivikirik" },
  { name: "Kassari kabel", at: [850, 628], kind: "Vaatamisväärsus", icon: "✝", note: "Valge kivikabel roogkatusega" },
  { name: "Vaemla villavabrik", at: [858, 532], kind: "Vaatamisväärsus", icon: "⚙", note: "Vana vabrik, kus kedratakse lõnga" },
  { name: "Ristimägi", at: [664, 272], kind: "Vaatamisväärsus", icon: "✝", note: "Esmakordne tulija jätab siia risti" },
  { name: "Hiiumaa Eiffeli torn", at: [522, 330], kind: "Vaatamisväärsus", icon: "A", note: "Käsitsi ehitatud puidust torn Reigis" },
  { name: "Kärdla lennujaam", at: [840, 256], kind: "Transport", icon: "✈", note: "Lennuk ootab rajal. Astu ligi ja vajuta F" },
  { name: "Orjaku sadam", at: [792, 654], kind: "Transport", icon: "⚓", note: "Jahid ja mootorpaat, millega saab merele" },
  { name: "Viskoosa", at: [462, 262], kind: "Vaatamisväärsus", icon: "⌂", note: "Vana kivist tehasehoone Kõrgessaares" },
  { name: "Sääretirp", at: [808, 687], kind: "Vaatamisväärsus", icon: "≈", note: "Kitsas kruusane neem Kassari lõunatipus" },
];
landmarks.forEach(({ at }) => widen(at));
// This plot is measured in world metres and already beside the airport.
const driftPad = [780, 309, 32, 29], driftAccess = [780, 271.5, 4.2, 8.5];
landmarks.push({
  name: "Driftiplats", at: [780, 286], kind: "Vaatamisväärsus", icon: "D",
  note: "Harjuta külglibisemist lennujaama kõrval. Otsi teelt silti „DRIFTIPLATS“.",
});
const shields = [["80", 270, 376], ["80", 640, 267], ["80", 905, 324], ["81", 733, 379], ["83", 832, 531], ["83", 640, 716], ["84", 507, 510]].map(([n, x, z]) => [n, ...worldAt(x, z)]);
const runway = [901, 246, 100, 4.5]; // Middle and half size.
const takeOff = [829, 1059]; // Open ground without forest along the runway.
const piers = []; // Middle, direction and half length, so that boats keep clear.
const jailhouse = worldAt(812, 384); // Middle of the prison yard, see prison.js.
// Level ground without forest: x, z and extra radius.
const flatSpots = [[660,110,66], [660,40,45], [615,182,32],...villages.map(([, x, z]) => [x, z, 0]), ...landmarks.filter((one) => one.name !== "Ristimägi").map(({ at }) => [...at, 0]), [815, 246, 0], [845, 246, 0], [...jailhouse, 16], [driftPad[0], driftPad[1], 16]];
const pavements = [[...runway], [...jailhouse, 21.5, 16.5], driftPad, driftAccess];
const onDriftPad = (x, z) => Math.abs(x - driftPad[0]) < driftPad[2] && Math.abs(z - driftPad[1]) < driftPad[3];

function roomFor(x, z, w, d, gap = 3) {
  // Is there dry land, no road and no other building under this footprint?
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const u = x + a * w, v = z + b * d;
      if (!inside(u, v) || sample(shoreGap, u, v) < 5 || offRoad(u, v) < 4.8 || onTrack(u, v) < 3.6 || paved(u, v)) return false;
    }
  return !obstacles.some(([p, q, e, f]) => Math.abs(p - x) < e + w + gap && Math.abs(q - z) < f + d + gap);
}
function plot(x, z, w, d, gap) {
  for (let r = 0; r < 46; r += 2)
    for (let a = 0; a < 6.28; a += r ? 2.4 / r : 7) {
      const u = x + cos(a + r) * r, v = z + sin(a + r) * r;
      if (roomFor(u, v, w, d, gap)) return [u, v];
    }
  return null;
}
function hall(x, z, w, d, h, wall, look, roof, roofLook, floors = 1, frame = 0xf1eee4) {
  // A larger house with rows of windows on every side.
  house(x, z, w, d, h, wall, look, roof, roofLook);
  for (let side = 0; side < 4; side++) {
    const [wide, deep] = side % 2 ? [d, w] : [w, d], count = Math.floor(wide / 2.3);
    plan = quarterPlan(x, z, side);
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < count; i++) {
        const u = x + (i - (count - 1) / 2) * 2.25;
        // The door is here.
        if (!side && !f && Math.abs(u - x) < 1.2) continue;
        windowAt(u, 1.75 + f * 2.75, z + deep / 2 + 0.02, 1, 1.5, frame);
      }
  }
  plan = null;
  doorAt(x, z + d / 2 + 0.03, 1.4, 2.3, 0x4a3322);
  obstacles.push([x, z, w / 2 + 0.5, d / 2 + 0.5]);
}
const nameSigns = [];
function villageSign(name, x, z) {
  // Blue name board beside the closest road, readable from both directions.
  let best = null;
  for (const road of smoothRoads)
    for (let i = 1; i < road.length; i++) {
      const [a, b] = road[i - 1], u = road[i][0] - a, v = road[i][1] - b, L = Math.hypot(u, v) || 1;
      const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (L * L))), p = a + u * t, q = b + v * t, d = Math.hypot(p - x, q - z);
      if (!best || d < best.d) best = { d, p, q, u: u / L, v: v / L };
    }
  const { p, q, u, v } = best, sx = p - v * 5, sz = q + u * 5, y = ground(sx, sz);
  if (!inside(sx, sz)) return;
  nameSigns.push([sx, sz]);
  const map = canvasTexture(384, 88, (g, w, h) => {
    g.fillStyle = "#f4f6f8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1c58a7";
    g.fillRect(5, 5, w - 10, h - 10);
    g.fillStyle = "#fff";
    g.font = "700 48px Arial";
    g.textAlign = "center";
    g.fillText(name, w / 2, 61, w - 34);
  });
  const face = new T.MeshStandardMaterial({ map, roughness: 0.5 }), g = new T.Group();
  g.position.set(sx, y, sz);
  g.rotation.y = Math.atan2(u, v);
  scene.add(g);
  for (const f of [0, 1]) model(g, new T.PlaneGeometry(2.3, 0.53), face, 0, 1.75, f ? -0.03 : 0.03).rotation.y = f * pi;
  for (const f of [-0.85, 0.85]) model(g, trunk, 0x8b9094, f, 0.95, 0, 0.035, 1.9, 0.035);
}
function makeVillages() {
  const flat = (x, z, w, d, tone, look, y = 0.04) => {
    const m = model(scene, cube, look, x, y, z, w * 2, 0.04, d * 2);
    m.castShadow = false;
    return m;
  };
  // Landmarks first, so that the village houses leave room for them.
  const [loss, puhalepa, kabel, vabrik, ristid, eiffel, lennujaam, sadam, viskoosa] = landmarks;
  const put = (one, w, d) => (one.at = plot(...one.at, w, d, 2) || one.at);
  {
    const [x, z] = put(loss, 13, 6);
    hall(x, z, 13, 8, 5.7, 0xead9ae, "plaster", 0x8a3b2a, "tiles", 2);
    for (const f of [-1, 1]) hall(x + f * 9.4, z + 1, 5.6, 6.4, 3.2, 0xead9ae, "plaster", 0x8a3b2a, "tiles");
    // The gable over the door faces the visitor.
    fixed(gable, 0xead9ae, x, 5.9, z + 3.1, 3.2, 1.7, 5, pi / 2, surfaces.plaster);
    fixed(gable, 0x8a3b2a, x, 6.02, z + 3, 3.2, 1.82, 5.6, pi / 2, surfaces.tiles);
  }
  for (const [one, straw] of [[puhalepa, 0], [kabel, 1]]) {
    const [x, z] = put(one, 7, 4);
    hall(x, z, straw ? 8 : 11, 6, 3.7, 0xf0ede4, "plaster", straw ? 0xa89a82 : 0x6b3a2c, straw ? "thatch" : "tiles");
    const tall = straw ? 2.4 : 8, wide = straw ? 0.9 : 3.4, u = straw ? x : x - 6.4;
    fixed(cube, 0xf0ede4, u, tall / 2 + (straw ? 5 : 0), z, wide, tall, wide, 0, surfaces.plaster);
    fixed(cone, 0x3b3f42, u, tall + (straw ? 5.7 : 2), z, wide * 0.72, straw ? 1.4 : 4, wide * 0.72);
    block(0xd8b04a, u, tall + (straw ? 6.8 : 4.4), z, 0.08, 1, 0.08);
    block(0xd8b04a, u, tall + (straw ? 6.95 : 4.55), z, 0.5, 0.08, 0.08);
    if (!straw) obstacles.push([u, z, 2, 2]);
  }
  {
    const [x, z] = put(vabrik, 7, 5);
    hall(x, z, 12, 7.5, 5.6, 0xa9553f, "brick", 0x50565a, "metal", 2, 0xdcd6c4);
    fixed(trunk, 0x9b4a37, x + 4.6, 5.5, z - 2, 0.55, 11, 0.55, 0, surfaces.brick);
  }
  {
    const [x, z] = put(viskoosa, 8, 5);
    hall(x, z, 14, 8, 6, 0xb3a994, "concrete", 0x6b3a2c, "tiles", 2);
  }
  {
    // Hill of small wooden crosses.
    const [x, z] = put(ristid, 5, 4);
    for (let i = 0; i < 90; i++) {
      const a = lrnd() * 6.28, r = Math.sqrt(lrnd()) * 5, u = x + cos(a) * r, v = z + sin(a) * r * 0.8, h = 0.35 + lrnd() * 0.9, turn = lrnd() - 0.5;
      const tone = [0x8a6a45, 0x6d5136, 0xa58b63][i % 3];
      fixed(cube, tone, u, h / 2, v, 0.05, h, 0.05, turn);
      fixed(cube, tone, u, h * 0.72, v, h * 0.5, 0.05, 0.045, turn);
    }
  }
  {
    const [x, z] = put(eiffel, 4, 4), tower = new T.Group(), H = 17;
    scene.add(tower);
    tower.position.set(x, ground(x, z), z);
    const wide = (y) => 3.2 * (1 - y / H) ** 1.7 + 0.22;
    for (let i = 0; i < 9; i++) {
      const y = (i / 9) * H, n = ((i + 1) / 9) * H, a = wide(y), b = wide(n);
      for (const [p, q] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
        bone(tower, 0x7b5a38, [p * a, y, q * a], [p * b, n, q * b], 0.1);
        const e = q, f = -p; // Next corner around the tower.
        bone(tower, 0x8f6c45, [p * a, y, q * a], [e * b, n, f * b], 0.05);
        bone(tower, 0x8f6c45, [e * a, y, f * a], [p * b, n, q * b], 0.05);
        bone(tower, 0x8f6c45, [p * b, n, q * b], [e * b, n, f * b], 0.05);
      }
    }
    for (const y of [5.7, 11.3]) model(tower, cube, 0xa07a4e, 0, y, 0, wide(y) * 2.5, 0.14, wide(y) * 2.5);
    bone(tower, 0x7b5a38, [0, H, 0], [0, H + 2.2, 0], 0.05);
    compact(tower);
    obstacles.push([x, z, 3.6, 3.6]);
  }
  {
    // Airport: runway with markings and terminal. The aeroplane is in craft.js.
    const [rx, rz, w, d] = runway;
    flat(rx, rz, w, d, 0, mat(0x3c3f42));
    for (let i = -20; i <= 20; i++) flat(rx + i * 4.6, rz, 1.1, 0.12, 0, mat(0xecebe4), 0.07);
    for (const f of [-1, 1]) for (let i = -3; i <= 3; i++) flat(rx + f * (w - 2.4), rz + i * 1.1, 1.5, 0.28, 0, mat(0xecebe4), 0.07);
    const [x, z] = put(lennujaam, 6.5, 3);
    hall(x, z, 11, 4.8, 3.1, 0xdfe5e8, "metal", 0x3e5c74, "metal");
    board(x, 4, z + 3, 7, 0.8, lettering("KÄRDLA LENNUJAAM", "#1c3f63"), 0.35);
  }
  {
    // Boats rest on the water by the pier of Orjaku.
    let shore = null;
    const [a, b] = sadam.at;
    for (let r = 2; r < 40 && !shore; r += 1)
      for (let t = 0; t < 6.28 && !shore; t += 0.2) {
        const x = a + cos(t) * r, z = b + sin(t) * r;
        if (!inside(x, z) && sample(shoreGap, x, z) < -7 && [0.25, 0.5, 0.75, 1, 1.4].every((f) => offRoad(a + (x - a) * f, b + (z - b) * f) > 7)) shore = [x, z, t];
      }
    if (shore) {
      const [x, z, t] = shore, pier = new T.Group();
      scene.add(pier);
      pier.position.set((a + x) / 2, 0.12, (b + z) / 2);
      pier.rotation.y = -t;
      const long = Math.hypot(x - a, z - b) + 9;
      piers.push([(a + x) / 2, (b + z) / 2, t, long / 2]);
      model(pier, cube, surfaces.planks, 0, 0, 0, long, 0.14, 1.7);
      for (let i = -3; i <= 3; i++) for (const f of [-0.75, 0.75]) bone(pier, 0x5b412c, [(i / 6) * long, -1.6, f], [(i / 6) * long, 0.5, f], 0.08);
      for (let i = 0; i < 3; i++) {
        const boat = new T.Group(), hull = [0xf2f2ee, 0x24527a, 0xb8392f][i];
        pier.add(boat);
        boat.position.set(long / 2 - 1.5 - i * 3.1, -0.35, i % 2 ? 2.9 : -2.9);
        flesh(boat, sculpt("boat" + hull, 0.045, () => [
          [hull, [0, 0.25, -1.9], [0, 0.25, 1.4], 0.12, 0.62, 0.3, 1, 1.15],
          [0xe8e4d8, [0, 0.72, -1.1], [0, 0.72, 1.4], 0.12, 0.3, 0.05, 1, 1.7],
          [0xd9d3c2, [0, 0.95, -0.3], [0, 0.95, 0.6], 0.24, 0.27, 0.06],
        ]));
        bone(boat, 0xc9cdd0, [0, 0.7, -0.5], [0, 6, -0.5], 0.035);
        bone(boat, 0xc9cdd0, [0, 1.6, -0.5], [0, 1.6, 1.5], 0.03);
        bone(boat, 0xf4f3ee, [0, 1.72, -0.4], [0, 1.72, 1.4], 0.09);
      }
    }
  }
  makePrison();
  makeDriftPad();
  villages.forEach(([name, x, z]) => {
    villageSign(name, x, z);
  });
  makeLots();
  makeYards();
}

function makeDriftPad() {
  const [x, z, w, d] = driftPad, group = new T.Group();
  group.name = "Driftiplats";
  scene.add(group);

  // The wide outside loop and the short inside line share two infields.
  const islands = [[-13, -2, 8.9, 6, -0.24], [13, 3.5, 8.4, 8, 0.1]];
  const paint = canvasTexture(896, 640, (g, width, height) => {
    g.fillStyle = "#53555a";
    g.fillRect(0, 0, width, height);
    // Fine, deterministic flecks keep the apron from looking like grey plastic.
    for (let i = 0; i < 9000; i++) {
      const px = (i * 743) % width, py = (i * 487 + Math.floor(i / 13) * 157) % height;
      g.fillStyle = i % 4 ? "#23273124" : "#d9d5c921";
      g.fillRect(px, py, i % 3 + 1, 1);
    }
    g.translate(width / 2, height / 2);
    g.scale(width / (2 * w), height / (2 * d));
    for (const [a, b, rx, rz, turn] of islands) {
      g.beginPath();
      g.ellipse(a, b, rx, rz, turn, 0, Math.PI * 2);
      g.fillStyle = "#647b44";
      g.fill();
      g.lineWidth = 0.66;
      g.strokeStyle = "#eae1ca";
      g.stroke();
      g.setLineDash([1.1, 1.1]);
      g.strokeStyle = "#a7483d";
      g.stroke();
      g.setLineDash([]);
    }
    g.beginPath();
    g.roundRect(1.4 - w, 1.7 - d, 2 * w - 2.8, 2 * d - 3.4, 8);
    g.lineWidth = 0.14;
    g.strokeStyle = "#ddd9ca";
    g.stroke();
    // Only the worn lines through the corners get rubber marks.
    g.strokeStyle = "#24262c4a";
    for (let i = 0; i < 7; i++) {
      g.lineWidth = 0.15 + (i % 3) * 0.065;
      g.beginPath();
      g.moveTo(-20 + i * 0.39, 13.8 - i * 0.29);
      g.bezierCurveTo(-29 + i * 0.55, 7, -25 + i * 0.49, -10.6, -17.9, -14.9 + i * 0.36);
      g.moveTo(15.7, -13.1 + i * 0.43);
      g.bezierCurveTo(25.1 - i * 0.45, -11.2, 27.1 - i * 0.46, 8.4, 18.7, 14 - i * 0.29);
      g.moveTo(-7.3 + i * 0.39, 10.3);
      g.quadraticCurveTo(0.8 + i * 0.31, 4.2, -3 + i * 0.3, -6.9);
      g.stroke();
    }
    // Entry line and arrows point away from the access lane.
    g.fillStyle = "#e8d8a6";
    for (const u of [-2, 2]) {
      g.beginPath();
      g.moveTo(u, 5.6 - d); g.lineTo(u - 0.62, 3.8 - d); g.lineTo(u + 0.62, 3.8 - d);
      g.fill();
    }
  });
  const deck = (a, b, halfWidth, halfDepth, material, lift) => {
    const geo = new T.PlaneGeometry(2 * halfWidth, 2 * halfDepth, Math.ceil(halfWidth), Math.ceil(halfDepth));
    geo.rotateX(-pi / 2);
    const points = geo.attributes.position;
    for (let i = 0; i < points.count; i++) points.setY(i, ground(a + points.getX(i), b + points.getZ(i)) + lift);
    geo.computeVertexNormals();
    model(group, geo, material, a, 0, b).receiveShadow = true;
  };
  deck(...driftPad, new T.MeshStandardMaterial({ map: paint, roughness: 0.93 }), 0.055);
  deck(...driftAccess, mat(0x515359), 0.03);

  // Low safety blocks follow the outside edge, with the northern entrance left open.
  const rail = (a, b, c, e) => {
    const count = Math.ceil(Math.hypot(c - a, e - b) / 1.35), turn = Math.atan2(a - c, b - e) + pi / 2;
    const length = Math.hypot(c - a, e - b) / count;
    if (a === c || b === e) obstacles.push([x + (a + c) / 2, z + (b + e) / 2, Math.abs(a - c) / 2 + 0.25, Math.abs(b - e) / 2 + 0.25]);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count, u = x + a + t * (c - a), v = z + b + t * (e - b);
      fixed(cube, i % 2 ? 0xb74936 : 0xe9e1d3, u, 0.31, v, length - 0.05, 0.54, 0.48, turn);
      solidStone(u, v, 0.24);
    }
  };
  const edge = w - 0.9, rim = d - 0.8, round = 5.2, opening = 4.8;
  const outer = edge - round, inner = rim - round;
  for (const [a, b, c, e] of [
    [-opening,-rim,-outer,-rim], [opening,-rim,outer,-rim],
    [-outer,-rim,-edge,-inner], [outer,-rim,edge,-inner],
    [-edge,-inner,-edge,inner], [edge,-inner,edge,inner],
    [-edge,inner,-outer,rim], [edge,inner,outer,rim], [-outer,rim,outer,rim],
  ]) rail(a, b, c, e);

  const tyre = new T.TorusGeometry(0.31, 0.12, 8, 13).rotateX(-pi / 2);
  for (const [a, b, rx, rz, turn] of islands) {
    for (let i = 0; i < 12; i++) {
      const t = i * pi / 6, u = cos(t) * (rx - 0.8), v = sin(t) * (rz - 0.8);
      const px = x + a + u * cos(turn) - v * sin(turn), pz = z + b + u * sin(turn) + v * cos(turn);
      const color = i % 4 ? 0x323236 : 0xad4f35;
      for (const y of [0.16, 0.36]) fixed(tyre, color, px, y, pz, 1, 1, 1);
      solidStone(px, pz, 0.4);
    }
  }
  // The track cleared the former tree cover by the Paluküla sample.
  // Leave the equipment box outside the barrier as a nearby hiding spot.
  const boxX = x + w + 2.15, boxZ = z - 17.15;
  fixed(cube, 0x57534d, boxX, 0.36, boxZ, 0.84, 0.72, 0.60);
  fixed(cube, 0x373d40, boxX, 0.74, boxZ, 0.88, 0.06, 0.64);
  obstacles.push([boxX, boxZ, 0.42, 0.30]);
  const gate = z - d + 1, gateTop = Math.max(ground(x - 4.1, gate), ground(x + 4.1, gate)) + 3.65;
  for (const u of [-4.1, 4.1]) {
    const height = gateTop - ground(x + u, gate);
    fixed(cube, 0x26323b, x + u, height / 2, gate, 0.24, height, 0.24);
    solidStone(x + u, gate, 0.16);
  }
  fixed(cube, 0x26323b, x, gateTop - ground(x, gate), gate, 8.45, 0.16, 0.23);
  const title = canvasTexture(512, 96, (g, width, height) => {
    g.fillStyle = "#25313b";
    g.fillRect(0, 0, width, height);
    g.strokeStyle = "#b98b51";
    g.lineWidth = 5;
    g.strokeRect(5, 5, width - 10, height - 10);
    g.fillStyle = "#f4ead5";
    g.font = "bold 58px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("DRIFTIPLATS", width / 2, height / 2);
  });
  const sign = new T.MeshStandardMaterial({ map: title });
  // Each face has its own orientation so the words read correctly from the track as well.
  for (const side of [-1, 1]) {
    const panel = model(group, new T.PlaneGeometry(8.35, 1.05), sign, x, gateTop, gate + 0.13 * side);
    panel.name = "Driftiplatsi väravasilt";
    panel.rotation.y = side < 0 ? pi : 0;
  }
}
