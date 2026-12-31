// The existing 24 m scenery bins are independent of tree mesh LOD.
const trunkWidth = [0.0195, 0.019, 0.0145];  // Pine, spruce, birch; juniper stays passable.
const trunkContact = { t: 1, approach: 0, sideways: false };
function trunkHit(x, z, endX, endZ, heading, halfWidth, halfLength) {
  const dx = endX - x, dz = endZ - z;
  if (!dx && !dz) return null;
  const c = cos(heading), n = sin(heading);
  const sx = dx * c + dz * n, sz = dx * n - dz * c;
  const reach = Math.hypot(halfWidth, halfLength) + 1;
  let first = 1, approach = 0, sideways = false, contact = false;
  for (let i = Math.floor((Math.min(x, endX) - reach) / 24); i <= Math.floor((Math.max(x, endX) + reach) / 24); i++)
    for (let j = Math.floor((Math.min(z, endZ) - reach) / 24); j <= Math.floor((Math.max(z, endZ) + reach) / 24); j++) {
      const cell = treeCells.get(i + ":" + j);
      if (!cell) continue;
      for (let k = 0; k < cell.length; k++) {
        const t = cell[k], width = trunkWidth[t.type];
        if (!width) continue;
        const radius = width * t.h * (0.86 + 0.3 * (t.turn % 1));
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
