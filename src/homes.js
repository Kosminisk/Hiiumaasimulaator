// Village homes after reference drawings: a log farmhouse with a thatched roof, a yellow boarded house,
// a white one from the 1930s, a red shed and a modern dark one. Measures are in metres, the front faces +z.
const homeKinds = {
  log: { w: 16.5, d: 7.5, gate: 6 },
  yellow: { w: 14, d: 8.2, gate: 6.4 },
  white: { w: 12.8, d: 9, gate: -6.2 },
  shed: { w: 8.5, d: 5.8, gate: 0 },
  dark: { w: 12.5, d: 8.5, gate: 5.4 },
};
// House turned in quarter turns, because walls are boxes along the axes.
function quarterPlan(x, z, quarter, more) {
  quarter = (quarter + 4) % 4;
  const c = [1, 0, -1, 0][quarter], n = [0, 1, 0, -1][quarter];
  return { ...more, x, z, quarter, turn: (quarter * pi) / 2, odd: quarter % 2 === 1, at: (u, v) => [x + u * c + v * n, z - u * n + v * c] };
}
const quarterTo = (x, z, p, q) => (Math.abs(q - z) >= Math.abs(p - x) ? (q > z ? 0 : 2) : p > x ? 1 : 3);
// A box given in the directions of the house, as middle and half size in the world.
const planBox = (one, u, v, w, d) => [...one.at(u, v), ...(one.odd ? [d, w] : [w, d])];
const homesteads = [], yardLanes = [], yardTrees = [];
// Obstacles with grass growing beside them, unlike the walls of buildings.
const yardWalls = new Set();
const porchSteps = []; // The three steps before each village door, so that feet can stand on them.
function stairLift(x, z) {
  for (const { at, out, level, half } of porchSteps) {
    const a = x - at[0], b = z - at[1], far = a * out[0] + b * out[1];
    if (far < 0 || far > 0.9 || Math.abs(a * out[1] - b * out[0]) > half) continue;
    return Math.max(0, level + (far < 0.4 ? 0.43 : far < 0.7 ? 0.29 : 0.15) - ground(x, z));
  }
  return 0;
}
function yardWall(box) {
  box.low = true; // Low enough to climb over, see startClimb.
  yardWalls.add(box);
  obstacles.push(box);
}
let questSpots;
const openLand = (x, z, room) => inside(x, z) && sample(shoreGap, x, z) > 4 && onTrack(x, z) > 3 &&
  !obstacles.some(([p, q, w, d]) => Math.abs(p - x) < w + room && Math.abs(q - z) < d + room);
function pave(x, z, a, b) {
  for (let i = Math.floor((x - a) / 40); i * 40 < x + a; i++)
    for (let j = Math.floor((z - b) / 40); j * 40 < z + b; j++) {
      const key = i + ":" + j;
      if (!drives.has(key)) drives.set(key, []);
      drives.get(key).push([x, z, a, b]);
    }
}
function driveway(one, u, from, to, half) {
  yardLanes.push([one.at(u, from), one.at(u, to), half]);
  pave(...planBox(one, u, (from + to) / 2, half + 0.1, Math.abs(to - from) / 2));
}

// Sheets with a thickness: every face gets a twin below it, and open edges are closed.
function slab(faces, thick) {
  const p = [], edges = new Map(), low = ([x, y, z]) => [x, y - thick, z];
  const face = (f) => { for (let i = 2; i < f.length; i++) p.push(...f[0], ...f[i - 1], ...f[i]); };
  for (const f of faces) {
    face(f);
    face(f.map(low).reverse());
    f.forEach((a, i) => {
      const b = f[(i + 1) % f.length], back = b + "|" + a;
      if (!edges.delete(back)) edges.set(a + "|" + b, [a, b]);
    });
  }
  for (const [a, b] of edges.values()) face([b, a, low(a), low(b)]);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
let homeShapes;
function makeHomeShapes() {
  const roof = slab([
    [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0]],
    [[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 1, 0]],
  ], 0.06);
  // Thatch: the upper half of each gable leans in towards the ridge.
  const m = 0.52, e = 0.25, r = 0.41;
  const thatch = slab([
    [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, m, e], [r, 1, 0], [-r, 1, 0], [-0.5, m, e]],
    [[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, m, -e], [-r, 1, 0], [r, 1, 0], [0.5, m, -e]],
    [[0.5, m, e], [0.5, m, -e], [r, 1, 0]],
    [[-0.5, m, -e], [-0.5, m, e], [-r, 1, 0]],
  ], 0.1);
  // The boarded gable under the thatch stops where the hip begins.
  const h = 0.5, loft = slab([[[-0.5, h, 0.25], [0.5, h, 0.25], [0.5, h, -0.25], [-0.5, h, -0.25]]], 0.01);
  const ends = [];
  for (const f of [1, -1]) {
    const q = [[f * 0.5, 0, 0.5 * f], [f * 0.5, 0, -0.5 * f], [f * 0.5, h, -0.25 * f], [f * 0.5, h, 0.25 * f]];
    ends.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
  }
  loft.setAttribute("position", new T.Float32BufferAttribute([...loft.attributes.position.array, ...ends], 3));
  loft.deleteAttribute("normal"); // The old one is too short for the added ends.
  loft.computeVertexNormals();
  const lean = slab([[[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]]], 0.18);
  homeShapes = { roof, thatch, loft, lean };
}

function buildHome(kind, one) {
  const { w, d } = homeKinds[kind], { x, z } = one, S = surfaces;
  const put = (geo, tone, u, y, v, a, h, b, skin, turn = 0) => {
    const material = skin?.name && skin === surfaces[skin.name] ? kardlaFacade(x,z,skin.name) : skin;
    return fixed(geo, tone, x + u, y, z + v, a, h, b, turn, material);
  };
  // The same drawing on another side of the house: 1 is the right gable, 2 the back, 3 the left gable.
  const on = (side, draw) => { plan = quarterPlan(x, z, one.quarter + side, { level: one.level }); draw(side % 2 ? w / 2 : d / 2); plan = one; };
  const pane = (u, y, v, a, h, frame, bars = 1) => windowAt(x + u, y, z + v + 0.02, a, h, frame, bars);
  const walls = (tone, skin, eave, stoneTone = 0x8a847a) => {
    put(cube, stoneTone, 0, 0, 0, w + 0.12, 0.9, d + 0.12, S.stone);
    put(cube, tone, 0, (eave + 0.45) / 2, 0, w, eave - 0.45, d, S[skin]);
  };
  const corners = (tone, eave, size = 0.2) => { for (const a of [-1, 1]) for (const b of [-1, 1]) put(cube, tone, a * w / 2, (eave + 0.45) / 2, b * d / 2, size, eave - 0.45, size); };
  const topRoof = (tone, skin, eave, ridge, side, front, shape = "roof") => {
    const rise = ridge - eave, k = (d + front * 2) / d;
    put(homeShapes[shape], tone, 0, eave - rise * (k - 1) + 0.16, 0, w + side * 2, rise * k, d + front * 2, S[skin]);
  };
  const chimney = (u, ridge) => { put(cube, 0x9d5b46, u, ridge + 0.05, 0, 0.62, 1.7, 0.62, S.brick); put(cube, 0x6d675f, u, ridge + 0.93, 0, 0.76, 0.1, 0.76); };
  const steps = (v, a) => {
    const at = plan.at(0, v), one = plan.at(0, v + 1);
    porchSteps.push({ at, out: [one[0] - at[0], one[1] - at[1]], level: plan.level ?? ground(...at), half: a / 2 });
    for (let i = 0; i < 3; i++) put(cube, 0xa09a8e, 0, 0.36 - i * 0.14, v + 0.2 + i * 0.3, a, 0.14, 0.4 + i * 0.04, S.concrete);
  };
  const battens = (tone, eave) => {
    for (const side of [0, 1, 2, 3]) on(side, (v) => { const a = side % 2 ? d : w; for (let u = -a / 2 + 0.3; u < a / 2; u += 0.42) put(cube, tone, u, (eave + 0.45) / 2, v, 0.05, eave - 0.45, 0.05); });
  };
  // Glazed porch with its own small gable roof.
  const porch = (v, a, deep, eave, tone, skin, trim, roof, roofSkin) => {
    const m = v + deep / 2;
    put(cube, 0x8a847a, 0, 0, m, a + 0.1, 0.9, deep + 0.1, S.stone);
    put(cube, tone, 0, (eave + 0.45) / 2, m, a, eave - 0.45, deep, S[skin]);
    put(gable, tone, 0, eave, m, deep, 0.75, a, S[skin], pi / 2);
    put(homeShapes.roof, roof, 0, eave - 0.05, m + 0.1, deep + 0.4, 0.93, a + 0.5, S[roofSkin], pi / 2);
    for (const f of [-1, 1]) { put(cube, trim, f * a / 2, (eave + 0.45) / 2, v + deep, 0.14, eave - 0.45, 0.14); pane(f * (a / 2 - 0.5), 1.75, v + deep, 0.5, 1.25, trim, 1); }
    steps(v + deep, 1.7);
  };
  const doors = (v, a, h, tone, trim) => {
    put(cube, trim, 0, 0.45 + h / 2, v + 0.02, a + 0.22, h + 0.14, 0.1);
    put(cube, tone, 0, 0.45 + h / 2, v + 0.06, a, h, 0.1, S.planks);
    put(cube, 0x33332f, 0.08, 1.4, v + 0.13, 0.05, 0.16, 0.06);
    if (a > 1.1) put(cube, 0x4b3a28, 0, 0.45 + h / 2, v + 0.115, 0.03, h, 0.02);
    for (const f of a > 1.1 ? [-1, 1] : [0]) put(cube, 0xffffff, f * a / 4, 0.45 + h * 0.72, v + 0.1, 0.36, h * 0.32, 0.05, paneMaterial);
  };
  const body = (u, v, a, b) => obstacles.push(planBox(one, u, v, a, b));
  plan = one;
  body(0, 0, w / 2 + 0.3, d / 2 + 0.3);
  if (kind === "log") {
    const wood = 0x91877a, trim = 0x6b5844, eave = 2.95, ridge = 6.1;
    walls(wood, "planks", eave);
    corners(0x776d60, eave, 0.34);
    for (const f of [-1, 1]) put(cube, 0x776d60, 2, 1.7, f * d / 2, 0.26, 2.5, 0.16);
    put(homeShapes.loft, 0x857a6b, 0, eave - 0.02, 0, w, ridge - eave, d, S.planks);
    topRoof(0xa89a82, "thatch", eave, ridge, 0.6, 0.75, "thatch");
    // Crossed sticks hold the ridge down.
    for (let i = 0; i < 15; i++) for (const f of [-1, 1]) {
      const u = -6 + i * 0.86;
      if (Math.abs(u + 1.7) > 0.5) put(cube, 0x6a5c4a, u, ridge + 0.17, f * 0.24, 0.1, 0.75, 0.09);
    }
    chimney(-1.7, ridge);
    for (const u of [-5.3, 4.9]) pane(u, 1.65, d / 2, 1, 1.15, trim, 1);
    pane(-1.45, 1.65, d / 2, 0.5, 1.15, trim, 0);
    doors(d / 2, 1.2, 1.95, 0x7a5d3f, trim);
    steps(d / 2, 1.9);
    on(2, (v) => { for (const u of [-5, 0.4]) pane(u, 1.9, v, 0.9, 0.5, trim, 1); });
    for (const side of [1, 3]) on(side, (v) => pane(0, 3.75, v, 0.6, 0.75, trim, 1));
  } else if (kind === "yellow") {
    const wall = 0xd8a23f, white = 0xf1eee4, tile = 0xb5553b, eave = 3.35, ridge = 7.3;
    walls(wall, "planks", eave);
    put(gable, wall, 0, eave, 0, w, ridge - eave, d, S.planks);
    topRoof(tile, "tiles", eave, ridge, 0.4, 0.5);
    corners(white, eave);
    for (const side of [0, 1, 2, 3]) on(side, (v) => put(cube, white, 0, 1, v + 0.02, side % 2 ? d : w, 0.09, 0.07));
    for (const side of [1, 3]) on(side, (v) => { put(cube, white, 0, eave, v + 0.02, d, 0.1, 0.07); for (const u of [-2, 2]) pane(u, 2, v, 1.1, 1.5, white); pane(0, 4.9, v, 1.05, 1.4, white); for (const u of [-2.1, 2.1]) pane(u, 4.3, v, 0.45, 0.6, white, 0); });
    for (const u of [-5.4, -3.3, 3.3, 5.4]) pane(u, 2, d / 2, 1.1, 1.5, white);
    on(2, (v) => { for (const u of [-5.2, 5.2]) pane(u, 2, v, 1.1, 1.5, white); pane(-3, 2, v, 0.6, 1.5, white, 0); pane(3, 2.1, v, 0.6, 1, white, 0); porch(v, 3, 1.3, 2.75, wall, "planks", white, tile, "tiles"); doors(v + 1.3, 0.95, 2, 0xa77b3d, white); });
    put(cube, wall, 0, 4.75, d / 2 - 1.9, 3.5, 2.5, 2.2, S.planks);
    for (const f of [-1, 1]) put(cube, white, f * 1.75, 4.95, d / 2 - 0.8, 0.13, 2, 0.13);
    put(homeShapes.lean, tile, 0, 5.98, d / 2 - 2, 4, 1.1, 3, S.tiles);
    pane(0, 5.05, d / 2 - 0.8, 1.5, 1.2, white, 2);
    porch(d / 2, 3.7, 1.4, 2.8, wall, "planks", white, tile, "tiles");
    doors(d / 2 + 1.4, 1.5, 2.05, 0xb0813f, white);
    for (const u of [-2.4, 2.4]) chimney(u, ridge);
    body(0, d / 2 + 0.7, 1.9, 1);
    body(0, -d / 2 - 0.65, 1.6, 0.9);
  } else if (kind === "white") {
    const wall = 0xf1efe9, trim = 0x6a6253, sheetTone = 0x55494a, eave = 3.7, ridge = 8.1;
    walls(wall, "plaster", eave, 0x716a62);
    put(gable, wall, 0, eave, 0, w, ridge - eave, d, S.plaster);
    topRoof(sheetTone, "metal", eave, ridge, 0.35, 0.45);
    for (const side of [1, 3]) on(side, (v) => { for (const u of [-2.1, 2.1]) pane(u, 2, v, 1.15, 1.5, trim); for (const u of [-1.1, 1.1]) pane(u, 5, v, 1.05, 1.45, trim); for (const u of [-3, 3]) pane(u, 4.6, v, 0.45, 0.65, trim, 0); pane(0, 6.9, v, 0.5, 0.65, trim, 0); });
    for (const side of [0, 2]) on(side, (v) => {
      put(cube, wall, 0, 4.85, v - 1.5, 4.1, 2.5, 3.04, S.plaster);
      put(homeShapes.lean, sheetTone, 0, 6.05, v - 1.55, 4.7, 1.25, 4, S.metal);
      pane(0, 4.95, v, 1.6, 1.4, trim, 2);
      for (const f of side ? [-1, 0] : [-1, 1]) pane(f * 4.1, 2, v, 1.6, 1.5, trim, 2);
    });
    for (const a of [-1, 1]) for (const b of [-1, 1]) put(cube, 0x3f3c3b, a * (w / 2 - 0.1), 2, b * (d / 2 + 0.06), 0.09, 3.5, 0.09);
    porch(d / 2, 3.8, 1.3, 2.95, wall, "plaster", trim, sheetTone, "metal");
    doors(d / 2 + 1.3, 1.3, 2.15, 0x8b7b60, trim);
    on(2, (v) => { put(cube, trim, 3.2, 1.6, v + 0.02, 1.15, 2.3, 0.1); put(cube, 0xd8d2c2, 3.2, 1.55, v + 0.06, 0.95, 2.1, 0.1, S.planks); put(cube, 0xa09a8e, 3.2, 0.2, v + 0.45, 1.5, 0.4, 0.8, S.concrete); });
    for (const u of [-2.3, 2.3]) chimney(u, ridge);
    body(0, d / 2 + 0.65, 1.95, 0.95);
  } else if (kind === "shed") {
    const wall = 0x8e2c24, white = 0xe9e5da, iron = 0x2b2826, eave = 2.7, ridge = 4.4 - 0.16;
    walls(wall, "planks", eave);
    put(gable, wall, 0, eave, 0, w, ridge - eave, d, S.planks);
    topRoof(0x4b4843, "metal", eave, ridge, 0.4, 0.5);
    battens(0x7d251e, eave);
    corners(white, eave);
    for (const u of [-2.65, 0]) {
      put(cube, white, u, 1.3, d / 2 + 0.05, 2.45, 2.35, 0.1);
      put(cube, 0x84291f, u, 1.25, d / 2 + 0.09, 2.2, 2.2, 0.1, S.planks);
      put(cube, iron, u, 1.25, d / 2 + 0.15, 0.03, 2.2, 0.02);
      for (const y of [0.55, 1.95]) for (const f of [-1, 1]) put(cube, iron, u + f * 0.75, y, d / 2 + 0.16, 0.65, 0.05, 0.03);
      put(cube, iron, u, 1.25, d / 2 + 0.17, 0.4, 0.06, 0.04);
    }
    put(cube, white, 2.35, 1.35, d / 2 + 0.05, 1.12, 2.1, 0.1);
    put(cube, 0x84291f, 2.35, 1.3, d / 2 + 0.09, 0.92, 1.95, 0.1, S.planks);
    pane(3.35, 1.75, d / 2 + 0.04, 0.5, 1.05, white, 0);
    for (const side of [1, 3]) on(side, (v) => put(cube, white, 0, eave, v + 0.02, d, 0.07, 0.07));
  } else {
    const wall = 0x33322f, oak = 0xa06a3e, black = 0x23262a, eave = 3.1, ridge = 6;
    walls(wall, "planks", eave, 0x9b9a96);
    put(gable, wall, 0, eave, 0, w, ridge - eave, d, S.planks);
    topRoof(0x3a4048, "metal", eave, ridge, 0.35, 0.5);
    battens(0x272623, eave);
    put(cube, oak, -5.6, 1.75, d / 2 + 0.03, 1, 2.6, 0.08, S.planks);
    pane(-3.6, 1.7, d / 2 + 0.04, 2.5, 2.15, black, 1);
    put(cube, oak, 4, 1.75, d / 2 + 0.03, 1.9, 2.6, 0.08, S.planks);
    pane(4, 2, d / 2 + 0.07, 1.65, 1.2, black, 1);
    // Covered entrance with a wooden screen.
    put(homeShapes.lean, 0x3a4048, 0, 2.75, d / 2 + 0.7, 4.1, 0.75, 1.8, S.metal);
    put(cube, oak, 0, 0.2, d / 2 + 0.8, 3.9, 0.4, 1.6, S.planks);
    put(cube, oak, 0, 0.09, d / 2 + 1.75, 3.9, 0.18, 0.4, S.planks);
    for (let i = 0; i < 9; i++) put(cube, oak, -1.75 + i * 0.16, 1.6, d / 2 + 1.45, 0.06, 2.4, 0.08);
    put(cube, oak, 1.85, 1.6, d / 2 + 1.45, 0.12, 2.4, 0.12);
    doors(d / 2, 1, 2.1, 0x24272b, black);
    for (const side of [1, 3]) on(side, (v) => { for (const u of [-1.9, 1.9]) pane(u, 1.75, v + 0.04, 0.9, 2.15, black, 0); });
    on(2, (v) => {
      pane(0, 1.7, v + 0.04, 2.7, 2.2, black, 1);
      pane(-4.1, 1.7, v + 0.04, 1.7, 2.1, black, 1);
      pane(4.1, 1.9, v + 0.04, 1.8, 0.7, black, 1);
      put(cube, oak, -1.6, 0.2, v + 1.3, 7.6, 0.36, 2.6, S.planks);
    });
    put(trunk, black, 1.9, ridge - 0.1, 0.5, 0.2, 1.9, 0.2);
    body(-0.05, d / 2 + 0.9, 2, 1.1);
    body(1.6, -d / 2 - 1.3, 3.9, 1.4);
  }
  plan = null;
}

const lotHalf = 10.6;
function homeLot(kind, cx, cz) {
  // The closest place by a road where the house, its yard and the way in all fit.
  const { w, d, gate } = homeKinds[kind], front = d / 2 + 6.6, back = d / 2 + 4.6, spots = [];
  for (const road of smoothRoads)
    for (let i = 1; i < road.length; i++) {
      const [a, b] = road[i - 1], u = road[i][0] - a, v = road[i][1] - b, L = Math.hypot(u, v) || 1;
      if (Math.hypot(a - cx, b - cz) > 190) continue;
      for (let t = 0; t < L; t += 4)
        for (const f of [1, -1])
          for (const away of [6, 9, 13]) {
            const p = a + (u * t) / L, q = b + (v * t) / L, x = p - (v / L) * f * (front + away), z = q + (u / L) * f * (front + away);
            const far = Math.hypot(x - cx, z - cz) + away * 2;
            if (far < 190) spots.push([far, x, z, quarterTo(x, z, p, q)]);
          }
    }
  spots.sort((a, b) => a[0] - b[0]);
  for (const [, x, z, quarter] of spots) {
    const one = quarterPlan(x, z, quarter, { kind, front, back });
    const [mx, mz, a, b] = planBox(one, 0, (front - back) / 2, lotHalf, (front + back) / 2);
    if (questSpots.some(([p, q]) => Math.abs(p - mx) < a + 12 && Math.abs(q - mz) < b + 12) || places.some(([p, q]) => Math.hypot(p - mx, q - mz) < 34)) continue;
    if (obstacles.some(([p, q, w, d]) => Math.abs(p - mx) < a + w + 1.6 && Math.abs(q - mz) < b + d + 1.6)) continue;
    let fits = true, low = 99, high = -99;
    for (let i = -2; i <= 2 && fits; i++)
      for (let j = -2; j <= 2 && fits; j++) {
        const u = mx + (i * a) / 2, v = mz + (j * b) / 2, y = ground(u, v);
        fits = inside(u, v) && sample(shoreGap, u, v) > 6 && offRoad(u, v) > 5.4 && onTrack(u, v) > 4 && !paved(u, v) && !onField(u, v);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    if (!fits || high - low > 1) continue;
    let v = front;
    while (v < front + 22 && openLand(...one.at(gate, v), 1.9) && offRoad(...one.at(gate, v)) > 2.6) v++;
    if (offRoad(...one.at(gate, v)) > 2.6 || offRoad(...one.at(0, d / 2)) >= offRoad(...one.at(0, -d / 2))) continue;
    one.road = v;
    // The floor sits on the highest corner, and the stone base reaches down to the lowest.
    one.level = Math.max(...[-1, 0, 1].flatMap((f) => [-1, 0, 1].map((g) => ground(...one.at((f * w) / 2, (g * d) / 2))))) - 0.12;
    return one;
  }
}
function stoneWall(one, u, v, p, q) {
  homeShapes.stone ??= fieldStone(0);
  const L = Math.hypot(p - u, q - v), n = Math.round(L / 0.5);
  for (let i = 0; i <= n; i++)
    for (let k = 0; k < 3; k++) {
      const j = Math.min(n, i + (k % 2) / 2), [x, z] = one.at(u + ((p - u) * j) / n, v + ((q - v) * j) / n);
      const a = lattice[(i * 37 + k * 101 + Math.floor(Math.abs(x) * 7)) % 60000], b = lattice[(i * 53 + k * 17 + Math.floor(Math.abs(z) * 11)) % 60000], g = 0.3 + a * 0.28;
      fixed(homeShapes.stone, new T.Color(g, g * (0.93 + b * 0.05), g * (0.84 + b * 0.1)), x + (a - 0.5) * 0.14, 0.15 + k * 0.29, z + (b - 0.5) * 0.14, 0.62 + a * 0.28, 0.4 + b * 0.16, 0.56 + b * 0.2, a * 40, surfaces.stone);
    }
  yardWall(planBox(one, (u + p) / 2, (v + q) / 2, Math.abs(p - u) / 2 + 0.35, Math.abs(q - v) / 2 + 0.35));
}
function makeLot(one) {
  const { kind, front, back, road } = one, { w, d, gate } = homeKinds[kind], side = gate < 0 ? -1 : 1, start = d / 2 + 1.4;
  driveway(one, gate, start, road, kind === "shed" ? 2.1 : 1.7);
  // A second car fits beside the way in.
  const bay = kind === "shed" ? -3.4 : gate + side * 2.9;
  if (Math.abs(bay) < lotHalf - 1) driveway(one, bay, start, front - 0.9, 1.4);
  if (kind !== "shed") {
    const path = d / 2 + 2.9, [from, to] = [one.at(0, path), one.at(gate, path)];
    yardLanes.push([from, to, 0.6]);
  }
  buildHome(kind, one);
  // Stone wall by the road and on one side, boards on the other, bushes at the back.
  const wall = (...ends) => stoneWall(one, ...ends);
  const gap = 2.9;
  wall(-lotHalf, front, gate - gap, front);
  wall(gate + gap, front, lotHalf, front);
  wall(-side * lotHalf, -back, -side * lotHalf, front - 0.6);
  for (let v = -back; v < front - 1; v += 2.4) {
    const [x, z] = one.at(side * lotHalf, v + 1.2);
    for (const y of [0.35, 0.65, 0.95]) fixed(cube, 0x8d7a62, x, y, z, 0.05, 0.12, 2.4, one.turn);
    fixed(cube, 0x6f5d49, ...((p) => [p[0], 0.55, p[1]])(one.at(side * lotHalf, v)), 0.11, 1.15, 0.11, one.turn);
  }
  const half = Math.ceil((front - 1 + back) / 2.4) * 1.2, boards = planBox(one, side * lotHalf, half - back, 0.1, half);
  yardWall(boards);
  solidFence(...boards);
  for (let u = -lotHalf + 1; u < lotHalf - 1; u += 1.15) {
    const [x, z] = one.at(u, -back), a = noise(x * 2, z * 2);
    if (Math.abs(u) > 1.4) yardTrees.push({ x, z, type: 3, h: 0.95 + a * 0.5, turn: a * 40 });
  }
  // Small birches where the yard is free.
  for (const [u, v] of [[-side * (lotHalf - 2.2), front - 2.6], [side * (lotHalf - 2.4), -back + 2.2], [-side * (lotHalf - 2.4), -back + 2]]) {
    const [x, z] = one.at(u, v), a = noise(x, z);
    if (Math.abs(u - gate) > 3.4 && Math.abs(u - bay) > 2.6 && a > 0.3) yardTrees.push({ x, z, type: 2, h: 3.6 + a * 2.4, turn: a * 40 });
  }
  // Firewood by the side wall and a letter box at the gate.
  const [px, pz] = one.at(-side * (lotHalf - 0.95), -1.5);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 9; k++) {
    const [x, z] = one.at(-side * (lotHalf - 0.95), -2.7 + k * 0.31);
    fixed(cube, [0xb48a5c, 0xa67c50, 0xc19a6b][(i + k) % 3], x, 0.17 + i * 0.27, z, 0.7, 0.24, 0.27, one.turn);
  }
  obstacles.push(one.odd ? [px, pz, 1.5, 0.45] : [px, pz, 0.45, 1.5]);
  const [mx, mz] = one.at(gate - gap - 0.3, front + 0.75);
  block(0x5b5d5e, mx, 0.55, mz, 0.07, 1.1, 0.07);
  fixed(cube, 0x2f5f8a, mx, 1.15, mz, 0.3, 0.32, 0.22, one.turn);
}
function makeLots() {
  makeHomeShapes();
  questSpots = [...places, ...busStops.map(([, x, z]) => worldAt(x, z)), ...[...sights, ...stations, ...jobSpots].map((one) => one.at), ...fleetSpots.map((one) => one.slice(3, 5)), ...[...storyDrives, ...Object.values(sideDrives)].flatMap((one) => (one.steps || []).map((step) => step.to).filter(Array.isArray))];
  buildDealer();
  const order = ["yellow", "log", "white", "dark"];
  villages.forEach(([, x, z], n) => {
    for (const kind of [order[n % 4], order[(n + 1) % 4], "shed", order[(n + 2) % 4]]) {
      const one = homeLot(kind, x, z);
      if (!one) continue;
      lots.push(one);
      makeLot(one);
    }
  });
}
const lots = [];

// The smaller houses of the old towns: a driveway beside each one and a fence behind it.
function homestead(x, z, w, d) {
  const one = quarterPlan(x, z, quarterTo(x, z, ...roadSpot(x, z)), { w, d });
  homesteads.push(one);
  return one;
}
function makeYards() {
  for (const one of homesteads) {
    const { w, d } = one;
    for (const side of [1, -1]) {
      const u = side * (w / 2 + 2.9);
      let v = -d / 2 + 1.2;
      while (v < 42 && openLand(...one.at(u, v), 1.8) && offRoad(...one.at(u, v)) > 2.6) v++;
      if (v < d / 2 + 2 || offRoad(...one.at(u, v)) > 2.6) continue;
      one.side = side;
      driveway(one, u, -d / 2 + 0.2, v, 1.6);
      break;
    }
  }
  for (const one of homesteads) {
    if (!one.side) continue;
    const { w, d, side } = one, back = -d / 2 - 4, far = -side * (w / 2 + 3.4), near = side * (w / 2 + 5.2), front = d / 2 + 2;
    const pieces = [];
    for (let i = 0; i < 6; i++) pieces.push([far + ((near - far) * (i + 0.5)) / 6, back, Math.abs(near - far) / 12, 0.06]);
    for (let i = 0; i < 5; i++) pieces.push([far, back + ((front - back) * (i + 0.5)) / 5, 0.06, (front - back) / 10]);
    plan = one;
    for (const [u, v, a, b] of pieces) {
      const [x, z, p, q] = planBox(one, u, v, a, b);
      if ([-1, 0, 1].some((k) => !openLand(x + k * p, z + k * q, 0.4) || offRoad(x + k * p, z + k * q) < 5 || paved(x + k * p, z + k * q)) || questSpots.some(([m, n]) => Math.hypot(m - x, n - z) < 10)) continue;
      for (const y of [0.35, 0.65, 0.95]) block(0x8d7a62, one.x + u, y, one.z + v, a * 2 + 0.05, 0.11, b * 2 + 0.05);
      for (const k of [-1, 1]) block(0x6f5d49, one.x + u + (a > b ? k * a : 0), 0.55, one.z + v + (a > b ? 0 : k * b), 0.11, 1.1, 0.11);
      (one.fence ??= []).push([x, z, p + 0.08, q + 0.08]);
      solidFence(x, z, p, q);
    }
    plan = null;
  }
  for (const one of homesteads) one.fence?.forEach(yardWall);
}
