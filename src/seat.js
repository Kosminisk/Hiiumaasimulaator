// The player inside a car: sitting pose, hands on the wheel, getting in and out.
// The game state changes at once. Only the picture catches up, so W or a new step never waits for it.
const boarding = { t: 0, time: 0, path: null, out: 0 }, sitTime = 0.5;
const carSeat = () => (s.car && !craft && myCar.userData.seat) || null;
const wheelTurn = () => -steerNow * 1.4;
const heroParts = () => (hero.userData.parts ??= [hero, heroHead, ...hero.userData.limbs.flatMap((l) => [l.leg, l.shin, l.arm, l.fore])]);
const seatSpot = new T.Vector3(), seatScale = new T.Vector3(), seatTurn = new T.Quaternion(), seatFrame = new T.Matrix4();

function sitPose({ frame, head, limbs }, seat, turn = 0, drop = 0) {
  // Hips on the seat, back against it, feet at the pedals and hands on the turning rim.
  const lean = -0.3, c = cos(lean), n = sin(lean), tilt = seat.tilt;
  frame.rotation.set(-lean, 0, 0);
  frame.position.set(seat.x, seat.y - drop - 0.94 * c, seat.z + 0.94 * n);
  head.rotation.set(lean * 0.85, turn * 0.22, 0);
  const own = (x, y, z) => {
    const u = y - frame.position.y, v = z - frame.position.z;
    return [x - seat.x, u * c - v * n, u * n + v * c];
  };
  for (const { f, leg, shin, arm, fore } of limbs) {
    const a = (f > 0 ? 0.25 : pi - 0.25) + turn, up = seat.rim * sin(a);
    leg.rotation.set(0, 0, 0);
    arm.rotation.set(0, 0, 0);
    reachFor([f * 0.093, 0.94, 0], [leg, shin], 0.42, 0.42, -1, own(seat.x + f * 0.12, seat.y - 0.26, seat.z - 0.66));
    reachFor([arm.position.x, 1.4, 0], [arm, fore], 0.28, 0.3, 1, own(seat.x + seat.rim * cos(a), seat.wheel[0] + up * cos(tilt), seat.wheel[1] + up * sin(tilt)));
  }
}
function keepPose() {
  for (const part of heroParts()) {
    (part.userData.from ??= new T.Vector3()).copy(part.position);
    (part.userData.turn ??= new T.Quaternion()).copy(part.quaternion);
  }
}
function mixPose(k) {
  // From the kept pose (0) to the one the figure has now (1).
  k = k * k * (3 - 2 * k);
  for (const part of heroParts()) {
    part.position.lerpVectors(part.userData.from, part.position, k);
    part.quaternion.slerpQuaternions(part.userData.turn, part.quaternion, k);
  }
}
function getIn(x, z) {
  // Called once the player belongs to the car. x and z are where the player stood.
  const seat = carSeat();
  boarding.path = null;
  boarding.out = 0;
  if (!seat || Math.hypot(x - s.x, z - s.y) > 7) return;
  const dx = x - s.x, dz = z - s.y, side = dx * cos(yaw) + dz * sin(yaw), back = -(dx * sin(yaw) - dz * cos(yaw));
  const { W, L } = myCar.userData.size, path = [[side, back]];
  // From the far side the way goes round the bonnet.
  if (side > -W) {
    if (side > 0 && back > -L) path.push([Math.max(side, W + 0.45), -L - 0.5]);
    path.push([-W - 0.45, back > L ? L + 0.5 : -L - 0.5]);
  }
  path.push([-W - 0.42, seat.z - 0.2]);
  let long = 0;
  for (let i = 1; i < path.length; i++) long += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  Object.assign(boarding, { path, long, t: 0, time: Math.min(1.1, long / 4.5) });
}
function getOut() {
  boarding.path = null;
  boarding.out = myCar.userData.seat ? sitTime : 0;
}
function heroInCar(seat, dt) {
  // The avatar stands in the frame of the car here.
  const b = boarding;
  if (b.path && ((b.t += dt) >= b.time + sitTime || Math.abs(velocity) > 1)) b.path = null;
  hero.position.set(0, 0, 0);
  if (!b.path) return sitPose(heroRig(), seat, wheelTurn(), myCar.userData.drop || 0);
  for (const part of heroParts()) part.rotation.set(0, 0, 0);
  let left = Math.min(1, b.time ? b.t / b.time : 1) * b.long, i = 1, step = 0;
  for (; i < b.path.length; i++) {
    step = Math.hypot(b.path[i][0] - b.path[i - 1][0], b.path[i][1] - b.path[i - 1][1]);
    if (left <= step || i === b.path.length - 1) break;
    left -= step;
  }
  const [ax, az] = b.path[i - 1], [bx, bz] = b.path[i], k = step ? Math.min(1, left / step) : 1;
  hero.position.set(ax + (bx - ax) * k, 0, az + (bz - az) * k);
  if (b.t < b.time) {
    hero.rotation.y = Math.atan2(ax - bx, az - bz);
    strideTime += dt * 8.5;
    for (const { f, leg, shin, arm, fore } of hero.userData.limbs) {
      const swing = sin(strideTime + (f > 0 ? pi : 0));
      leg.rotation.x = swing * 0.6;
      shin.rotation.x = -Math.max(0, cos(strideTime + (f > 0 ? pi : 0))) * 0.8;
      arm.rotation.x = -swing * 0.5;
      fore.rotation.x = 0.5;
    }
    return;
  }
  keepPose();
  sitPose(heroRig(), seat, wheelTurn(), myCar.userData.drop || 0);
  mixPose((b.t - b.time) / sitTime);
}
function heroOutOfCar(dt) {
  // Called after the walking pose: the seat fades out of it.
  boarding.out = Math.max(0, boarding.out - dt);
  const seat = myCar.userData.seat;
  // The first-person camera sits in this head, so there the body stands up at once.
  if (!seat || useEyeView() || dist(...s.carAt) > 5) return (boarding.out = 0);
  keepPose();
  sitPose(heroRig(), seat, wheelTurn(), myCar.userData.drop || 0);
  avatar.updateMatrixWorld(true);
  myCar.updateMatrixWorld(true);
  seatFrame.copy(avatar.matrixWorld).invert().multiply(myCar.matrixWorld);
  hero.position.applyMatrix4(seatFrame);
  seatFrame.decompose(seatSpot, seatTurn, seatScale);
  hero.quaternion.premultiply(seatTurn);
  mixPose(boarding.out / sitTime);
}
