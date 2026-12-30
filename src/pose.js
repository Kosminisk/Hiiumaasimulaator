// Plays the recorded movements of moves.js on the figures.
// A pose is 29 numbers: hips 0–2, chest turn 3–6, head turn 7–10, right and left ankle 11–16,
// then upper arm and forearm directions, right 17–22 and left 23–28, seen from the chest.
// Figures face +z. The hero and the pedestrians copied from the hero face -z, so they pass `away`.
const poseSize = 29, askArm = new T.Quaternion().setFromEuler(new T.Euler(-0.75, 0, 0.09));
function moveFrames(move) {
  if (!move.values) {
    const bytes = Uint8Array.from(atob(move.data), (c) => c.charCodeAt(0));
    move.values = Float32Array.from(new Int16Array(bytes.buffer), (v) => v / 12000);
  }
  return move.values;
}
function movePose(name, time) {
  const move = moves[name], values = moveFrames(move), n = move.frames;
  let at = move.loop ? (((time / move.seconds) % 1) + 1) % 1 * n : Math.min(1, time / move.seconds) * (n - 1);
  const a = Math.floor(at) % n, b = move.loop ? (a + 1) % n : Math.min(n - 1, a + 1), k = at - Math.floor(at), pose = [];
  for (let i = 0; i < poseSize; i++) pose.push(values[a * poseSize + i] * (1 - k) + values[b * poseSize + i] * k);
  return pose;
}
// Two turns can describe the same direction with opposite signs, so take the nearer one.
function blendPose(a, b, k) {
  const near = [3, 7].map((i) => (a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -1 : 1));
  return a.map((v, i) => v * (1 - k) + b[i] * k * (i > 2 && i < 7 ? near[0] : i > 6 && i < 11 ? near[1] : 1));
}
const moveDone = (rig) => !moves[rig.move].loop && rig.moveTime >= moves[rig.move].seconds;
function playMove(rig, name, dt, pace = 1) {
  if (rig.move !== name) {
    rig.before = rig.pose;
    rig.fade = rig.pose ? 1 : 0;
    rig.move = name;
    rig.moveTime = moves[name].loop ? rig.phase || 0 : 0;
  }
  rig.moveTime += dt * pace;
  rig.fade = Math.max(0, rig.fade - dt / 0.35);
  const now = movePose(name, rig.moveTime);
  setPose(rig, (rig.pose = rig.fade ? blendPose(now, rig.before, rig.fade * rig.fade * (3 - 2 * rig.fade)) : now));
}
const poseUpper = new T.Vector3(), poseFore = new T.Vector3(), poseHinge = new T.Vector3(), poseSide = new T.Vector3(), poseBasis = new T.Matrix4(), poseInverse = new T.Matrix4();
function setPose(rig, p) {
  const { frame, head, limbs } = rig, s = rig.away ? -1 : 1;
  frame.quaternion.set(p[3] * s, p[4], p[5] * s, p[6]).normalize();
  // The hips lead, and the chest turns around them.
  frame.position.set(p[0] * s, p[1], p[2] * s).sub(poseUpper.set(0, 0.94, 0).applyQuaternion(frame.quaternion));
  head.quaternion.set(p[7] * s, p[8], p[9] * s, p[10]).normalize();
  frame.updateMatrix();
  poseInverse.copy(frame.matrix).invert();
  for (const { f, leg, shin, arm, fore } of limbs) {
    const left = f * s > 0 ? 1 : 0, a = 11 + left * 3, u = 17 + left * 6;
    leg.rotation.y = 0;
    poseUpper.set(p[a] * s, p[a + 1], p[a + 2] * s).applyMatrix4(poseInverse);
    reachFor([f * 0.093, 0.94, 0], [leg, shin], 0.42, 0.42, s, poseUpper.toArray());
    poseUpper.set(p[u] * s, p[u + 1], p[u + 2] * s).normalize();
    poseFore.set(p[u + 3] * s, p[u + 4], p[u + 5] * s).normalize();
    // The elbow folds around one axis. A straight arm leaves it open, so lean towards the usual one.
    poseHinge.crossVectors(poseFore, poseUpper).multiplyScalar(s).add(poseSide.set(0.08, 0, 0));
    poseHinge.addScaledVector(poseUpper, -poseHinge.dot(poseUpper)).normalize();
    poseUpper.negate();
    arm.quaternion.setFromRotationMatrix(poseBasis.makeBasis(poseHinge, poseUpper, poseSide.crossVectors(poseHinge, poseUpper)));
    fore.rotation.x = s * -Math.acos(Math.max(-1, Math.min(1, -poseFore.dot(poseUpper))));
  }
}
