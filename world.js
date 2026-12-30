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
  camera = new T.PerspectiveCamera(57, 1, 0.08, 360);
const bike = new T.Group(),
  mount = new T.Group(),
  avatar = new T.Group();
const clusters = [],
  obstacles = [],
  tokens = [],
  pedals = [],
  legs = [],
  wheels = [],
  clouds = [];
const cube = new T.BoxGeometry(),
  round = new T.SphereGeometry(1, 10, 7);
const trunk = new T.CylinderGeometry(1, 1, 1, 9),
  cone = new T.ConeGeometry(1, 1, 8);
const mats = new Map(),
  tmp = new T.Object3D(),
  batches = new Map();
function mat(color) {
  if (!mats.has(color)) mats.set(color, new T.MeshLambertMaterial({ color }));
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
function fixed(geo, color, x, y, z, w, h, d, rot = 0) {
  const key = geo.id + ":" + Math.floor(x / 60) + ":" + Math.floor(z / 60);
  if (!batches.has(key)) batches.set(key, { geo, instances: [] });
  tmp.position.set(x, y, z);
  tmp.rotation.set(0, rot, 0);
  tmp.scale.set(w, h, d);
  tmp.updateMatrix();
  batches.get(key).instances.push([tmp.matrix.clone(), new T.Color(color)]);
}
function bake() {
  for (const { geo, instances } of batches.values()) {
    let obj = new T.InstancedMesh(geo, mat(0xffffff), instances.length);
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
function shadow(x, z, r, d = r) {
  fixed(trunk, 0x67934c, x, 0.018, z, r, 0.026, d);
}
function blocked(x, z) {
  return obstacles.some(
    ([a, b, w, d]) => Math.abs(a - x) < w && Math.abs(b - z) < d,
  );
}
function island() {
  scene.background = new T.Color(0xffefd2);
  scene.fog = new T.FogExp2(0xfff1d8, 0.0095);
  const sky = model(
    scene,
    new T.SphereGeometry(295, 36, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 dir;void main(){
 vec3 n=normalize(dir);float h=smoothstep(-.04,.52,n.y);
 vec3 col=mix(vec3(1.,.945,.83),vec3(.23,.71,.96),sqrt(h));
 float sun=max(dot(n,normalize(vec3(.48,.32,-1.))),0.);
 gl_FragColor=vec4(col+vec3(1.,.8,.39)*(pow(sun,60.)*.43+smoothstep(.998,.9985,sun)),1.);}`,
    }),
    0,
    0,
    0,
  );
  scene.userData.sky = sky;
  scene.add(new T.HemisphereLight(0xfff8ed, 0xb3c5bf, 1.95));
  const sun = new T.DirectionalLight(0xffedc4, 2.1);
  sun.position.set(-45, 80, 40);
  scene.add(sun);
  scene.userData.sun = sun;
  const shape = new T.Shape(coast.map(([x, z]) => new T.Vector2(x, -z)));
  const ground = model(
    scene,
    new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }),
    0x93c960,
    0,
    -1,
    0,
  );
  ground.rotation.x = -pi / 2;
  const turf = document.createElement("canvas");
  turf.width = turf.height = 512;
  const grass = turf.getContext("2d");
  grass.fillStyle = "white";
  grass.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1300; i++) {
    grass.fillStyle = i % 2 ? "#4a90452e" : "#ffb23533";
    grass.fillRect(512 * rnd(), 512 * rnd(), rnd() * 6 + 2, 2);
  }
  const tex = new T.CanvasTexture(turf);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(0.05, 0.05);
  ground.material.map = tex;
  model(scene, cube, 0x169eb9, 550, -1, 450, 2000, 1, 1800);
  for (let i = 0; i < 2400; i++) {
    let x = rnd() * 1150,
      z = rnd() * 900;
    if (!inside(x, z))
      block(0x84e8dc, x, -0.49, z, rnd() * 7 + 0.6, 0.025, 0.18);
  }
  for (let i = 1; i < coast.length; i++) {
    const [a, b] = coast[i - 1],
      [x, z] = coast[i];
    block(
      0xf5d58b,
      (a + x) / 2,
      -0.25,
      (b + z) / 2,
      Math.hypot(x - a, z - b) + 1,
      0.54,
      3,
      Math.atan2(b - z, x - a),
    );
  }
  for (let i = 0; i < 105; i++) {
    const cloud = new T.Group();
    scene.add(cloud);
    cloud.position.set(rnd() * 1100, 24 + rnd() * 23, rnd() * 850);
    for (let j = 0; j < 5; j++)
      model(cloud, round, 0xfffcf6, j * 4, rnd() * 3, 0, 6, 2 + rnd() * 3, 5);
    clouds.push(cloud);
  }
}
const segments = [];
for (const road of roads)
  for (let i = 1; i < road.length; i++) {
    const [x, z] = road[i - 1],
      [a, b] = road[i];
    segments.push([x, z, a - x, b - z, Math.hypot(a - x, b - z)]);
  }
function highways() {
  for (let road of roads)
    for (let i = 1; i < road.length; i++) {
      const [x, z] = road[i - 1],
        [a, b] = road[i],
        dx = a - x,
        dz = b - z,
        L = Math.hypot(dx, dz),
        angle = Math.atan2(dx, dz);
      for (let [w, y, col] of [
        [7.6, 0.035, 0xdbc493],
        [6, 0.055, 0x647180],
      ]) {
        block(col, x + dx / 2, y, z + dz / 2, w, 0.035, L, angle);
        fixed(trunk, col, x, y, z, w / 2, 0.035, w / 2);
      }
      for (let j = 2; j < L; j += 5) {
        const X = x + (dx * j) / L,
          Z = z + (dz * j) / L;
        block(0xfff5cc, X, 0.08, Z, 0.14, 0.02, 2, angle);
        if (j % 20 === 2) {
          for (let side of [-3.6, 3.6]) {
            block(
              0xfff9dc,
              X + (side * dz) / L,
              0.47,
              Z - (side * dx) / L,
              0.13,
              0.9,
              0.13,
            );
            block(
              0x354153,
              X + (side * dz) / L,
              0.72,
              Z - (side * dx) / L,
              0.15,
              0.18,
              0.15,
            );
          }
        }
        if (j % 30 === 12 && inside(X, Z) && !blocked(X, Z)) {
          const coin = model(
            scene,
            new T.OctahedronGeometry(0.56),
            new T.MeshBasicMaterial({ color: 0xffbc18 }),
            X,
            1,
            Z,
          );
          model(
            coin,
            new T.TorusGeometry(0.68, 0.055, 6, 20),
            0xffe959,
            0,
            0,
            0,
          );
          tokens.push(coin);
        }
      }
    }
}
function nearRoad(x, z, r) {
  return segments.some(([a, b, u, v, L]) => {
    let t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (L * L)));
    return (x - a - u * t) ** 2 + (z - b - v * t) ** 2 < r * r;
  });
}
function woods() {
  for (let i = 0; i < 53000; i++) {
    const x = rnd() * 1080,
      z = rnd() * 840;
    if (
      !inside(x, z) ||
      nearRoad(x, z, 5) ||
      places.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 310)
    )
      continue;
    if (i < 22000) {
      let h = 2.7 + rnd() * 5;
      shadow(x + 0.5, z - 0.2, h * 0.33, h * 0.24);
      fixed(trunk, 0x774735, x, h * 0.23, z, 0.22, h * 0.46, 0.22);
      if (i % 4) {
        fixed(cone, 0x187052, x, h * 0.53, z, h * 0.29, h * 0.68, h * 0.29);
        fixed(
          cone,
          i % 3 ? 0x31854f : 0x469849,
          x,
          h * 0.78,
          z,
          h * 0.22,
          h * 0.59,
          h * 0.22,
        );
      } else
        fixed(round, 0x71a439, x, h * 0.62, z, h * 0.32, h * 0.39, h * 0.32);
    } else {
      fixed(cone, i % 7 ? 0x659e3c : 0xffcf39, x, 0.21, z, 0.17, 0.48, 0.17);
    }
  }
}
function sign(x, y, z, label, w, color) {
  const tex = document.createElement("canvas");
  tex.width = 768;
  tex.height = 128;
  const g = tex.getContext("2d");
  g.fillStyle = color;
  g.fillRect(0, 0, 768, 128);
  g.font = "900 89px Arial";
  g.fillStyle = "white";
  g.textAlign = "center";
  g.fillText(label, 384, 96, 725);
  const map = new T.CanvasTexture(tex);
  map.colorSpace = T.SRGBColorSpace;
  model(
    scene,
    new T.PlaneGeometry(w, 1.35),
    new T.MeshBasicMaterial({ map }),
    x,
    y,
    z,
  );
}
const navy = 0x203049,
  skin = 0xffb076,
  scarlet = 0xe52f37;
function local(x, z, col) {
  shadow(x, z, 0.56);
  for (let a of [-0.16, 0.16]) {
    block(navy, x + a, 0.43, z, 0.24, 0.8, 0.29);
    block(0x49332c, x + a, 0.13, z + 0.06, 0.25, 0.19, 0.4);
    block(skin, x + a * 2.4, 1, z, 0.17, 0.56, 0.21);
  }
  block(col, x, 1.14, z, 0.67, 0.76, 0.39);
  block(0xffffff, x + 0.14, 1.31, z + 0.2, 0.19, 0.1, 0.02);
  fixed(round, skin, x, 1.8, z, 0.32, 0.38, 0.31);
  for (let a of [-0.12, 0.12])
    fixed(round, navy, x + a, 1.83, z + 0.286, 0.036, 0.047, 0.03);
  fixed(trunk, col, x, 2.09, z, 0.34, 0.19, 0.34);
  block(col, x, 2, z + 0.27, 0.53, 0.06, 0.36);
}
function town() {
  places.forEach(([x, z, label], i) => {
    const b = z - 10;
    if (i === 7) x += 11;
    if ([4, 5, 8].includes(i)) {
      obstacles.push([x, b, 3, 3]);
      const tower = new T.CylinderGeometry(1.35, 2.8, 14, 12);
      fixed(tower, 0xfffaeb, x, 7, b, 1, 1, 1);
      for (let j of [6, 11])
        fixed(trunk, scarlet, x, j, b, 3 - j * 0.1, 1.5, 3 - j * 0.1);
      fixed(trunk, navy, x, 14, b, 2.3, 0.5, 2.3);
      fixed(trunk, 0xffcd48, x, 15, b, 1.5, 1.6, 1.5);
      fixed(cone, scarlet, x, 16.75, b, 2.25, 2, 2.25);
    } else {
      obstacles.push([x, b, 8.7, 4.7]);
      block(i === 3 ? 0x9f4333 : 0xffecd0, x, 2.65, b, 16, 5.3, 8);
      block(navy, x, 0.4, b, 16.1, 0.8, 8.1);
      block(i === 0 ? scarlet : 0x305369, x, 5, b, 16.6, 1.6, 8.6);
      block(0x245370, x, 2, b + 4.05, 15.8, 3.9, 0.15);
      for (let j = -7; j <= 7; j += 2) {
        block(0x71bed1, x + j, 2.15, b + 4.18, 1.84, 3.65, 0.12);
        block(0xacf1ed, x + j, 3.5, b + 4.25, 1.8, 0.32, 0.06);
      }
      block(navy, x, 1.72, b + 4.31, 2.6, 3.44, 0.2);
      for (let j of [-0.58, 0.58])
        block(0x42778a, x + j, 1.65, b + 4.43, 1, 3, 0.1);
      sign(
        x,
        5,
        b + 4.32,
        i === 0 ? "S E L V E R" : label.toUpperCase(),
        i === 1 ? 13 : 8,
        i === 0 ? "#d72433" : "#204457",
      );
    }
    local(x + 2, z - 3, i === 0 ? scarlet : 0x236f88);
    if (i === 2) local(x + 3.4, z - 3, 0x954887);
    if (i === 3)
      for (let j of [-6, -3]) {
        const h = new T.Group();
        scene.add(h);
        h.position.set(x + j, 0.1, z);
        h.rotation.y = 1.1;
        horseModel(h, false);
      }
    for (let j of [-1, 1])
      for (let n = 0; n < 3; n++) {
        let a = x + j * (13 + n * 8),
          d = b + 2 + rnd() * 4;
        if (
          !inside(a, d) ||
          nearRoad(a, d, 7) ||
          places.some(([u, v]) => Math.hypot(a - u, d - v) < 11)
        )
          continue;
        block([0xe5ac4e, 0xfff3d9, 0x699ea1][n], a, 1.7, d, 6, 3.4, 5);
        fixed(cone, 0xa94232, a, 4.55, d, 5, 2.8, 4.5, pi / 4);
        block(0x825c50, a + 1.5, 5, d, 0.65, 2.5, 0.65);
        for (let dx of [-1.6, 1.6])
          block(0x437087, a + dx, 1.85, d + 2.55, 1.2, 1.4, 0.15);
        obstacles.push([a, d, 3.6, 3.1]);
      }
  });
}
function rod(parent, col, a, b, r) {
  const v = new T.Vector3(...a),
    w = new T.Vector3(...b);
  const m = model(parent, trunk, col, 0, 0, 0, r, v.distanceTo(w), r);
  m.position.lerpVectors(v, w, 0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(v).normalize());
  return m;
}
function horseModel(g, moving) {
  const brown = 0x9f4e2c;
  model(g, round, brown, 0, 1.14, 0, 0.49, 0.5, 1.01);
  rod(g, brown, [0, 1.1, -0.63], [0, 2, -1], 0.29);
  model(g, round, brown, 0, 1.96, -1.23, 0.26, 0.29, 0.49);
  model(g, round, 0x552f28, 0, 1.91, -1.56, 0.23, 0.21, 0.23);
  rod(g, navy, [0, 1.27, -0.41], [0, 2.1, -0.87], 0.16);
  rod(g, navy, [0, 1.31, 0.84], [0, 0.49, 1.3], 0.125);
  model(g, cube, 0x733125, 0, 1.5, 0, 0.89, 0.24, 0.71);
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
  horseModel(mount, true);
  const frame = 0xff412a;
  for (let z of [-0.76, 0.76]) {
    const wheel = new T.Group();
    wheel.position.set(0, 0.46, z);
    bike.add(wheel);
    wheels.push(wheel);
    model(
      wheel,
      new T.TorusGeometry(0.405, 0.055, 8, 32),
      navy,
      0,
      0,
      0,
    ).rotation.y = pi / 2;
    for (let i = 0; i < 8; i++)
      model(wheel, cube, 0xf4f5ea, 0, 0, 0, 0.016, 0.8, 0.016).rotation.x =
        (i * pi) / 8;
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
    rod(bike, frame, [0, ...a], [0, ...b], 0.045);
  model(bike, cube, navy, 0, 1.05, 0.17, 0.34, 0.1, 0.4);
  model(bike, cube, navy, 0, 1.24, -0.6, 0.95, 0.07, 0.07);
  model(bike, cube, scarlet, 0, 0.97, 0.74, 0.18, 0.1, 0.09);
  for (let g of [bike, mount]) {
    const riding = g === mount,
      body = new T.Group();
    g.add(body);
    body.position.set(0, riding ? 1.69 : 1.09, riding ? 0 : 0.14);
    model(body, round, 0x147698, 0, 0.32, -0.09, 0.34, 0.46, 0.27).rotation.x =
      -0.3;
    model(body, cube, 0xff842e, 0, 0.37, 0.17, 0.49, 0.56, 0.26).rotation.x =
      -0.28;
    model(body, cube, 0xffd456, 0, 0.32, 0.335, 0.4, 0.18, 0.06).rotation.x =
      -0.28;
    model(body, round, skin, 0, 0.91, -0.25, 0.25, 0.3, 0.25);
    model(body, round, navy, 0, 0.93, -0.16, 0.245, 0.24, 0.21);
    helmets.push(model(body, round, 0xffbf17, 0, 1.09, -0.26, 0.305, 0.212, 0.33));
    for (let f of [-1, 1]) {
      model(body, round, navy, 0.105 * f, 1.25, -0.26, 0.044, 0.061, 0.16);
      rod(
        body,
        0x176084,
        [f * 0.23, 0.56, -0.15],
        [f * 0.37, 0.3, -0.45],
        0.106,
      );
      rod(body, skin, [f * 0.37, 0.3, -0.45], [f * 0.41, 0.16, -0.74], 0.077);
      if (riding) {
        rod(body, navy, [f * 0.17, 0, 0], [f * 0.52, -0.65, -0.14], 0.13);
        model(body, cube, navy, 0.52 * f, -0.72, -0.21, 0.2, 0.17, 0.36);
      } else {
        const thigh = model(g, trunk, navy, 0, 0, 0),
          shin = model(g, trunk, 0x304568, 0, 0, 0);
        const foot = model(
          g,
          cube,
          0xfff5d9,
          f * 0.19,
          0,
          0,
          0.19,
          0.135,
          0.32,
        );
        pedals.push([f, thigh, shin, foot]);
      }
    }
  }
  const shade = model(
    avatar,
    trunk,
    new T.MeshBasicMaterial({
      color: 0x172b32,
      transparent: true,
      opacity: 0.27,
    }),
    0,
    0.114,
    0,
    0.61,
    0.006,
    1.32,
  );
}
function animatePlayer(dt) {
  camYaw +=
    Math.atan2(sin(yaw - camYaw), cos(yaw - camYaw)) * (1 - Math.exp(-dt * 6));
  avatar.position.set(s.x, 0.08, s.y);
  avatar.rotation.y = -camYaw;
  bike.visible = !s.ride;
  mount.visible = s.ride;
  for (let wheel of wheels) wheel.rotation.x = -spin * 1.52;
  for (let [joint, f] of legs) joint.rotation.x = f * sin(spin) * 0.48;
  for (let [f, thigh, shin, foot] of pedals) {
    const y = 0.48 + cos(spin) * f * 0.19,
      z = sin(spin) * f * 0.19;
    foot.position.set(0.19 * f, y, z);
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
      obj.position.set(0.19 * f, (ky + a) / 2, (kz + b) / 2);
      obj.scale.set(0.105, Math.hypot(ky - a, kz - b), 0.105);
      obj.rotation.x = Math.atan2(kz - b, ky - a);
    }
  }
  let distance = wide ? 12 : 5.7;
  for (let d = 0.8; d < distance; d += 0.3)
    if (blocked(s.x - sin(camYaw) * d, s.y + cos(camYaw) * d)) {
      distance = d;
      break;
    }
  camera.position.set(
    s.x - sin(camYaw) * distance,
    (wide ? 8 : 2.86) + (s.ride ? 0.75 : 0),
    s.y + cos(camYaw) * distance,
  );
  camera.lookAt(
    s.x + sin(camYaw) * 5,
    wide ? 1.2 : 1.04,
    s.y - cos(camYaw) * 5,
  );
  scene.userData.sky.position.copy(camera.position);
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
      bell();
      if (s.gems.length % 5 === 0) say("Viis kristalli! Kiirendus 10 s");
      if (s.gems.length % 5 === 0) boost = clock + 10;
    }
  });
}
let boost = 0;
function navigate() {
  if (race) return;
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
  canvas.style.width = mapOpen ? "min(100vw,153.19dvh)" : "100vw";
  canvas.style.height = mapOpen ? "auto" : "100dvh";
  renderer.domElement.style.display = mapOpen ? "none" : "block";
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}
function hudClick(x, y) {
  if (race) return;
  const px = x * hudWidth / 1440, py = y * hudHeight / 940;
  if (px >= 28 && px <= 292 && py >= 307 && py <= 359) activities();
  else if (x < 480 && y < 85) journal();
  else if (x > 1170 && y < 350) toggleMap();
  else if (y > 245 && y < 365 && x < 330 && nearest() === 0) raceKey();
  else if (y > 700 && x > 480 && x < 960) act();
  else if (y < 240 && x < 520) navigate();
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
  hudWidth = Math.max(1280, 850 * aspect);
  hudHeight = hudWidth / aspect;
}
function hud() {
  const W = hudWidth,
    H = hudHeight;
  ctx.setTransform(2880 / W, 0, 0, 1880 / H, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const dark = "rgba(12,35,46,.88)",
    cream = "#fff9e9",
    mint = "#84ebca";
  box(28, 26, 395, 137, dark, 22);
  txt("H I I U M A A   /   J  ·  Reisipäevik", 50, 60, 17, mint);
  txt(
    mission() ? (progress().task+1)+"/60  "+places[target()][2] : [
      "Räägi Joonas Telleriga",
      "Too koolist dünamo",
      "Otsi üles Pompsud",
      "Vänta aku täis",
      "Vii aku Selverisse",
      "Jäätis päästetud!",
    ][s.stage],
    50,
    97,
    26,
    cream,
  );
  txt(
    route.length ? "X   Peata sõit" : mission() && nearest()===target() ? "E   "+mission()[2] : "R   Sõida sihtkohta",
    50,
    137,
    19,
    gold,
  );
  box(28, 176, 264, 54, dark, 15);
  txt("⚡ " + Math.floor(s.power) + "%", 45, 211, 20, gold);
  box(126, 197, 144, 12, "#48606a", 6);
  if (s.power) box(126, 197, (144 * s.power) / 100, 12, mint, 6);
  if (race) {
    const [a, b] = circuit[race.next];
    const angle = Math.atan2(a - s.x, s.y - b) - camYaw;
    box(28, 243, 302, 86, dark, 15);
    txt(
      "Värav " +
        race.next +
        " / 4    " +
        ((performance.now() - race.start) / 1000).toFixed(2) +
        " s",
      48,
      274,
      21,
      gold,
    );
    txt("T   Katkesta sprint", 48, 309, 18, cream);
    ctx.save();
    ctx.translate(288, 289);
    ctx.rotate(angle);
    line(
      [
        [0, -21],
        [15, 17],
        [0, 9],
        [-15, 17],
      ],
      gold,
      0,
      true,
    );
    ctx.restore();
  } else if (nearest() === 0) {
    box(28, 243, 264, 47, dark, 14);
    txt("T   Heltermaa sprint", 45, 274, 19, cream);
  }
  if (!race) {
    box(28, 307, 264, 52, gold, 14);
    txt("V    Tegevused  ·  11", 50, 341, 21, ink);
  }
  const X = W - 131,
    Y = 127;
  ctx.save();
  ctx.translate(X, Y);
  dot(0, 0, 102, dark);
  dot(0, 0, 95, cream);
  ctx.beginPath();
  ctx.arc(0, 0, 91, 0, 7);
  ctx.clip();
  ctx.scale(0.85, 0.85);
  ctx.translate(-s.x, -s.y);
  ctx.drawImage(bg, 0, -45, 1100, 940);
  if (route.length)
    line([[s.x, s.y], ...route.slice().reverse()], "#ef6137", 5);
  places.forEach(([a, b], i) => {
    dot(a, b, 10, ink);
    dot(a, b, 7, i === target() ? gold : paper);
  });
  if (race) {
    dot(...circuit[race.next], 12, gold);
  }
  ctx.translate(s.x, s.y);
  ctx.rotate(camYaw);
  const arrow = [
    [0, -16],
    [11, 12],
    [0, 7],
    [-11, 12],
    [0, -16],
  ];
  line(arrow, ink, 6);
  line(arrow, scarletCSS, 0, true);
  ctx.restore();
  box(X - 93, 242, 186, 44, dark, 14);
  txt("M   Saarekaart", X, 271, 19, cream, "center");
  box(W - 273, H - 91, 245, 62, dark, 18);
  txt(
    "◆  " + (s.gems?.length || 0) + " / " + tokens.length,
    W - 252,
    H - 52,
    20,
    gold,
  );
  txt("⚑  " + s.seen.length + " / 10", W - 132, H - 52, 20, mint);
  box(28, H - 91, 420, 62, dark, 18);
  txt("WASD   Sõit     Shift   Sprint     C   Vaade", 48, H - 52, 19, cream);
  const n = nearest();
  if (n >= 0 && !race) {
    box(W / 2 - 203, H - 174, 406, 74, dark, 21);
    txt(
      places[n][3] + "  ·  " + places[n][2],
      W / 2,
      H - 145,
      19,
      cream,
      "center",
    );
    txt(
      mission() && n === target() ? "E   Alusta ülesannet" : n === 3 ? "E   Vaheta ratsut ja ratast" : "E   Räägi",
      W / 2,
      H - 116,
      21,
      gold,
      "center",
    );
  }
  if (clock < until || clock < boost) {
    box(W / 2 - 218, 31, 436, 53, dark, 16);
    txt(
      clock < until ? message : "Kiirendus  " + Math.ceil(boost - clock) + " s",
      W / 2,
      65,
      21,
      gold,
      "center",
    );
  }
}
const scarletCSS = "#fa493d";
function quality(low) {
  lite = low;
  renderer.shadowMap.enabled = !lite;
  scene.fog.density = lite ? 0.016 : 0.0095;
  resize();
}
function renderWorld(dt) {
  if (dt > 0.055 && slowFrames >= 0 && ++slowFrames === 12) {
    quality(true);
    slowFrames = -1;
  }
  raceUpdate();
  const sun = scene.userData.sun;
  sun.position.set(s.x - 53, 71, s.y + 32);
  sun.target.position.set(s.x, 0, s.y);
  animatePlayer(dt);
  for (let cloud of clouds) {
    cloud.position.x += dt * 0.48;
    cloud.visible = dist(cloud.position.x, cloud.position.z) < 135;
  }
  tokens.forEach((m, i) => {
    m.visible =
      dist(m.position.x, m.position.z) < 110 && !race && !s.gems?.includes(i);
    m.rotation.y = clock * 2;
    m.position.y = 1.1 + 0.2 * sin(clock * 3 + i);
  });
  for (let obj of clusters) {
    const b = obj.boundingSphere;
    obj.visible =
      Math.hypot(s.x - b.center.x, s.y - b.center.z) <
      (lite ? 92 : 151) + b.radius;
  }
  renderer.render(scene, camera);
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
    gate.position.set(x, 0, z);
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
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -33,
    right: 33,
    bottom: -33,
    top: 33,
    near: 1,
    far: 180,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0003;
  scene.add(sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  scene.traverse((m) => {
    if (!m.isMesh) return;
    m.receiveShadow = true;
    m.castShadow =
      m.isInstancedMesh ||
      m.parent === bike ||
      m.parent === mount ||
      m.parent?.parent === bike ||
      m.parent?.parent === mount;
  });
}

function setupWorld() {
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
  island();
  town();
  highways();
  woods();
  bake();
  player();
  buildRace();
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
  resize();
  window.addEventListener("resize", resize);
  toggleMap();
}
setupWorld();
