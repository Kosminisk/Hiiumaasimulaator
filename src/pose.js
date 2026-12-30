// Plays the recorded movements of moves.js on the figures.
// A pose is 35 numbers: hips 0–2, chest turn 3–6, head turn 7–10, right and left ankle 11–16,
// then upper arm and forearm directions, right 17–22 and left 23–28, seen from the chest,
// and the right and left knee 29–34.
// Figures face +z. The hero and the pedestrians copied from the hero face -z, so they pass `away`.
const poseSize = 35, askArm = new T.Quaternion().setFromEuler(new T.Euler(-0.75, 0, 0.09));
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
const poseX = [0, 11, 14, 29, 32], poseZ = [2, 13, 16, 31, 34];
const moveDone = (rig) => !moves[rig.move].loop && rig.moveTime >= moves[rig.move].seconds;
function playMove(rig, name, dt, pace = 1) {
  if (rig.move !== name) {
    rig.before = rig.pose;
    rig.fade = rig.pose ? 1 : 0;
    rig.move = name;
    rig.moveTime = moves[name].loop ? rig.phase || 0 : 0;
    if (rig.before && rig.g) {
      // Getting up or lying down moves the hips. Move the person along, so that the next movement starts there.
      const next = movePose(name, rig.moveTime), x = rig.before[0] - next[0], z = rig.before[2] - next[2], turn = rig.g.rotation.y;
      rig.g.position.x += x * cos(turn) + z * sin(turn);
      rig.g.position.z += z * cos(turn) - x * sin(turn);
      rig.before = rig.before.map((v, i) => (poseX.includes(i) ? v - x : poseZ.includes(i) ? v - z : v));
    }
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
    // The ankle goes exactly where it was, and the knee as near to its place as the leg allows.
    poseFore.set(p[a] * s, p[a + 1], p[a + 2] * s).applyMatrix4(poseInverse).sub(leg.position);
    poseHinge.set(p[a + 18] * s, p[a + 19], p[a + 20] * s).applyMatrix4(poseInverse).sub(leg.position);
    const reach = Math.min(0.838, poseFore.length()), half = reach / 2;
    poseFore.normalize();
    poseHinge.addScaledVector(poseFore, -poseHinge.dot(poseFore));
    // A straight leg leaves the knee open, so lean forward.
    poseHinge.add(poseSide.set(0, 0, 0.02 * s).addScaledVector(poseFore, -poseSide.z * poseFore.z)).normalize();
    poseUpper.copy(poseFore).multiplyScalar(half).addScaledVector(poseHinge, Math.sqrt(0.42 * 0.42 - half * half)).normalize();
    poseHinge.crossVectors(poseHinge, poseFore).multiplyScalar(s).normalize();
    poseUpper.negate();
    leg.quaternion.setFromRotationMatrix(poseBasis.makeBasis(poseHinge, poseUpper, poseSide.crossVectors(poseHinge, poseUpper)));
    shin.rotation.x = s * 2 * Math.acos(half / 0.42);
    poseUpper.set(p[u] * s, p[u + 1], p[u + 2] * s).normalize();
    poseFore.set(p[u + 3] * s, p[u + 4], p[u + 5] * s).normalize();
    // The elbow folds around one axis. A straight arm leaves it open, so lean towards the usual one.
    poseHinge.crossVectors(poseFore, poseUpper).multiplyScalar(s).add(poseSide.set(0.08, 0, 0));
    poseHinge.addScaledVector(poseUpper, -poseHinge.dot(poseUpper)).normalize();
    poseUpper.negate();
    arm.quaternion.setFromRotationMatrix(poseBasis.makeBasis(poseHinge, poseUpper, poseSide.crossVectors(poseHinge, poseUpper)));
    fore.rotation.x = s * -Math.acos(Math.max(-1, Math.min(1, -poseFore.dot(poseUpper))));
  }
  if (rig.bottle) aimBottle(rig);
}
// A bottle stays upright in the hand, and tips its neck to the lips when the hand comes near them.
const bottleLips = new T.Vector3(), bottleTurn = new T.Quaternion();
function aimBottle({ g, head, bottle }) {
  g.updateMatrixWorld(true);
  bottleLips.set(0, -0.055, 0.112).applyMatrix4(head.matrixWorld);
  poseSide.setFromMatrixPosition(bottle.matrixWorld);
  bottleLips.sub(poseSide);
  const near = Math.max(0, Math.min(1, (0.5 - bottleLips.length()) / 0.2)), k = near * near * (3 - 2 * near);
  poseUpper.set(0, 1, 0).lerp(bottleLips.normalize(), k).normalize();
  bottle.quaternion.setFromUnitVectors(poseSide.set(0, 1, 0), poseUpper).premultiply(bottle.parent.getWorldQuaternion(bottleTurn).invert());
}
// Expressions: how far the brows rise and tilt, and how the closed mouth curves.
const moods = { calm: [0, 0, 0], glad: [0.004, -0.12, 1], shock: [0.011, -0.2, 0], angry: [-0.0045, 0.42, -0.8] };
// Show a mood for a while. Call it every frame for as long as the reason lasts, or once with a longer time.
function feel(p, mood, time = 0.3) {
  p.mood = mood;
  p.moodEnd = clock + time;
}
// Blinking, a mouth that moves with the voice, and a head that follows the player. Call it once the body has its pose for this frame.
const faceTurn = new T.Quaternion(), faceUp = new T.Vector3(0, 1, 0);
let shutLids, lipLine;
function addLids(head, look) {
  if (!shutLids) {
    const pair = new T.Group();
    for (const f of [-1, 1]) model(pair, round, 0xffffff, f * 0.034, 0.0165, 0.0932, 0.0156, 0.0106, 0.0112).rotation.y = f * 0.28;
    compact(pair);
    shutLids = pair.children[0].geometry;
  }
  const lids = new T.Mesh(shutLids, mat(new T.Color(look.tone ?? 0xc98f6b).multiplyScalar(0.62).getHex()));
  lids.visible = false;
  // The inside of an open mouth, drawn only while a line is heard.
  const mouth = model(head, round, 0x2b0f0d, 0, -0.0555, 0.0985, 0.019, 0.004, 0.0085);
  mouth.visible = false;
  if (!lipLine) {
    // A line whose ends turn up. Its height sets a smile, and a negative one a frown.
    const points = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((x) => new T.Vector3(x * 0.023, x * x * 0.013 - 0.004, -x * x * 0.0045));
    lipLine = new T.TubeGeometry(new T.CatmullRomCurve3(points), 12, 0.0017, 5);
  }
  const smile = model(head, lipLine, 0x4a201b, 0, -0.0555, 0.1015);
  smile.visible = false;
  head.add(lids);
  return { lids, mouth, smile, brows: addBrows(head, look), face: [0, 0, 0] };
}
function liveFace(p, d, dt) {
  const asleep = p.move === "sleep" || (p.move === "lieDown" && moveDone(p));
  // Everyone blinks at their own pace, and now and then twice.
  const beat = (clock * 0.27 + (p.blink ?? p.phase) * 1.7) % 1, twice = sin(Math.floor(clock * 0.27 + (p.blink ?? p.phase) * 1.7) * 5.1) > 0.4;
  const mood = !asleep && p.moodEnd > clock ? p.mood : "calm";
  p.face.forEach((v, i) => (p.face[i] = v + (moods[mood][i] - v) * Math.min(1, dt * 9)));
  const [lift, tilt, curve] = p.face;
  p.brows.forEach((brow, i) => {
    brow.visible = d < 30;
    brow.position.y = 0.0435 + lift;
    brow.rotation.z = (i ? 1 : -1) * tilt;
  });
  p.lids.visible = asleep || mood !== "shock" && ( beat < 0.035 || (twice && beat > 0.075 && beat < 0.105));
  // Only a running line eases the mouth. It shuts at once when the line ends or someone else speaks.
  const talks = voiceNow && voiceWho === p, gape = mood === "shock" && !talks ? 0.75 : 0;
  if (!talks && !gape) p.open = 0;
  else p.open = (p.open || 0) + ((gape || voiceLevel()) - (p.open || 0)) * Math.min(1, dt * 22);
  p.mouth.visible = p.open > 0.06;
  p.mouth.scale.y = 0.003 + p.open * 0.009;
  p.mouth.scale.x = gape ? 0.013 : 0.019;
  p.smile.visible = d < 20 && !p.mouth.visible && Math.abs(curve) > 0.12;
  p.smile.scale.y = curve;
  let want = 0;
  if (d < 9 && !asleep && !["lieDown", "getUpBack", "drink"].includes(p.move)) {
    const { x, y, z, w } = p.frame.quaternion, chest = p.g.rotation.y + (p.away ? pi : 0) + Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y));
    const gap = angleGap(Math.atan2(s.x - p.g.position.x, s.y - p.g.position.z), chest);
    // Nobody looks straight behind their own back.
    if (Math.abs(gap) < 2) want = within(gap, 0.95);
  }
  p.glance = (p.glance || 0) + (want - (p.glance || 0)) * Math.min(1, dt * 5);
  p.head.quaternion.premultiply(faceTurn.setFromAxisAngle(faceUp, p.glance));
}
// The hero as playMove wants it. Call it after animateHero, every frame, instead of the usual walk.
// Set its move and pose to null first to start at once instead of blending from the last movement.
// The get-up moves end, and the lie-down moves begin, standing at the hero's own position.
const heroRig = () => (hero.userData.rig ??= { frame: hero, head: heroHead, limbs: hero.userData.limbs, away: true });
