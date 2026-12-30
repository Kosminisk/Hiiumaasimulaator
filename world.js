// All distances use the same local coordinates as the map.
const T = THREE,
  sin = Math.sin,
  cos = Math.cos,
  pi = Math.PI;
let lite = false,
  slowFrames = 0;
let renderer,
  mapOpen = true,
  yaw = 0,
  camYaw = 0,
  velocity = 0,
  wide = false,
  audioCtx;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.12, 620);
const bike = new T.Group(),
  mount = new T.Group(),
  avatar = new T.Group();
const clusters = [],
  obstacles = [],
  tokens = [],
  pedals = [],
  legs = [],
  wheels = [];
const cube = new T.BoxGeometry(),
  round = new T.SphereGeometry(1, 20, 14);
const trunk = new T.CylinderGeometry(1, 1, 1, 14),
  cone = new T.ConeGeometry(1, 1, 8);
const mats = new Map(),
  tmp = new T.Object3D(),
  batches = new Map();
function mat(color) {
  if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.75 }));
  return mats.get(color);
}
function model(parent, geo, color, x, y, z, w = 1, h = 1, d = 1) {
  const obj = new T.Mesh(geo, typeof color === "object" ? color : mat(color));
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  parent.add(obj);
  return obj;
}
// Batch repeated scenery by region to keep the number of draw calls low.
function fixed(
  geo,
  color,
  x,
  y,
  z,
  w,
  h,
  d,
  rot = 0,
  material = mat(0xffffff),
) {
  const key =
    geo.id + ":" + material.id + ":" + Math.floor(x / 60) + ":" + Math.floor(z / 60);
  if (!batches.has(key)) batches.set(key, { geo, material, instances: [] });
  tmp.position.set(x, y + ground(x, z), z);
  tmp.rotation.set(0, rot, 0);
  tmp.scale.set(w, h, d);
  tmp.updateMatrix();
  batches.get(key).instances.push([tmp.matrix.clone(), new T.Color(color)]);
}
function bake() {
  for (const { geo, material, instances } of batches.values()) {
    let obj = new T.InstancedMesh(geo, material, instances.length);
    instances.forEach(([m, color], i) => {
      obj.setMatrixAt(i, m);
      obj.setColorAt(i, color);
    });
    obj.computeBoundingSphere();
    clusters.push(obj);
    scene.add(obj);
  }
  batches.clear();
}
const block = (...a) => fixed(cube, ...a);
function blocked(x, z) {
  return obstacles.some(
    ([a, b, w, d]) => Math.abs(a - x) < w && Math.abs(b - z) < d,
  );
}
const segments = [];
for (const road of roads)
  for (let i = 1; i < road.length; i++) {
    const [x, z] = road[i - 1],
      [a, b] = road[i];
    segments.push([x, z, a - x, b - z, Math.hypot(a - x, b - z)]);
  }
// Coins float over the middle of the road.
function crystals() {
  const gem = new T.OctahedronGeometry(0.4),
    ring = new T.TorusGeometry(0.56, 0.035, 8, 28),
    gold = new T.MeshStandardMaterial({
      color: 0xffb21e,
      emissive: 0xc46a00,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.7,
    });
  for (const [x, z, dx, dz, L] of segments)
    for (let j = 12; j < L; j += 30) {
      const X = x + (dx * j) / L,
        Z = z + (dz * j) / L;
      if (!inside(X, Z) || blocked(X, Z)) continue;
      const coin = model(scene, gem, gold, X, 1, Z);
      model(coin, ring, gold, 0, 0, 0);
      tokens.push(coin);
    }
}
function nearRoad(x, z, r) {
  return segments.some(([a, b, u, v, L]) => {
    let t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (L * L)));
    return (x - a - u * t) ** 2 + (z - b - v * t) ** 2 < r * r;
  });
}
const navy = 0x203049,
  skin = 0xd09a78,
  scarlet = 0xb3202b;
function rod(parent, col, a, b, r) {
  const v = new T.Vector3(...a),
    w = new T.Vector3(...b);
  const m = model(parent, trunk, col, 0, 0, 0, r, v.distanceTo(w), r);
  m.position.lerpVectors(v, w, 0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(v).normalize());
  return m;
}
function horseModel(g, moving) {
  const brown = 0x5a3320;
  model(g, round, brown, 0, 1.14, 0, 0.49, 0.5, 1.01);
  rod(g, brown, [0, 1.1, -0.63], [0, 2, -1], 0.29);
  model(g, round, brown, 0, 1.96, -1.23, 0.26, 0.29, 0.49);
  model(g, round, 0x2e1c15, 0, 1.91, -1.56, 0.23, 0.21, 0.23);
  rod(g, navy, [0, 1.27, -0.41], [0, 2.1, -0.87], 0.16);
  rod(g, navy, [0, 1.31, 0.84], [0, 0.49, 1.3], 0.125);
  model(g, cube, 0x3b2219, 0, 1.5, 0, 0.89, 0.24, 0.71);
  for (let f of [-1, 1]) {
    model(g, cone, brown, 0.14 * f, 2.25, -1, 0.09, 0.32, 0.11);
    model(g, round, navy, 0.23 * f, 2.04, -1.3, 0.05, 0.05, 0.05);
    for (let z of [-0.61, 0.61]) {
      const joint = new T.Group();
      g.add(joint);
      joint.position.set(f * 0.28, 1.08, z);
      model(joint, trunk, brown, 0, -0.47, 0, 0.106, 0.98, 0.12);
      model(joint, cube, navy, 0, -0.96, -0.02, 0.23, 0.2, 0.26);
      if (moving) legs.push([joint, Math.sign(f * z)]);
    }
  }
}
const helmets = [];
function player() {
  scene.add(avatar);
  avatar.add(bike, mount);
  contact(avatar, 0.7, 2.2, 0.55);
  horseModel(mount, true);
  const frame = 0xb5231a;
  for (let z of [-0.76, 0.76]) {
    const wheel = new T.Group();
    wheel.position.set(0, 0.46, z);
    bike.add(wheel);
    wheels.push(wheel);
    model(
      wheel,
      new T.TorusGeometry(0.425, 0.026, 10, 48),
      navy,
      0,
      0,
      0,
    ).rotation.y = pi / 2;
    for (let i = 0; i < 14; i++)
      model(wheel, cube, 0xb9bdc0, 0, 0, 0, 0.004, 0.82, 0.004).rotation.x =
        (i * pi) / 14;
  }
  for (let [a, b] of [
    [
      [0.46, 0.76],
      [0.43, 0],
    ],
    [
      [0.46, 0.76],
      [1, 0.17],
    ],
    [
      [1, 0.17],
      [0.43, 0],
    ],
    [
      [1, 0.17],
      [1, -0.65],
    ],
    [
      [0.43, 0],
      [1, -0.65],
    ],
    [
      [0.46, -0.76],
      [1.25, -0.6],
    ],
  ])
    rod(bike, frame, [0, ...a], [0, ...b], 0.021);
  model(bike, cube, navy, 0, 1.04, 0.17, 0.15, 0.06, 0.28);
  model(bike, cube, navy, 0, 1.24, -0.6, 0.78, 0.03, 0.03);
  model(bike, cube, scarlet, 0, 0.88, 0.32, 0.06, 0.07, 0.03);
  pedalParts.push(...bike.children);
  for (let g of [bike, mount]) {
    const riding = g === mount,
      body = new T.Group();
    g.add(body);
    body.position.set(0, riding ? 1.69 : 1.09, riding ? 0 : 0.14);
    // Jacket, small backpack and helmet in human proportions.
    bone(body, 0x1d566b, [0, 0.03, 0.03], [0, 0.42, -0.17], 0.15);
    bone(body, 0x1d566b, [-0.1, 0.45, -0.18], [0.1, 0.45, -0.18], 0.1);
    const pack = model(
      body,
      rounded(0.27, 0.4, 0.11, 0.07),
      0xb8561c,
      0,
      0.33,
      0.05,
    );
    pack.rotation.x = -0.48;
    model(body, rounded(0.2, 0.15, 0.05, 0.03), 0x8e3f14, 0, 0.27, 0.15)
      .rotation.x = -0.48;
    model(body, rounded(0.2, 0.012, 0.006, 0.005), 0xe8e4d2, 0, 0.42, 0.075)
      .rotation.x = -0.48;
    bone(body, skin, [0, 0.52, -0.2], [0, 0.6, -0.24], 0.055);
    model(body, round, skin, 0, 0.69, -0.27, 0.088, 0.115, 0.1);
    model(body, round, 0x4a3022, 0, 0.7, -0.245, 0.092, 0.1, 0.095);
    helmets.push(model(body, round, 0xffbf17, 0, 0.765, -0.27, 0.115, 0.085, 0.15));
    for (let f of [-1, 1]) {
      for (const x of [0.022, 0.066])
        model(body, round, navy, x * f, 0.835 - x * 0.35, -0.265, 0.009, 0.02, 0.1);
      bone(
        body,
        0x1d566b,
        [f * 0.18, 0.45, -0.18],
        [f * 0.27, 0.27, -0.42],
        0.052,
      );
      bone(body, 0x1d566b, [f * 0.27, 0.27, -0.42], [f * 0.35, 0.17, -0.68], 0.042);
      model(body, round, 0x2a2d31, f * 0.36, 0.165, -0.73, 0.04, 0.035, 0.055);
      if (riding) {
        rod(body, navy, [f * 0.17, 0, 0], [f * 0.52, -0.65, -0.14], 0.13);
        model(body, cube, navy, 0.52 * f, -0.72, -0.21, 0.2, 0.17, 0.36);
      } else {
        const thigh = model(g, trunk, navy, 0, 0, 0),
          shin = model(g, trunk, 0x304568, 0, 0, 0);
        const foot = model(
          g,
          cube,
          0xd8d3c4,
          f * 0.12,
          0,
          0,
          0.09,
          0.075,
          0.26,
        );
        pedals.push([f, thigh, shin, foot]);
      }
    }
  }
}
let cameraHeight = null;
function animatePlayer(dt) {
  camYaw +=
    Math.atan2(sin(yaw - camYaw), cos(yaw - camYaw)) * (1 - Math.exp(-dt * 6));
  const floor = ground(s.x, s.y);
  avatar.position.set(s.x, floor + 0.08, s.y);
  avatar.rotation.y = -camYaw;
  avatar.visible = !s.car;
  bike.visible = !s.ride && !s.foot;
  mount.visible = s.ride && !s.foot;
  animateHero(dt);
  for (let wheel of wheels) wheel.rotation.x = -spin * 1.52;
  for (let [joint, f] of legs) joint.rotation.x = f * sin(spin) * 0.48;
  for (let [f, thigh, shin, foot] of pedals) {
    const y = ridingScooter() ? 0.43 : 0.48 + cos(spin) * f * 0.19,
      z = ridingScooter() ? -0.25 : sin(spin) * f * 0.19;
    const legX = (ridingScooter() ? 0.185 : 0.12) * f;
    foot.position.set(legX, y, z);
    let dy = y - 1.11,
      dz = z - 0.14,
      L = Math.hypot(dy, dz),
      h = Math.sqrt(Math.max(0, 0.45 ** 2 - (L * L) / 4));
    let ky = 1.11 + dy / 2 - (dz * h) / L,
      kz = 0.14 + dz / 2 + (dy * h) / L;
    for (let [obj, a, b] of [
      [thigh, 1.11, 0.14],
      [shin, y, z],
    ]) {
      obj.position.set(legX, (ky + a) / 2, (kz + b) / 2);
      obj.scale.set(0.068, Math.hypot(ky - a, kz - b), 0.105);
      obj.rotation.x = Math.atan2(kz - b, ky - a);
    }
  }
  let distance = (wide ? 12 : s.foot ? 4.1 : 5.7) + (s.car ? 0.9 + Math.abs(velocity) * 0.035 : 0);
  for (let d = 0.8; d < distance; d += 0.3)
    if (blocked(s.x - sin(camYaw) * d, s.y + cos(camYaw) * d)) {
      distance = d;
      break;
    }
  const cx = s.x - sin(camYaw) * distance,
    cz = s.y + cos(camYaw) * distance,
    rise = (wide ? 8 : s.car ? 2.05 : 2.5) + (s.ride ? 0.75 : 0);
  // Stay above the ground behind the player when riding downhill.
  const height = Math.max(floor + rise, ground(cx, cz) + 0.9);
  camera.position.set(
    cx,
    cameraHeight === null || Math.abs(height - cameraHeight) > 12
      ? height
      : cameraHeight + (height - cameraHeight) * Math.min(1, dt * 9),
    cz,
  );
  cameraHeight = camera.position.y;
  const ax = s.x + sin(camYaw) * 5,
    az = s.y - cos(camYaw) * 5;
  camera.lookAt(
    ax,
    (floor + ground(ax, az)) / 2 + (wide ? 1.2 : s.car ? 0.85 : 1.3),
    az,
  );
  const lens = 57 + (s.car ? Math.min(14, Math.abs(velocity) * 0.32) : 0);
  if (Math.abs(lens - camera.fov) > 0.1) {
    camera.fov += (lens - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }
}
function bell() {
  try {
    audioCtx ??= new AudioContext();
    const a = audioCtx;
    for (let t of [a.currentTime, a.currentTime + 0.12]) {
      const o = a.createOscillator(),
        g = a.createGain();
      o.frequency.value = 1260;
      g.gain.setValueAtTime(0.065, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
      o.connect(g).connect(a.destination);
      o.start(t);
      o.stop(t + 0.5);
    }
  } catch {}
}
function collect() {
  if (race) return;
  s.gems ??= [];
  tokens.forEach((m, i) => {
    if (
      Math.hypot(m.position.x - s.x, m.position.z - s.y) < 2.1 &&
      !s.gems.includes(i)
    ) {
      s.gems.push(i);
      s.money++;
      bell();
      if (s.gems.length % 5 === 0) say("Viis kristalli! Kiirendus 10 s");
      if (s.gems.length % 5 === 0) boost = clock + 10;
    }
  });
}
let boost = 0;
function navigate() {
  if (race) return;
  const mark = renderer && wayGoal();
  if (mark) {
    go(...mark);
    if (route.length && mapOpen) toggleMap();
    return;
  }
  let goal = target();
  if (mission() && goal === nearest()) { brief(); return; }
  if (goal < 0)
    goal =
      s.stage === 3
        ? dist(...places[4]) < 50
          ? 0
          : 4
        : places.findIndex((p, i) => !s.seen.includes(i));
  if (goal < 0) {
    say("Kõik templid on käes!");
    return;
  }
  go(...places[goal]);
  if (route.length) {
    if (renderer && mapOpen) toggleMap();
    say("Sihtkoht  •  " + places[goal][2]);
  }
}
function toggleMap() {
  if (!renderer || race) return;
  mapOpen = !mapOpen;
  velocity = 0;
  keys = {};
  phone = keysOpen = false;
  renderer.domElement.style.display = mapOpen ? "none" : "block";
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}
function hudClick(x, y) {
  if (race) return;
  const px = (x * hudWidth) / 1440,
    py = (y * hudHeight) / 940;
  if (phone && phoneClick(px, py)) return;
  if (px > hudWidth - 480 && py < 145) phone = !phone;
  else if (px < mini.x + mini.w && py > hudHeight - mini.h - 30) toggleMap();
  else if (px < 520 && py < 125) navigate();
  else if (Math.abs(px - hudWidth / 2) < 220 && py > hudHeight - 215) act();
  else wide = !wide;
}
let hudWidth = 1440,
  hudHeight = 900;
function resize() {
  let aspect = innerWidth / innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const scale = lite
    ? Math.min(0.85, 900 / innerWidth)
    : Math.min(1.5, devicePixelRatio, 1680 / innerWidth);
  renderer.setSize(innerWidth * scale, innerHeight * scale, false);
  resizePost(renderer.domElement.width, renderer.domElement.height);
  hudWidth = Math.max(1280, 850 * aspect);
  hudHeight = hudWidth / aspect;
}
function quality(low) {
  lite = low;
  renderer.shadowMap.enabled = !lite;
  scene.fog.density = lite ? 0.0062 : 0.0042;
  for (const m of [grassMesh, flowerMesh])
    m.geometry.instanceCount = m.userData.count * (lite ? 0.25 : 1);
  resize();
}
function renderWorld(dt) {
  if (dt > 0.055 && slowFrames >= 0 && ++slowFrames === 12) {
    quality(true);
    slowFrames = -1;
  }
  raceUpdate();
  // Move the shadow area in whole steps so shadow edges do not shimmer.
  const sun = scene.userData.sun,
    grid = 4,
    sx = Math.round((s.x + sin(camYaw) * 14) / grid) * grid,
    sz = Math.round((s.y - cos(camYaw) * 14) / grid) * grid,
    sy = Math.round(ground(sx, sz));
  sun.target.position.set(sx, sy, sz);
  sun.position.copy(SUN).multiplyScalar(95).add(sun.target.position);
  animatePlayer(dt);
  animateScooters(dt);
  updateCars(dt);
  updatePeople(dt);
  trafficTick(dt);
  roadside.tick(dt);
  updateMissions(dt);
  updateGps();
  updateLook();
  tokens.forEach((m, i) => {
    m.visible =
      dist(m.position.x, m.position.z) < 110 && !race && !s.gems?.includes(i);
    m.rotation.y = clock * 2;
    m.position.y =
      ground(m.position.x, m.position.z) + 1.15 + 0.12 * sin(clock * 3 + i);
  });
  for (let obj of clusters) {
    const b = obj.boundingSphere;
    obj.visible =
      Math.hypot(s.x - b.center.x, s.y - b.center.z) <
      (lite ? 120 : 260) + b.radius;
  }
  atmosphereTick(dt);
  present();
  hud();
}
const onRoad = new Uint8Array(40000);
let race = null;
const circuit = [
  [754, 258],
  [863, 279],
  [919, 340],
  [947, 424],
  [985, 490],
];
const gates = [];
function buildRace() {
  for (let [i, [x, z]] of circuit.entries()) {
    const gate = new T.Group();
    scene.add(gate);
    gates.push(gate);
    gate.position.set(x, ground(x, z), z);
    const [a, b] = circuit[Math.max(0, i - 1)];
    gate.rotation.y = Math.atan2(x - a, z - b);
    for (let side of [-1, 1]) {
      model(gate, cube, 0x145377, side * 4, 0.8, 0, 0.4, 1.6, 0.4);
      model(gate, cube, 0xffbd18, side * 4, 3.2, 0, 0.35, 3.4, 0.35);
    }
    model(gate, cube, 0xffbd18, 0, 5, 0, 8.5, 0.75, 0.32);
    for (let j = -5; j <= 5; j++)
      model(
        gate,
        cube,
        0x164151,
        j * 0.76,
        5 + (j % 2 ? 0.18 : -0.18),
        0,
        0.38,
        0.38,
        0.35,
      );
    gate.visible = false;
  }
}
function raceKey() {
  if (!renderer || mapOpen) return;
  if (race) {
    race = null;
    say("Ajavõtt peatatud");
    return;
  }
  if (nearest() !== 0) {
    go(...places[0]);
    say("Stardiks vajuta Selveri juures T");
    return;
  }
  leaveCar();
  failDrive("");
  clearPolice();
  s.foot = false;
  route = [];
  yaw = camYaw = Math.atan2(109, -21);
  velocity = 0;
  s.x = 754;
  s.y = 258;
  s.ride = false;
  boost = 0;
  race = { next: 1, start: performance.now() };
  say("Heltermaa sprint! Läbi neli väravat.");
}
function raceUpdate() {
  if (race) {
    let n = race.next;
    if (dist(...circuit[n]) < 5) {
      bell();
      race.next++;
      if (race.next === circuit.length) {
        let time = (performance.now() - race.start) / 1000;
        s.best = Math.min(s.best || Infinity, time);
        save();
        say(
          "Finiš! " +
            time.toFixed(2) +
            " s   •   Rekord " +
            s.best.toFixed(2) +
            " s",
        );
        race = null;
      }
    }
  }
  gates.forEach((g, i) => (g.visible = race?.next === i));
}
function lighting() {
  const sun = scene.userData.sun;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -42,
    right: 42,
    bottom: -42,
    top: 42,
    near: 1,
    far: 190,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.0004;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  for (const m of clusters) m.castShadow = m.receiveShadow = true;
  avatar.traverse((m) => {
    if (m.isMesh) m.castShadow = m.receiveShadow = true;
  });
}

function setupWorld() {
  makeHeights();
  paintMap();
  const surface = document.createElement("canvas");
  const gl = surface.getContext("webgl2", { antialias: true });
  if (!gl) {
    canvas.style.width = "min(100vw,153.19dvh)";
    canvas.style.height = "auto";
    return;
  }
  renderer = new T.WebGLRenderer({
    canvas: surface,
    context: gl,
    antialias: true,
  });
  canvas.before(surface);
  const gpuInfo = gl.getExtension("WEBGL_debug_renderer_info");
  lite = !!gpuInfo && /swiftshader|llvmpipe|software/i.test(gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  makeSky();
  makeSurfaces();
  town();
  makeCars();
  makeTerrain();
  makeRoads();
  makeTrees();
  bake();
  makeMeadow();
  makeWater();
  makeGulls();
  makeBeggars();
  crystals();
  player();
  buildRace();
  makeHero();
  makeCops();
  makeMissions();
  makePost();
  lighting();
  for (let k = 0; k < safe.length; k++) {
    if (!safe[k]) continue;
    const x = (k % 220) * 5,
      z = Math.floor(k / 220) * 5;
    if (blocked(x, z)) safe[k] = 0;
    else onRoad[k] = nearRoad(x, z, 3.8) ? 1 : 0;
  }
  if (blocked(s.x, s.y)) {
    s.x = 754;
    s.y = 270;
  }
  quality(lite);
  window.addEventListener("resize", resize);
  toggleMap();
}
