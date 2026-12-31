// The size of the island. Data is written in map units (see AGENTS.md). worldAt
// turns them into metres in the game: the distance between places grows, while
// each place keeps its own size, so houses, yards and quays stay as they were built.
const WORLD_SCALE = 2.5;
// The island grows around Kärdla. The town and its airport keep their old positions.
const unitKm = 0.0575 / WORLD_SCALE; // One metre in the game stands for this many real kilometres.
const mapHeart = [736, 248];
const MAP = {
  x: mapHeart[0] * (1 - WORLD_SCALE), z: mapHeart[1] * (1 - WORLD_SCALE),
  w: 1100 * WORLD_SCALE, h: 890 * WORLD_SCALE,
};
const { worldAt, widen, widePath, mapDistance, townPoint } = (() => {
  const K = WORLD_SCALE;
  // Circles that keep their size: x, z, radius. Close ones move together.
  const circles = [
    [754, 258, 36], [743, 238, 26], [698, 238, 26], [722, 250, 24], [778, 262, 13], [664, 272, 14], [653, 261, 17], // Kärdla
    [796, 266, 10], [818, 270, 14], // The main road between Kärdla and the airport. A gap here folds it back on itself.
    [808, 246, 16], [829, 246, 17], [850, 246, 14], [840, 260, 16], // Airport
    [570, 300, 36], [775, 553, 32], [210, 391, 34], [626, 99, 32], [602, 787, 32], [985, 490, 30], [81, 350, 30], [500, 420, 26],
    [474, 280, 24], [462, 262, 17], [485, 321, 16], [512, 318, 22], [522, 330, 14], [392, 364, 24], [320, 365, 17],
    [98, 384, 22], [105, 371, 10], [676, 120, 28], [872, 330, 24], [934, 384, 24], [948, 474, 26], [927, 447, 26], [912, 451, 17], [960, 494, 16], [975, 521, 14], // Heltermaa with its shore
    [1034, 530, 24], [842, 526, 24], [858, 532, 14], [826, 630, 24], [850, 628, 16], [790, 645, 30],
    [690, 690, 24], [622, 752, 24], [566, 770, 16], [585, 760, 10], [512, 668, 24], [516, 612, 24], [648, 500, 24], [676, 540, 24],
    [722, 336, 24], [812, 384, 44], [452, 470, 18], [600, 135, 16], [640, 122, 10], [735, 580, 16], [812, 411, 10],
  ];
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2];
  const groups = [];
  for (const one of circles) {
    const near = groups.filter((g) => g.some((c) => gap(c, one) < 5));
    const joined = [one, ...near.flat()];
    for (const g of near) groups.splice(groups.indexOf(g), 1);
    groups.push(joined);
  }
  for (const g of groups) {
    g.home = g.some((c) => c[0] === 754 && c[1] === 258);
    g.x = g.home ? mapHeart[0] : g.reduce((n, c) => n + c[0], 0) / g.length;
    g.z = g.home ? mapHeart[1] : g.reduce((n, c) => n + c[1], 0) / g.length;
  }
  for (const g of groups)
    g.band = Math.min(24, ...groups.filter((o) => o !== g).flatMap((o) => o.flatMap((a) => g.map((b) => gap(a, b) / 2))));
  const reach = (g, x, z) => {
    let d = Infinity;
    for (const [a, b, r] of g) d = Math.min(d, Math.hypot(a - x, b - z) - r);
    return d;
  };
  const inPlace = (x, z) => groups.some((g) => reach(g, x, z) <= 0);
  function worldAt(x, z) {
    for (const g of groups) {
      const t = reach(g, x, z) / g.band;
      if (t >= 1) continue;
      const w = t <= 0 ? 1 : 1 - t * t * (3 - 2 * t);
      return [x + (K - 1) * (x - mapHeart[0] - w * (x - g.x)), z + (K - 1) * (z - mapHeart[1] - w * (z - g.z))];
    }
    return [x + (K - 1) * (x - mapHeart[0]), z + (K - 1) * (z - mapHeart[1])];
  }
  // Move a position in data once. Anything after x and z, such as a heading, stays.
  const source = new Map();
  function widen(at) {
    if (source.has(at)) return at;
    source.set(at, [at[0], at[1]]);
    [at[0], at[1]] = worldAt(at[0], at[1]);
    return at;
  }
  // How many times longer the trip between two widened positions became.
  function mapDistance(a, b) {
    const p = source.get(a), q = source.get(b);
    if (!p || !q) return K;
    const old = Math.hypot(p[0] - q[0], p[1] - q[1]);
    return old < 1 ? 1 : Math.max(1, Math.min(2 * K, Math.hypot(a[0] - b[0], a[1] - b[1]) / old));
  }
  // A line in map units as a line in the game. `round` cuts the corners of a road.
  function widePath(points, round = false, local = false) {
    let line = points;
    if (round) {
      // Round the corners a little so the asphalt has no sharp kinks.
      line = [points[0]];
      for (let i = 1; i < points.length - 1; i++) {
        const [x, z] = points[i], most = local ? 5 : inPlace(x, z) ? 9 : 5;
        const cut = ([a, b]) => {
          const L = Math.hypot(a - x, b - z), t = Math.min(most, L * 0.35) / L;
          return [x + (a - x) * t, z + (b - z) * t];
        };
        const p = cut(points[i - 1]), q = cut(points[i + 1]);
        for (let j = 0; j <= 6; j++) {
          const t = j / 6, u = 1 - t;
          line.push([u * u * p[0] + 2 * u * t * x + t * t * q[0], u * u * p[1] + 2 * u * t * z + t * t * q[1]]);
        }
      }
      line.push(points.at(-1));
    }
    if (local) return line;
    const put = (p) => Object.assign(worldAt(...p), { map: p }), out = [put(line[0])];
    // Add points only where the island stretches unevenly.
    const split = (p, q, a, b, depth) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      let bend = 0;
      for (let k = 1; k < 16 && bend < 0.15; k++) {
        const [x, z] = worldAt(p[0] + ((q[0] - p[0]) * k) / 16, p[1] + ((q[1] - p[1]) * k) / 16);
        bend = Math.abs((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / L;
      }
      if (bend >= 0.15 && depth < 9) {
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], c = put(m);
        split(p, m, a, c, depth + 1);
        split(m, q, c, b, depth + 1);
      } else out.push(b);
    };
    for (let i = 1; i < line.length; i++) split(line[i - 1], line[i], out.at(-1), put(line[i]), 0);
    return round ? soften(out) : out;
  }
  // Stretching bends a road sharply in a few places. Walk it in even steps of
  // about 3 m and average the neighbours, so the edge line has no kinks. Ends stay,
  // and every point keeps its place in map units in `map`.
  function soften(path) {
    let line = [path[0]], left = 3;
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1], q = path[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const mix = (a, b) => [0, 1].map((k) => a[k] + ((b[k] - a[k]) * left) / L);
      for (; left < L; left += 3) line.push(Object.assign(mix(p, q), { map: mix(p.map, q.map) }));
      left -= L;
    }
    if (left > 1.5 && line.length > 1) line.pop();
    line.push(path.at(-1));
    for (let n = 0; n < 6; n++)
      line = line.map((p, i) => (i && i < line.length - 1 ? Object.assign([0, 1].map((k) => (line[i - 1][k] + 2 * p[k] + line[i + 1][k]) / 4), { map: p.map }) : p));
    return line;
  }
  // Within Kärdla the street survey uses its own metre grid. Register it so
  // shared mission pins are not projected a second time by widenStories().
  function townPoint(x,z,...rest) {
    const p = [x,z,...rest];
    source.set(p, [736+(x-736)/K,248+(z-248)/K]);
    return p;
  }
  return { worldAt, widen, widePath, mapDistance, townPoint };
})();
// Older saves hold positions in map units.
function widerSave(game) {
  if (!game || game.map === 2) return game;
  const moved = { ...game, map: 2 }, fits = (x, z) => Number.isFinite(x) && x >= 0 && x <= 1100 && Number.isFinite(z) && z >= 0 && z <= 900;
  if (fits(game.x, game.y)) [moved.x, moved.y] = worldAt(game.x, game.y);
  if (Array.isArray(game.carAt) && fits(...game.carAt)) moved.carAt = [...worldAt(...game.carAt), ...game.carAt.slice(2)];
  if (Number.isFinite(game.distance)) moved.distance = game.distance * WORLD_SCALE;
  delete moved.best; // The sprint is longer now.
  return moved;
}
