// Gravel roads, forest tracks, fields, bus stops, signposts and the ferry queue.
// Positions are map units (see AGENTS.md) and are turned into metres here.
const gravelRoads = new Set([9, 10, 12]); // Sarve, Jausa and the Harju coast, by their number in mapRoads.
// Two wheel marks in the forest. They start and end at a road. The GPS and the crystals leave them out.
const tracks = [
  [[580, 219], [553, 244], [546, 275], [549, 304]], // Tahkuna forest
  [[549, 465], [560, 420], [590, 380], [600, 330], [598, 288]], // Across the middle of the island
  [[720, 338], [690, 360], [668, 400], [665, 440], [668, 463]], // Tubala
  [[760, 480], [800, 470], [840, 478], [872, 452], [898, 412]], // Käina and Palade
  [[511, 675], [545, 690], [580, 680], [620, 690], [650, 712]], // Nurste and Jausa
  [[826, 630], [821, 646], [818, 664], [813, 681], [807, 688], [799, 694], [792, 702]], // Sääretirp
].map((line) => widePath(line, true));
// Open fields: middle, half size in metres, angle, crop.
const crops = {
  rye: { tone: [0.52, 0.4, 0.13], row: [0.43, 0.32, 0.1], grass: 0.85 },
  stubble: { tone: [0.46, 0.37, 0.17], row: [0.35, 0.27, 0.12], grass: 0.27 },
  soil: { tone: [0.2, 0.15, 0.09], row: [0.12, 0.09, 0.055], grass: 0 },
};
const fields = [
  [905, 360, 62, 40, 0.5, "rye"], [690, 520, 55, 38, -0.4, "stubble"], [800, 540, 58, 36, 0.25, "rye"],
  [540, 312, 50, 34, 0.35, "stubble"], [530, 640, 48, 40, 0.1, "soil"], [645, 690, 52, 34, -0.7, "rye"],
  [712, 440, 50, 36, 0.9, "stubble"], [880, 500, 46, 34, 0.3, "soil"], [600, 740, 44, 32, 0.4, "stubble"],
  [360, 372, 44, 26, 0.2, "rye"],
].map(([x, z, w, d, turn, crop]) => ({ at: worldAt(x, z), w, d, c: Math.cos(turn), s: Math.sin(turn), turn, crop }));
const busStops = [
  ["Kõrgessaare", 486, 303], ["Luidja", 392, 356], ["Palade", 868, 318], ["Suuremõisa", 917, 470], ["Käina", 768, 520],
  ["Männamaa", 646, 497], ["Nurste", 512, 660], ["Emmaste", 612, 772], ["Tubala", 722, 345], ["Kassari", 842, 620],
];
// Junction, then each arm: name, the place it leads to and a point the arm turns to.
const signposts = [
  [570, 300, ["Kärdla", 754, 258, 600, 286], ["Kõpu", 210, 391, 545, 306], ["Tahkuna", 626, 99, 572, 280]],
  [480, 321, ["Kõpu", 210, 391, 455, 332], ["Emmaste", 622, 752, 482, 350], ["Kärdla", 754, 258, 510, 314]],
  [488, 452, ["Käina", 775, 553, 520, 458], ["Emmaste", 622, 752, 492, 475], ["Kõrgessaare", 474, 280, 487, 425]],
  [749, 427, ["Kärdla", 754, 258, 742, 405], ["Käina", 775, 553, 752, 450], ["Männamaa", 648, 500, 725, 436]],
  [863, 279, ["Heltermaa", 985, 490, 880, 296], ["Kärdla", 754, 258, 840, 274], ["Suuremõisa", 948, 474, 866, 300]],
  [775, 553, ["Heltermaa", 985, 490, 800, 543], ["Kärdla", 754, 258, 770, 530], ["Emmaste", 622, 752, 755, 560], ["Kassari", 826, 630, 746, 575]],
  [704, 577, ["Käina", 775, 553, 725, 570], ["Emmaste", 622, 752, 695, 598], ["Männamaa", 648, 500, 690, 560]],
  [621, 170, ["Tahkuna", 626, 99, 623, 145], ["Lehtma", 676, 118, 640, 159], ["Kärdla", 754, 258, 605, 190]],
];
let asphaltGap, trackGap, fieldMap;
const onTrack = (x, z) => (trackGap ? sample(trackGap, x, z) : 40);
const onField = (x, z) => fieldMap[Math.round((z - MAP.z) / CELL) * GW + Math.round((x - MAP.x) / CELL)] > 0;

function eachFieldCell(one, paint) {
  const [x, z] = one.at, r = Math.hypot(one.w, one.d) + 4;
  for (let j = Math.floor((z - r - MAP.z) / CELL); j <= (z + r - MAP.z) / CELL; j++)
    for (let i = Math.floor((x - r - MAP.x) / CELL); i <= (x + r - MAP.x) / CELL; i++) {
      const a = MAP.x + i * CELL - x, b = MAP.z + j * CELL - z, u = a * one.c - b * one.s, v = a * one.s + b * one.c;
      // A soft, slightly wavy edge.
      const edge = Math.max(Math.abs(u) - one.w, Math.abs(v) - one.d) + (noise(a / 9 + 40, b / 9) - 0.5) * 5;
      if (edge < 4) paint(j * GW + i, 1 - smooth(-1, 2, edge), v, edge);
    }
}
// Runs right after the height map: no forest or bumps on tracks and fields.
function levelByways() {
  asphaltGap = distanceTo(smoothRoads.filter((_, i) => !gravelRoads.has(i)), 14);
  trackGap = distanceTo(tracks, 14);
  for (let n = 0; n < trackGap.length; n++) if (trackGap[n] < 8) forest[n] *= smooth(3, 8, trackGap[n]);
  fieldMap = new Uint8Array(GW * GH);
  for (const one of fields)
    eachFieldCell(one, (n, share, v, edge) => {
      forest[n] *= smooth(0, 4, edge);
      fieldMap[n] = 1;
    });
  // The scooter shop is cut into the hillside, level with the yard.
  const [px, pz] = shopPlan.at(0, 4), [wide, deep] = shopPlan.odd ? [9, 7] : [7, 9], level = ground(...dealer);
  for (let j = 0, n = 0; j < GH; j++)
    for (let i = 0; i < GW; i++, n++) {
      const away = Math.hypot(Math.max(0, Math.abs(MAP.x + i * CELL - px) - wide), Math.max(0, Math.abs(MAP.z + j * CELL - pz) - deep));
      if (away < 16) heights[n] += (level - heights[n]) * (1 - smooth(2, 16, away)) * smooth(roadBed, 11, roadGap[n]);
    }
}
function tintByways(tint) {
  const put = (n, tone, share) => {
    for (let k = 0; k < 3; k++) tint[n * 4 + k] = tint[n * 4 + k] * (1 - share) + Math.sqrt(tone[k]) * 255 * share;
  };
  for (const one of fields) {
    const { tone, row, grass } = crops[one.crop];
    eachFieldCell(one, (n, share, v) => {
      share *= smooth(6, 10, roadGap[n]) * smooth(9, 14, shoreGap[n]) * smooth(2, 4, trackGap[n]);
      if (!share || !tint[n * 4 + 3]) return;
      put(n, Math.abs(v) % 12 < 6 ? tone : row, share);
      tint[n * 4 + 3] *= 1 - share * (1 - grass);
    });
  }
  for (let n = 0; n < trackGap.length; n++) {
    if (trackGap[n] > 3.4 || roadGap[n] < 3) continue;
    const share = 1 - smooth(1.4, 3.4, trackGap[n]);
    put(n, [0.3, 0.25, 0.16], share * 0.85);
    tint[n * 4 + 3] *= 1 - share;
  }
}
function looseMaterial(track) {
  // Gravel with pale wheel marks. A forest track fades out at its sides and keeps grass in the middle.
  const map = canvasTexture(256, 256, (g) => {
    const image = g.createImageData(256, 256);
    for (let j = 0, k = 0; j < 256; j++)
      for (let i = 0; i < 256; i++, k += 4) {
        const u = Math.abs(i / 255 - 0.5) * 2, wheel = 1 - smooth(0.1, 0.27, Math.abs(u - (track ? 0.55 : 0.42)));
        const grain = lrnd(), light = 0.72 + grain * 0.3 + wheel * 0.18, green = track ? (1 - smooth(0.08, 0.3, u)) * 0.75 : 0;
        const tone = track ? [128, 108, 80] : [150, 140, 122];
        [104, 112, 58].forEach((v, c) => (image.data[k + c] = (tone[c] * (1 - green) + v * green) * light));
        const side = 1 - smooth(track ? 0.62 : 0.86, 1, u + (grain - 0.5) * 0.25);
        image.data[k + 3] = 255 * side * (track ? Math.max(wheel, 0.55) : 1);
      }
    g.putImageData(image, 0, 0);
  });
  map.wrapT = T.RepeatWrapping;
  return new T.MeshStandardMaterial({ map, roughness: 0.96, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
}
function drawTracks() {
  const material = looseMaterial(true);
  for (const track of tracks) {
    // Leave out what lies on the road itself.
    const onRoad = (p) => offRoad(...p) < 2.6, line = track.flatMap((p, i) => {
      const from = track[i - 1], n = i ? Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / 2) : 1;
      return Array.from({ length: n }, (_, k) => (i ? [0, 1].map((m) => from[m] + ((p[m] - from[m]) * (k + 1)) / n) : p));
    });
    while (line.length > 3 && onRoad(line[1])) line.shift();
    while (line.length > 3 && onRoad(line.at(-2))) line.pop();
    // Shorter pieces, so that tracks out of view are skipped.
    for (let i = 0; i < line.length - 1; i += 40) {
      const last = i + 43 >= line.length, piece = line.slice(i, last ? undefined : i + 41), strip = ribbon(piece, 1.9, 0.11, material);
      if (!i && offRoad(...piece[0]) < 4.5) meetRoad(strip.geometry, piece[1], piece[0], true);
      if (last && offRoad(...piece.at(-1)) < 4.5) meetRoad(strip.geometry, piece.at(-2), piece.at(-1));
      if (last) break;
    }
  }
}

function verge(x, z, side, room, accept = () => true) {
  // The closest free place beside a road, with the direction of the road.
  let best = null;
  for (const road of smoothRoads)
    for (let i = 1; i < road.length; i++) {
      const [a, b] = road[i - 1], u = road[i][0] - a, v = road[i][1] - b, L = Math.hypot(u, v) || 1;
      if (Math.hypot(a - x, b - z) > 130 + L) continue;
      for (let t = 0; t < L; t += 2)
        for (const f of [1, -1]) {
          const px = a + (u * t) / L - (v / L) * side * f, pz = b + (v * t) / L + (u / L) * side * f, d = Math.hypot(px - x, pz - z);
          if ((best && d >= best.d) || d > 90) continue;
          if (!inside(px, pz) || sample(shoreGap, px, pz) < 5 || offRoad(px, pz) < side - 0.4 || onTrack(px, pz) < 4 + room || [-room, 0, room].some((m) => [-room, 0, room].some((n) => paved(px + m, pz + n)))) continue;
          if (obstacles.some(([p, q, w, h]) => Math.abs(p - px) < w + room && Math.abs(q - pz) < h + room)) continue;
          if (parked.some((c) => Math.hypot(c.position.x - px, c.position.z - pz) < room + 4)) continue;
          if (busy.some(([p, q]) => Math.hypot(p - px, q - pz) < room + 6)) continue;
          const turn = Math.atan2((v / L) * f, (-u / L) * f);
          if (!accept(px, pz, turn)) continue;
          best = { d, x: px, z: pz, turn };
        }
    }
  return best;
}
let busy = [];
const stopSpots = [], postSpots = [];
function makeByways() {
  // Keep clear of people, targets and side jobs.
  busy = [...places, ...nameSigns, ...[...storyDrives, ...Object.values(sideDrives)].flatMap((one) => (one.steps || []).map((step) => step.to).filter(Array.isArray))];
  // Every sign shares one picture, so all of them are drawn in one go.
  const boards = [], rows = 40, tall = 48;
  const board = (group, kind, text, x, y, z, w, h, turn = 0) => boards.push({ group, kind, text, x, y, z, w, h, turn });
  const all = new T.Group(), steel = 0x8b9094;
  scene.add(all);
  const group = (x, z, turn = 0) => {
    const g = new T.Group();
    g.position.set(x, ground(x, z), z);
    g.rotation.y = turn;
    all.add(g);
    return g;
  };
  for (const [name, x, z] of busStops) {
    const spot = verge(...worldAt(x, z), 6.6, 3);
    if (!spot) continue;
    // Open towards the road, which lies in the direction of +z.
    const g = group(spot.x, spot.z, spot.turn);
    model(g, cube, 0x9a968b, 0, 0.05, 0.1, 3.6, 0.12, 2);
    for (const f of [-1, 1]) {
      model(g, cube, 0x7b5a3a, f * 1.6, 1.2, -0.7, 0.1, 2.3, 0.1);
      model(g, cube, 0x7b5a3a, f * 1.6, 1.12, 0.6, 0.1, 2.15, 0.1);
      model(g, cube, 0xb0483a, f * 1.6, 0.95, -0.05, 0.05, 1.3, 1.25);
    }
    model(g, cube, 0xb0483a, 0, 1.2, -0.72, 3.2, 1.9, 0.06);
    model(g, cube, 0x4b4f52, 0, 2.36, 0, 3.7, 0.08, 1.9).rotation.x = 0.09;
    model(g, cube, 0x8a5a35, 0, 0.5, -0.4, 2.6, 0.06, 0.42);
    for (const f of [-1, 1]) model(g, cube, 0x55595c, f, 0.27, -0.4, 0.07, 0.42, 0.34);
    model(g, trunk, steel, 2.3, 1.35, 0.9, 0.035, 2.7, 0.035);
    board(g, "bus", "BUSS", 2.3, 2.45, 0.95, 0.5, 0.5);
    board(g, "name", name, 0, 2.02, 0.66, 2.3, 0.3);
    // Follow the three panels in world coordinates and leave the road-facing side open.
    const addPanel = (u, v, endU, endV) => {
      const steps = Math.ceil(Math.hypot(endU - u, endV - v) / 0.24);
      const c = Math.cos(spot.turn), t = Math.sin(spot.turn);
      for (let i = 0; i <= steps; i++) {
        const a = u + (endU - u) * i / steps, b = v + (endV - v) * i / steps;
        const x = spot.x + a * c + b * t, z = spot.z - a * t + b * c;
        obstacles.push([x, z, 0.14, 0.14]);
        solidStone(x, z, 0.13);
      }
    };
    addPanel(-1.6, -0.72, 1.6, -0.72);
    for (const side of [-1, 1]) addPanel(side * 1.6, -0.72, side * 1.6, 0.65);
    stopSpots.push(spot);
  }
  for (const [x, z, ...arms] of signposts) {
    const spot = verge(...worldAt(x, z), 6, 1);
    if (!spot) continue;
    const g = group(spot.x, spot.z);
    model(g, trunk, steel, 0, 1.6, 0, 0.05, 3.2, 0.05);
    arms.forEach(([name, px, pz, qx, qz], i) => {
      const [tx, tz] = worldAt(qx, qz), way = Math.atan2(-(tz - spot.z), tx - spot.x);
      const km = Math.max(1, Math.round(Math.hypot(px - x, pz - z) * 0.0575 * 1.15));
      const dx = Math.cos(way) * 0.95, dz = -Math.sin(way) * 0.95;
      board(g, "arm", name + "  " + km, dx, 2.95 - i * 0.42, dz, 1.9, 0.36, way);
    });
    obstacles.push([spot.x, spot.z, 0.2, 0.2]);
    postSpots.push(spot);
  }
  // Round bales on the stubble.
  for (const one of fields)
    if (one.crop === "stubble")
      for (let i = 0; i < 7; i++) {
        const u = (lrnd() * 2 - 1) * (one.w - 6), v = (lrnd() * 2 - 1) * (one.d - 5), x = one.at[0] + u * one.c + v * one.s, z = one.at[1] - u * one.s + v * one.c;
        if (!roomFor(x, z, 1, 1, 4) || onTrack(x, z) < 5 || busy.some(([p, q]) => Math.hypot(p - x, q - z) < 9)) continue;
        const bale = model(scene, baleShape(), surfaces.straw, x, ground(x, z) + 0.72, z, 0.75, 1.25, 0.75);
        bale.rotation.set(pi / 2, 0, lrnd() * 3);
        bale.castShadow = true;
        obstacles.push([x, z, 0.8, 0.8]);
      }
  ferryQueue(group, board);
  spit(group, board);
  makeRestStops(group, board);
  // One picture and one mesh for all boards.
  const texts = [...new Set(boards.map((b) => b.kind + ":" + b.text))], parts = [];
  const map = canvasTexture(512, tall * Math.max(rows, texts.length), (g) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    texts.forEach((key, i) => {
      const [kind, text] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)], y = i * tall;
      g.fillStyle = "#f6f8f8";
      g.fillRect(0, y, 512, tall);
      g.fillStyle = { bus: "#1c58a7", name: "#1c58a7", arm: "#1c58a7", queue: "#0f5d3f", info: "#5a4128" }[kind];
      g.fillRect(4, y + 3, 504, tall - 6);
      g.fillStyle = "#fff";
      g.font = "700 " + (kind === "bus" ? 40 : 33) + "px Arial";
      // Letters keep their shape on boards of any width.
      const one = boards.find((o) => o.kind === kind && o.text === text), k = (512 / tall) * (one.h / one.w);
      g.save();
      g.translate(256, y + tall / 2 + 2);
      g.scale(k, 1);
      g.fillText(text, 0, 0, 480 / k);
      g.restore();
    });
  });
  for (const one of boards) {
    const i = texts.indexOf(one.kind + ":" + one.text), high = tall * Math.max(rows, texts.length);
    for (const back of [0, 1]) {
      const geo = new T.PlaneGeometry(one.w, one.h).toNonIndexed(), uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - ((i + 1 - uv.getY(k)) * tall) / high);
      const at = new T.Object3D();
      one.group.add(at);
      at.position.set(one.x, one.y, one.z);
      at.rotation.y = one.turn + back * pi;
      at.translateZ(0.02);
      at.updateWorldMatrix(true, false);
      geo.applyMatrix4(at.matrixWorld);
      one.group.remove(at);
      parts.push(geo);
    }
  }
  const joined = new T.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["uv", 2]]) {
    const data = new Float32Array(parts.length * 6 * size);
    parts.forEach((geo, i) => data.set(geo.attributes[name].array, i * 6 * size));
    joined.setAttribute(name, new T.BufferAttribute(data, size));
  }
  scene.add(new T.Mesh(joined, new T.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12 })));
  compact(all);
}
function ferryQueue(group, board) {
  // Two painted lanes for cars that wait for the ferry, a barrier and the signs above them.
  const [hx, hz] = places[7], w = 4.2, d = 15;
  let spot = null;
  for (let r = 12; r < 60 && !spot; r += 2)
    for (let a = 0; a < 6.28 && !spot; a += 0.15) {
      const x = hx + cos(a) * r, z = hz + sin(a) * r;
      if (roomFor(x, z, w + 1, d + 2, 2) && ![-1, 0, 1].some((f) => onTrack(x, z + f * d) < 7) && !busy.some(([p, q]) => Math.abs(p - x) < w + 4 && Math.abs(q - z) < d + 4) &&
        !parked.some((c) => Math.abs(c.position.x - x) < w + 4 && Math.abs(c.position.z - z) < d + 4)) spot = [x, z];
    }
  if (!spot) return;
  const [x, z] = spot, g = group(x, z);
  pavements.push([x, z, w, d]);
  queueYard = { x, z, w, d };
  const line = (u, v, long, wide = 0.12) => {
    const m = model(scene, cube, 0xe9e7dc, x + u, ground(x + u, z + v) + 0.075, z + v, wide, 0.02, long);
    m.receiveShadow = true;
  };
  const deck = model(scene, cube, new T.MeshStandardMaterial({ color: 0x55575a, roughness: 0.9 }), x, ground(x, z) + 0.02, z, w * 2, 0.08, d * 2);
  deck.receiveShadow = true;
  for (const u of [-w + 0.3, 0, w - 0.3]) line(u, 0, d * 2 - 1);
  for (const u of [-w, w]) model(g, trunk, 0x8b9094, u, 2.3, -d + 1, 0.09, 4.6, 0.09);
  model(g, cube, 0x8b9094, 0, 4.45, -d + 1, w * 2, 0.14, 0.14);
  board(g, "queue", "PARVLAEV  ·  ROHUKÜLA", 0, 4, -d + 1.1, 5.6, 0.6);
  board(g, "queue", "1", -w / 2, 3.4, -d + 1.1, 0.6, 0.5);
  board(g, "queue", "2", w / 2, 3.4, -d + 1.1, 0.6, 0.5);
  // Raised barriers, so the player can drive through.
  for (const f of [-1, 1]) {
    model(g, cube, 0xd9a52c, f * w, 0.55, -d + 2, 0.32, 1.1, 0.32);
    for (let i = 0; i < 5; i++) model(g, cube, i % 2 ? 0xf4f2ea : 0xc22c25, f * (w - 0.12 - i * 0.1), 1.35 + i * 0.6, -d + 2, 0.1, 0.62, 0.06).rotation.z = f * 0.16;
    obstacles.push([x + f * w, z - d + 1.5, 0.3, 0.8]);
  }
}
let queueYard = null;
function spit(group, board) {
  // Sääretirp: a narrow gravel spit with junipers and boulders.
  const line = tracks[5], end = line.at(-1);
  for (const [i, [x, z]] of line.entries()) {
    if (z < worldAt(815, 672)[1] || i % 2) continue;
    for (const f of [-1, 1]) {
      const p = line[Math.max(0, i - 1)], q = line[Math.min(line.length - 1, i + 1)], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const off = f * (3.4 + lrnd() * 2.5), u = x - ((q[1] - p[1]) / L) * off, v = z + ((q[0] - p[0]) / L) * off;
      if (sample(shoreGap, u, v) < 0.6) continue;
      if (lrnd() < 0.5) model(scene, round, 0x3c5233, u, ground(u, v) + 0.6, v, 0.5 + lrnd() * 0.4, 0.9 + lrnd() * 0.6, 0.5 + lrnd() * 0.4).castShadow = true;
      else {
        const rock = model(scene, round, 0x8c8a83, u, ground(u, v) + 0.12, v, 0.4 + lrnd() * 0.5, 0.35, 0.4 + lrnd() * 0.4), r = Math.min(rock.scale.x, rock.scale.z) * 0.9;
        rock.castShadow = true;
        obstacles.push([u, v, r, r]);
        solidStone(u, v, r);
      }
    }
  }
  const [x, z] = line[Math.floor(line.length * 0.35)], [sx, sz] = clearSpot(x + 5, z, 5, 1), g = group(sx, sz);
  for (const f of [-0.8, 0.8]) model(g, trunk, 0x6d5136, f, 0.9, 0, 0.06, 1.8, 0.06);
  board(g, "info", "SÄÄRETIRP", 0, 1.5, 0.08, 2, 0.4);
}

const restStops = [];
const restStopAreas = [
  ["Kõpu metsapeatus", 210, 391, "shelter", "Väike katusealune Kõpu metsatee kõrval."],
  ["Luidja piknikukoht", 392, 364, "picnic", "Piknikulauad ja parkimiskoht Luidja kandis.", "duck"],
  ["Tahkuna rajapeatus", 626, 118, "shelter", "Puidust katusealune Tahkuna poole sõites."],
  ["Lehtma rannapeatus", 676, 118, "rail", "Pingi ja piirdega peatus Lehtma kandis."],
  ["Palade külapeatus", 872, 330, "picnic", "Kaks lauda ja maanteelt eraldi parkimisplats."],
  ["Hellamaa teeperv", 934, 384, "rail", "Puhkekoht Hellamaa tee ääres."],
  ["Sarve rannapeatus", 1011, 506, "rail", "Parkimisplats ja pingid Sarve kandis.", "lighthouse"],
  ["Vaemla piknikukoht", 842, 526, "picnic", "Piknikulauad vahepeatuseks Vaemla kandis."],
  ["Kassari piknikukoht", 826, 630, "picnic", "Sissesõiduga peatus Kassari küla lähistel.", "cone"],
  ["Jausa metsapeatus", 690, 690, "shelter", "Katusealune ja pink Jausa metsa servas."],
  ["Emmaste külapeatus", 622, 752, "picnic", "Sõida tee pealt kõrvale ja tee Emmaste kandis paus."],
  ["Männamaa teeperv", 648, 500, "shelter", "Männamaa tee ääres on pink ja varjualune."],
];
const restStopEggs = {
  duck: "Pardi parkimispilet • Kehtib kuni lombi kuivamiseni.",
  lighthouse: "Taskutuletorn • Töötab ainult pimedas taskus.",
  cone: "Päevitav liikluskoonus • Vahetus algab pärast päikeseloojangut.",
};
function restPoint(x, z, turn, u, v) {
  const c = cos(turn), t = sin(turn);
  return [x + u * c + v * t, z - u * t + v * c];
}
function restStopFits(x, z, turn) {
  const floor = ground(x, z);
  for (const v of [-10, -6, -2, 3, 7, 10]) for (const u of [-5, 0, 5]) {
    const [a, b] = restPoint(x, z, turn, u, v);
    if (!dryGround(a, b) || paved(a, b) || offRoad(a, b) < 4.2 || onTrack(a, b) < 4 || onField(a, b) ||
        blocked(a, b) || Math.abs(ground(a, b) - floor) > 0.55) return false;
  }
  return ![...busy, ...sights.map(({at}) => at), ...restStops.map(({at}) => at)].some(([a, b]) =>
    Math.hypot(a - x, b - z) < 22);
}
function makeRestStops(group, board) {
  const cone = new T.CylinderGeometry(0.06, 0.17, 0.32, 8);
  const littleTower = new T.CylinderGeometry(0.095, 0.12, 0.4, 9);
  for (const [name, x, z, kind, note, egg] of restStopAreas) {
    const spot = verge(...worldAt(x, z), 15, 5, restStopFits);
    if (!spot) continue;
    const at = (u, v) => restPoint(spot.x, spot.z, spot.turn, u, v);
    const stand = at(0, 1), road = at(0, 15), g = group(spot.x, spot.z, spot.turn);
    g.name = name;
    restStops.push({name, at: stand, road, note, kind, secret: egg ? restStopEggs[egg] : null, secretAt: egg ? at(-2.3, -6.8) : null});
    // A continuous strip with two bays and a clear aisle back to the road.
    yardLanes.push([at(0, -9), road, 4.7]);
    for (let v = -8.5; v <= 14.5; v += 1.5)
      for (let u = -4; u <= 4; u += 1.6) pave(...at(u, v), 1.1, 1.1);
    const beam = (u, y, v, w, h, d, tone = 0x815e3e, geo = cube) => model(g, geo, tone, u, y, v, w, h, d);
    const solid = (u, v, w, d) => {
      const [a, b] = at(u, v), c = Math.abs(cos(spot.turn)), t = Math.abs(sin(spot.turn));
      obstacles.push([a, b, w * c + d * t, w * t + d * c]);
    };
    for (const u of [-4.25, -1.6, 1.6, 4.25]) {
      const stripe = beam(u, 0.085, 0, 0.09, 0.017, 4.4, 0xeee7d0);
      stripe.castShadow = false;
    }
    beam(3.5, 0.94, 6.1, 0.09, 1.88, 0.09, 0x807d72, trunk);
    board(g, "info", "P", 3.5, 1.81, 6.17, 0.46, 0.46);
    board(g, "info", "P", 3.5, 1.81, 6.03, 0.46, 0.46, pi);
    solid(3.5, 6.1, 0.12, 0.12);
    for (const u of [-1.25, 1.25]) {
      beam(u, 0.88, -3.2, 0.11, 1.76, 0.11);
      solid(u, -3.2, 0.1, 0.1);
    }
    board(g, "info", name, 0, 1.55, -3.12, 2.95, 0.44);
    const bench = (u, v) => {
      beam(u, 0.48, v, 1.85, .09, .39);
      for (const f of [-.7, .7]) beam(u + f, .25, v, .12, .5, .32);
      solid(u, v, .96, .24);
    };
    if (kind === "picnic") {
      for (const u of [-2.4, 2.4]) {
        beam(u, .76, -6.1, 1.77, .12, .84);
        for (const f of [-.65, .65]) beam(u + f, .39, -6.1, .12, .78, .68);
        solid(u, -6.1, .92, .46);
        bench(u, -5.3);
        bench(u, -6.9);
      }
    } else {
      for (const u of [-2.35, 2.35]) bench(u, -6.5);
      if (kind === "shelter") {
        for (const u of [-4.1, 4.1]) for (const v of [-8.35, -4.7]) {
          beam(u, 1.3, v, .17, 2.6, .17);
          solid(u, v, .11, .11);
        }
        beam(0, 2.6, -6.52, 8.65, .17, 4.15, 0x36554a).rotation.x = 0.11;
      } else {
        for (const u of [-4, -2, 0, 2, 4]) beam(u, .52, -8.2, .12, 1.04, .12, 0x9a8364);
        for (const y of [.5, .93]) beam(0, y, -8.2, 8.2, .12, .1, 0x9a8364);
        for (let u = -4; u <= 4; u += .4) solid(u, -8.2, .21, .09);
      }
    }
    if (egg === "duck") {
      beam(-2.3, .92, -6.14, .2, .19, .29, 0xf3bd31, round);
      beam(-2.3, 1.06, -6.01, .13, .14, .13, 0xfada57, round);
      beam(-2.3, 1.045, -5.94, .08, .036, .09, 0xf37f31, round);
      for (const side of [-.048, .048]) beam(-2.3 + side, 1.08, -5.97, .024, .024, .024, 0x252326, round);
    } else if (egg === "lighthouse") {
      beam(-2.3, .72, -6.5, 1, 1, 1, 0xe9ddd0, littleTower);
      beam(-2.3, .67, -6.5, .235, .09, .235, 0xbe3c35);
      beam(-2.3, .93, -6.5, .15, .12, .15, 0xffc15c);
      beam(-2.3, 1.01, -6.5, .2, .06, .2, 0x3e4b54);
    } else if (egg === "cone") {
      beam(-2.3, .72, -6.9, 1, 1, 1, 0xec6d29, cone).rotation.x = pi / 3;
      for (const side of [-.05, .05]) beam(-2.3 + side, .8, -6.79, .085, .047, .026, 0x172b33);
    }
    beam(4.05, .36, -4, .45, .72, .45, 0x42594e);
    beam(4.05, .73, -4, .53, .09, .48, 0x2d3f37);
    solid(4.05, -4, .24, .24);
  }
}
function nearRestStopEgg() {
  if (!renderer || mapOpen || craft || !s.foot || s.car || s.scooter || s.jail) return null;
  return restStops.find(({secretAt}) => secretAt && dist(...secretAt) < 1.85);
}
function readRestStopEgg() {
  const spot = nearRestStopEgg();
  if (!spot) return false;
  say(spot.secret);
  return true;
}
