// Following a moving car. A mission step with `follow` (start, map units) and `to` on the same road
// borrows one of the other drivers, who waits there until the player arrives in a car.
// shortcut: one road only and no catching variant; add junction routing when a mission needs it.
const chaseClose = 9, chaseFar = 150;
function chaseStart(step) {
  const t = traffic.find((o) => o.roams && !o.car.visible) || traffic.find((o) => o.roams);
  if (!t) return; // No other drivers (2D): the step is an ordinary drive to `to`.
  if (!roadLengths) measureRoads();
  const from = worldAt(...step.follow), to = spotOf(step.to);
  const near = (line, [x, z]) => line.x.reduce((best, u, i) => {
    const gap = Math.hypot(u - x, line.z[i] - z);
    return gap < best[0] ? [gap, i * line.step] : best;
  }, [Infinity, 0]);
  const [, road, at, end] = driveLines.map((line, i) => {
    const a = near(line, from), b = near(line, to);
    return [a[0] + b[0], i, a[1], b[1]];
  }).sort((a, b) => a[0] - b[0])[0];
  const way = Math.sign(end - at), p = lanePose(road, at, way);
  Object.assign(t, { follow: true, roams: false, road, at, way, total: roadLengths[road], speed: 0, side: lane, turn: p.h, slip: 0, wheel: 0, holds: 0, arc: null, plan: null, seen: null, pass: 0, hit: 0, waits: 0, still: 0, stall: clock + 1 });
  placeCar(t.car, p.x, p.z, p.h);
  t.car.visible = dist(p.x, p.z) < 220;
  drive.chase = { t, end, on: false, done: false, close: 0, far: 0 };
}
function chaseEnd() {
  // The driver goes back to roaming the island.
  if (!drive?.chase) return;
  Object.assign(drive.chase.t, { follow: false, roams: true });
  drive.chase = null;
}
function chaseGap() {
  const { x, z } = drive.chase.t.car.position;
  return dist(x, z);
}
function chaseTick(dt, step) {
  // True when the car has arrived and the player is still with it.
  const c = drive.chase, { t } = c, d = chaseGap(), ready = inMissionVehicle(step);
  c.on ||= ready && d < 40;
  c.done ||= c.on && (c.end - t.at) * t.way < 6;
  if (!c.on || c.done) {
    t.stall = clock + 1;
    return c.done && ready && d < 40;
  }
  c.close = d < chaseClose && t.speed > 3 ? c.close + dt : 0;
  c.far = d > chaseFar ? c.far + dt : 0;
  if (c.close > 3) failDrive("Juht märkas sind. Hoia pikemat vahet");
  else if (c.far > 10) failDrive("Auto kadus silmist");
  return false;
}
function chaseHint() {
  const c = drive.chase, d = chaseGap(), far = "  •  " + Math.round(d) + " m";
  if (!c.on) return "Auto ootab, sõida talle järele" + far;
  if (c.done) return "Auto peatus, sõida juurde" + far;
  if (d < chaseClose + 3) return "Liiga lähedal! Hoia vahet";
  return (d > chaseFar * 0.7 ? "Jääd maha!" : "Püsi sabas") + far;
}
