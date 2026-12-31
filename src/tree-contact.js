// The existing 24 m scenery bins are independent of tree mesh LOD. Stone walls and boulders share them.
const trunkWidth = [0.0195, 0.019, 0.0145, 0.12];  // Pine, spruce, birch, juniper.
const stoneCells = new Map();
function solidStone(x, z, r) {
  const cell = Math.floor(x / 24) + ":" + Math.floor(z / 24);
  if (!stoneCells.has(cell)) stoneCells.set(cell, []);
  stoneCells.get(cell).push({ x, z, r });
}
// Obstacles only stop the middle of a car, which jumps over thin boards at speed. Takes the same four numbers.
function solidFence(x, z, w, d) {
  const n = Math.ceil(Math.max(w, d) / 0.3);
  for (let i = 0; i <= n; i++) solidStone(x + w * ((2 * i) / n - 1), z + d * ((2 * i) / n - 1), 0.1);
}
const trunkRadius = (t) => t.r ?? trunkWidth[t.type] * t.h * (0.86 + 0.3 * (t.turn % 1));
const trunkContact = { t: 1, approach: 0, sideways: false };
function trunkHit(x, z, endX, endZ, heading, halfWidth, halfLength) {
  const dx = endX - x, dz = endZ - z;
  if (!dx && !dz) return null;
  const c = cos(heading), n = sin(heading);
  const sx = dx * c + dz * n, sz = dx * n - dz * c;
  const reach = Math.hypot(halfWidth, halfLength) + 1.4;
  let first = 1, approach = 0, sideways = false, contact = false;
  for (let i = Math.floor((Math.min(x, endX) - reach) / 24); i <= Math.floor((Math.max(x, endX) + reach) / 24); i++)
    for (let j = Math.floor((Math.min(z, endZ) - reach) / 24); j <= Math.floor((Math.max(z, endZ) + reach) / 24); j++) {
      const key = i + ":" + j, trees = treeCells.get(key), stones = stoneCells.get(key);
      const many = trees?.length || 0, all = many + (stones?.length || 0);
      for (let k = 0; k < all; k++) {
        const t = k < many ? trees[k] : stones[k - many], radius = trunkRadius(t);
        const a = t.x - x, b = t.z - z;
        const tx = a * c + b * n, tz = a * n - b * c;
        const w = halfWidth + radius, l = halfLength + radius;
        if ((Math.abs(sx) < 1e-8 && Math.abs(tx) >= w) ||
            (Math.abs(sz) < 1e-8 && Math.abs(tz) >= l)) continue;
        const xNear = Math.abs(sx) < 1e-8 ? -Infinity : (tx - Math.sign(sx) * w) / sx;
        const zNear = Math.abs(sz) < 1e-8 ? -Infinity : (tz - Math.sign(sz) * l) / sz;
        const near = Math.max(xNear, zNear);
        if (near < -1e-8) {
          // A steering step or old save can begin inside a trunk. Permit escape
          // toward the nearest face (or tangentially), not through the trunk.
          if (Math.abs(tx) >= w || Math.abs(tz) >= l) continue;
          const sideFace = w - Math.abs(tx) < l - Math.abs(tz);
          const toward = sideFace ? tx * sx : tz * sz;
          if (toward <= 1e-8) continue;
          first = 0;
          contact = true;
          sideways = sideFace;
          // Recovering from overlap is not a new impact.
          approach = 0;
          continue;
        }
        if (near > first) continue;
        const xFar = xNear === -Infinity ? Infinity : (tx + Math.sign(sx) * w) / sx;
        const zFar = zNear === -Infinity ? Infinity : (tz + Math.sign(sz) * l) / sz;
        if (near >= Math.min(xFar, zFar)) continue;
        first = Math.max(0, near);
        contact = true;
        sideways = xNear > zNear;
        approach = Math.abs(sideways ? sx : sz);
      }
    }
  if (!contact) return null;
  // Scratch result: consume before calling trunkHit again.
  trunkContact.t = first;
  trunkContact.approach = approach;
  trunkContact.sideways = sideways;
  return trunkContact;
}
// How far the corners of a car reach into a building. Walls already hold half a metre of room for a walker,
// and parked vehicles room for a whole car. A car whose middle is inside may always drive out.
const wallPush = [0, 0];
function wallContact(x, z, heading, halfWidth, halfLength) {
  const c = cos(heading), n = sin(heading), w = halfWidth - 0.35, l = halfLength - 0.45;
  wallPush[0] = wallPush[1] = 0;
  for (const wall of obstacles) {
    const [a, b, p, q] = wall, dx = x - a, dz = z - b;
    if (wall.car || Math.abs(dx) > p + l + w || Math.abs(dz) > q + l + w) continue;
    const besideX = Math.abs(dx) >= p, besideZ = Math.abs(dz) >= q;
    if (!besideX && !besideZ) continue;
    for (const f of [-1, 1])
      for (const e of [-1, 1]) {
        const u = dx + f * w * c + e * l * n, v = dz + f * w * n - e * l * c;
        if (Math.abs(u) >= p || Math.abs(v) >= q) continue;
        const outX = Math.sign(dx) * p - u, outZ = Math.sign(dz) * q - v;
        if (besideX && (!besideZ || Math.abs(outX) < Math.abs(outZ))) {
          if (Math.abs(outX) > Math.abs(wallPush[0])) wallPush[0] = outX;
        } else if (Math.abs(outZ) > Math.abs(wallPush[1])) wallPush[1] = outZ;
      }
  }
  return wallPush[0] || wallPush[1] ? wallPush : null;
}
// Walkers, cyclists and riders slide around a trunk. A jump clears the stones.
const passSpot = [0, 0];
function passTrunks(x, z, radius, high) {
  passSpot[0] = x;
  passSpot[1] = z;
  for (let i = Math.floor((x - 2) / 24); i <= Math.floor((x + 2) / 24); i++)
    for (let j = Math.floor((z - 2) / 24); j <= Math.floor((z + 2) / 24); j++) {
      const key = i + ":" + j, trees = treeCells.get(key), stones = high > 0.35 ? null : stoneCells.get(key);
      const many = trees?.length || 0, all = many + (stones?.length || 0);
      for (let k = 0; k < all; k++) {
        const t = k < many ? trees[k] : stones[k - many], room = radius + trunkRadius(t);
        const dx = passSpot[0] - t.x, dz = passSpot[1] - t.z, d = Math.hypot(dx, dz);
        if (d >= room || !d) continue;
        passSpot[0] = t.x + (dx / d) * room;
        passSpot[1] = t.z + (dz / d) * room;
      }
    }
  return passSpot;
}
