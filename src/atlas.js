// The rest of the island: villages, sights and harbours at their real positions.
// Map units come from real coordinates: x = (longitude - 22) * 1000, z = (59.12 - latitude) * 1930.
// The road list itself is in game.html. Road numbers follow the real road register.
const villages = [
  ["Kõrgessaare", 474, 280], ["Reigi", 512, 318], ["Luidja", 392, 364], ["Kalana", 98, 384],
  ["Lehtma", 676, 118], ["Palade", 872, 330], ["Hellamaa", 934, 384], ["Suuremõisa", 948, 474],
  ["Sarve", 1034, 530], ["Vaemla", 842, 526], ["Kassari", 826, 630], ["Orjaku", 790, 640],
  ["Jausa", 690, 690], ["Emmaste", 622, 752], ["Nurste", 512, 668], ["Mänspäe", 516, 612],
  ["Männamaa", 648, 500], ["Valgu", 676, 540], ["Tubala", 722, 336],
];
const landmarks = [
  { name: "Suuremõisa loss", at: [930, 462], kind: "Vaatamisväärsus", icon: "♜", note: "Barokne mõisahäärber pargi keskel" },
  { name: "Pühalepa kirik", at: [925, 432], kind: "Vaatamisväärsus", icon: "✝", note: "Saare vanim kivikirik" },
  { name: "Kassari kabel", at: [850, 628], kind: "Vaatamisväärsus", icon: "✝", note: "Valge kivikabel roogkatusega" },
  { name: "Vaemla villavabrik", at: [858, 532], kind: "Vaatamisväärsus", icon: "⚙", note: "Vana vabrik, kus kedratakse lõnga" },
  { name: "Ristimägi", at: [664, 272], kind: "Vaatamisväärsus", icon: "✝", note: "Esmakordne tulija jätab siia risti" },
  { name: "Hiiumaa Eiffeli torn", at: [522, 330], kind: "Vaatamisväärsus", icon: "A", note: "Käsitsi ehitatud puidust torn Reigis" },
  { name: "Kärdla lennujaam", at: [840, 256], kind: "Transport", icon: "✈", note: "Lennurada mere ääres" },
  { name: "Orjaku sadam", at: [792, 654], kind: "Transport", icon: "⚓", note: "Jahid ja paadid Kassari lahes" },
  { name: "Viskoosa", at: [462, 262], kind: "Vaatamisväärsus", icon: "⌂", note: "Vana kivist tehasehoone Kõrgessaares" },
];
const shields = [["80", 270, 376], ["80", 640, 267], ["80", 905, 324], ["81", 733, 379], ["83", 832, 531], ["83", 640, 716], ["84", 507, 510]];
const runway = [829, 246, 28, 4.5]; // Middle and half size.
const jailhouse = [812, 384]; // Middle of the prison yard, see prison.js.
// Level ground without forest: x, z and extra radius.
const flatSpots = [...villages.map(([, x, z]) => [x, z, 0]), ...landmarks.filter((one) => one.name !== "Ristimägi").map(({ at }) => [...at, 0]), [815, 246, 0], [845, 246, 0], [...jailhouse, 16]];
const pavements = [[...runway], [...jailhouse, 21.5, 16.5]];

function roomFor(x, z, w, d, gap = 3) {
  // Is there dry land, no road and no other building under this footprint?
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const u = x + a * w, v = z + b * d;
      if (!inside(u, v) || sample(shoreGap, u, v) < 5 || offRoad(u, v) < 4.8 || paved(u, v)) return false;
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
  // A larger house with rows of windows.
  house(x, z, w, d, h, wall, look, roof, roofLook);
  const count = Math.floor(w / 2.3);
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < count; i++) {
      const u = x + (i - (count - 1) / 2) * 2.25;
      if (!f && Math.abs(u - x) < 1.2) continue;
      windowAt(u, 1.75 + f * 2.75, z + d / 2 + 0.02, 1, 1.5, frame);
    }
  doorAt(x, z + d / 2 + 0.03, 1.4, 2.3, 0x4a3322);
  obstacles.push([x, z, w / 2 + 0.5, d / 2 + 0.5]);
}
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
  const paints = [[0xd9a94e, 0x7a3b2b], [0xb8463a, 0x3f4548], [0xe6e0cf, 0x54412f], [0x6c8c7a, 0x3f4548], [0x8fa9b8, 0x6b3a2c], [0x8a6a48, 0x4b4f45]];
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
    fixed(gable, 0xead9ae, x, 5.9, z + 3.3, 5, 1.7, 2, 0, surfaces.plaster);
  }
  for (const [one, straw] of [[puhalepa, 0], [kabel, 1]]) {
    const [x, z] = put(one, 7, 4);
    hall(x, z, straw ? 8 : 11, 6, 3.7, 0xf0ede4, "plaster", straw ? 0xffffff : 0x6b3a2c, straw ? "straw" : "tiles");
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
    // Airport: runway with markings, terminal, wind sock and a small aeroplane.
    const [rx, rz, w, d] = runway;
    flat(rx, rz, w, d, 0, mat(0x3c3f42));
    for (let i = -5; i <= 5; i++) flat(rx + i * 4.6, rz, 1.1, 0.12, 0, mat(0xecebe4), 0.07);
    for (const f of [-1, 1]) for (let i = -3; i <= 3; i++) flat(rx + f * (w - 2.4), rz + i * 1.1, 1.5, 0.28, 0, mat(0xecebe4), 0.07);
    const [x, z] = put(lennujaam, 6.5, 3);
    hall(x, z, 11, 4.8, 3.1, 0xdfe5e8, "metal", 0x3e5c74, "metal");
    board(x, 4, z + 3, 7, 0.8, lettering("KÄRDLA LENNUJAAM", "#1c3f63"), 0.35);
    const plane = new T.Group();
    scene.add(plane);
    plane.position.set(rx - 14, 0.1, rz - 0.4);
    plane.rotation.y = -0.9;
    const white = 0xf0f1ee, blue = 0x1d5fa8;
    flesh(plane, sculpt("plane", 0.05, () => [
      [white, [0, 1.35, -1.9], [0, 1.45, 0.4], 0.5, 0.62, 0.15],
      [white, [0, 1.45, 0.4], [0, 1.75, 4.3], 0.6, 0.16, 0.2],
      [0x15212b, [0, 1.95, -0.75], [0, 2.02, 0.35], 0.36, 0.4, 0.05],
      [white, [-5, 2.32, -0.35], [5, 2.32, -0.35], 0.11, 0.11, 0.05, 6],
      [white, [-1.7, 1.85, 4.2], [1.7, 1.85, 4.2], 0.07, 0.07, 0.05, 5],
      [blue, [0, 1.85, 4.05], [0, 3.1, 4.65], 0.09, 0.06, 0.05, 5],
      [blue, [-4.2, 2.32, -0.35], [-5.1, 2.32, -0.35], 0.12, 0.12, 0.01, 6],
      [blue, [4.2, 2.32, -0.35], [5.1, 2.32, -0.35], 0.12, 0.12, 0.01, 6],
    ])).material = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.7 });
    model(plane, cube, 0x1c1f22, 0, 1.35, -2.48, 0.12, 1.9, 0.05).rotation.z = 0.5;
    for (const f of [-1, 1]) {
      bone(plane, 0xb9bdc0, [f * 0.45, 1.1, -0.2], [f * 1.1, 0.32, -0.2], 0.05);
      bone(plane, 0xb9bdc0, [f * 0.5, 1.1, -0.3], [f * 2.6, 2.28, -0.35], 0.04);
      model(plane, round, 0x17181a, f * 1.15, 0.26, -0.2, 0.1, 0.27, 0.27);
    }
    model(plane, round, 0x17181a, 0, 0.24, -2, 0.09, 0.23, 0.23);
    obstacles.push([rx - 14, rz - 0.4, 3.6, 3.4]);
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
  villages.forEach(([name, x, z], n) => {
    villageSign(name, x, z);
    for (let i = 0; i < 4; i++) {
      const spot = plot(x + cos(i * 1.7 + n) * 11, z + sin(i * 1.7 + n) * 11, 4.4, 4, 4.5);
      if (!spot) continue;
      const [a, d] = spot, [wall, roof] = paints[(i * 2 + n) % paints.length], w = i === 3 ? 4.6 : 6.4;
      house(a, d, w, i === 3 ? 4 : 5.2, i === 3 ? 2.3 : 2.9, i === 3 ? 0x7d3a2c : wall, (n + i) % 3 === 2 ? "plaster" : "planks", roof, i % 2 ? "metal" : "tiles");
      if (i < 3) {
        fixed(cube, 0x8d5040, a + 1.5, 5.2, d - 0.4, 0.6, 1.6, 0.6, 0, surfaces.brick);
        for (const dx of [-2, 1.1]) windowAt(a + dx, 1.85, d + 2.6, 1.1, 1.2);
        doorAt(a - 0.45, d + 2.62, 0.9, 2.05, [0x3f5e4b, 0x6b2f25, 0x33505f][i]);
      } else doorAt(a, d + 2.02, 1.7, 2, 0x4a2a20);
      obstacles.push([a, d, w / 2 + 0.6, 3.2]);
    }
  });
}
