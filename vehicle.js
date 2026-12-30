// Cars use metres, +Y up, -Z forward. Bake the trim into one coloured mesh;
// each wheel is a separate draw so traffic can animate it without rebuilding.
const islandVehicles = {
  bodies: new Map(),

  brake: 0,
  speed: 0,
};

function bakeCarParts(parts) {
  const pos = [],
    colors = [],
    indices = [];
  const v = new T.Vector3();
  for (const piece of parts.children) {
    piece.updateMatrix();
    const geometry = piece.geometry;
    const source = geometry.attributes.position;
    const offset = pos.length / 3;
    const col = piece.material.color;
    for (let i = 0; i < source.count; i++) {
      v.fromBufferAttribute(source, i).applyMatrix4(piece.matrix);
      pos.push(v.x, v.y, v.z);
      colors.push(col.r, col.g, col.b);
    }
    for (const i of geometry.index.array) indices.push(offset + i);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function islandCar(color = 0x008e87) {
  const v = islandVehicles;
  const car = new T.Group();
  const cream = 0xfff0ce,
    black = 0x172534,
    silver = 0xb4ccd0;
  if (!v.wheel) {
    v.paint = new T.MeshLambertMaterial({ vertexColors: true });
    const rim = new T.Group();
    const disc = new T.CylinderGeometry(1, 1, 1, 16);
    for (const [radius, depth, col] of [
      [0.34, 0.19, black],
      [0.225, 0.2, silver],
      [0.16, 0.205, 0x394857],
      [0.065, 0.235, cream],
    ]) {
      model(rim, disc, col, 0, 0, 0, radius, depth, radius).rotation.z = pi / 2;
    }
    for (let i = 0; i < 3; i++)
      model(rim, cube, silver, 0, 0, 0, 0.215, 0.34, 0.036).rotation.x =
        (i * pi) / 3;
    v.wheel = bakeCarParts(rim);
  }
  if (!v.bodies.has(color)) {
    const parts = new T.Group();
    const box = (...args) => model(parts, cube, ...args);
    box(black, 0, 0.355, 0, 1.61, 0.25, 3.8);
    box(color, 0, 0.688, 0, 1.67, 0.59, 3.88);
    box(cream, 0, 0.884, 0, 1.69, 0.048, 3.92);
    box(black, 0, 0.985, 0.28, 1.59, 0.055, 2.77);
    // Raked windscreen, broad rear hatch and quarter windows.
    const windows = cube.clone();
    const points = windows.attributes.position;
    for (let i = 0; i < points.count; i++) {
      if (points.getY(i) > 0) {
        points.setX(i, points.getX(i) * 0.89);
        points.setZ(i, points.getZ(i) < 0 ? -0.325 : 0.424);
      }
    }
    model(parts, windows, 0x285365, 0, 1.283, 0.28, 1.55, 0.56, 2.72);
    box(cream, 0, 1.584, 0.42, 1.465, 0.09, 2.16);
    box(black, 0, 0.425, 0, 1.73, 0.14, 4);
    box(silver, 0, 0.463, 0, 1.74, 0.048, 4.01);
    box(black, 0, 0.687, -1.95, 0.89, 0.282, 0.045);
    for (let i = -1; i <= 1; i++)
      box(silver, 0, 0.69 + i * 0.064, -1.98, 0.8, 0.019, 0.016);
    box(black, 0, 0.725, 1.951, 0.84, 0.105, 0.032);
    for (const f of [-1, 1]) {
      box(black, 0.84 * f, 0.46, 0, 0.024, 0.1, 1.72);
      box(black, 0.85 * f, 0.81, 0.19, 0.02, 0.046, 1.77);
      for (const z of [0.06, 0.959])
        box(silver, 0.852 * f, 0.818, z, 0.033, 0.044, 0.19);
      for (const [z, angle, h] of [
        [-0.837, 0.698, 0.74],
        [0.18, 0, 0.56],
        [1.04, 0, 0.56],
        [1.522, -0.35, 0.61],
      ]) {
        const post = box(black, 0.732 * f, 1.28, z, 0.08, h, 0.091);
        post.rotation.order = "ZXY";
        post.rotation.z = f * 0.154;
        post.rotation.x = angle;
      }
      box(black, 0.832 * f, 1.088, -0.823, 0.184, 0.119, 0.201);
      box(silver, 0.85 * f, 1.095, -0.717, 0.122, 0.079, 0.014);
      box(black, 0.635 * f, 0.69, -1.942, 0.401, 0.252, 0.058);
      box(cream, 0.612 * f, 0.696, -1.975, 0.287, 0.166, 0.031);
      box(0xff9f28, 0.79 * f, 0.696, -1.975, 0.058, 0.165, 0.035);
      box(black, 0.657 * f, 0.744, 1.955, 0.332, 0.275, 0.045);
      box(0xa81822, 0.657 * f, 0.777, 1.98, 0.282, 0.156, 0.016);
      box(cream, 0.664 * f, 0.658, 1.98, 0.236, 0.043, 0.018);
      box(cream, 0, 0.56, 1.965 * f, 0.49, 0.108, 0.028);
      box(0x235583, -0.22, 0.56, 1.98 * f, 0.051, 0.108, 0.012);
      box(black, 0, 1.675, 0.398 + f * 0.714, 1.55, 0.087, 0.089);
      box(silver, 0.573 * f, 1.646, 0.39, 0.057, 0.086, 1.86);
    }
    v.bodies.set(color, bakeCarParts(parts));
  }
  const shell = new T.Group();
  car.add(shell);
  model(shell, v.bodies.get(color), v.paint, 0, 0, 0);
  car.userData = { shell, wheels: [], look: [color, surfPlate] };
  for (const x of [-0.8, 0.8])
    for (const z of [-1.25, 1.25]) {
      const pivot = new T.Group();
      pivot.position.set(x, 0.34, z);
      car.add(pivot);
      const wheel = model(pivot, v.wheel, v.paint, 0, 0, 0);
      car.userData.wheels.push({ wheel, steer: z < 0 ? pivot : null });
    }
  return car;
}

const surfPlate = "001 HII",
  surfAt = [78, 356, pi / 2];
storyDrives.push({
  title: "Läänetuule järel",
  at: 8,
  offer: "Liis • Viid mu surfilaua Kõppu remonti? Võta mu auto!",
  pay: 65,
  steps: [
    {
      text: "Võta Ristnas surfilauaga auto",
      take: surfPlate,
      from: surfAt.slice(0, 2),
      say: "Liis • Ära siis lauda katusele unusta!",
    },
    {
      text: "Peatu Kõpu tuletorni juures",
      to: 4,
      car: true,
      stop: true,
      time: 100,
      say: "Majakavaht • Uus uim on küljes. Näita nüüd Liisile!",
    },
    {
      text: "Vii surfilaud Ristnasse",
      to: 8,
      car: true,
      stop: true,
      time: 90,
      say: "Liis • Vaata neid laineid! Täpselt õigeks ajaks.",
    },
  ],
});

function setupVehicles() {
  const v = islandVehicles;
  v.car = islandCar();
  const shell = v.car.userData.shell;
  scene.add(v.car);
  // A single, broad headlamp beam keeps the light count constant while driving.
  v.light = new T.SpotLight(0xffedb5, 0, 25, 0.45, 0.65, 1.45);
  v.light.position.set(0, 0.82, -1.87);
  v.light.target.position.set(0, 0, -9);
  shell.add(v.light, v.light.target);
  v.front = new T.MeshBasicMaterial({ color: 0xfff1b3 });
  v.tail = new T.MeshBasicMaterial({ color: 0xa81822 });
  for (const side of [-1, 1]) {
    model(
      shell,
      cube,
      v.front,
      0.612 * side,
      0.696,
      -1.996,
      0.279,
      0.162,
      0.012,
    );
    model(shell, cube, v.tail, 0.657 * side, 0.777, 1.991, 0.275, 0.15, 0.014);
  }
  model(shell, cube, v.tail, 0, 1.54, 1.482, 0.455, 0.048, 0.03);
  const plate = document.createElement("canvas");
  plate.width = 384;
  plate.height = 96;
  const g = plate.getContext("2d");
  g.fillStyle = "#fffbe7";
  g.fillRect(0, 0, 384, 96);
  g.fillStyle = "#12479d";
  g.fillRect(0, 0, 49, 96);
  g.fillStyle = "white";
  g.font = "bold 32px Arial";
  g.fillText("EST", 3, 74, 43);
  g.fillStyle = "#10192a";
  g.font = "bold 80px Arial";
  g.fillText("001 HII", 64, 76, 309);
  const texture = new T.CanvasTexture(plate);
  texture.colorSpace = T.SRGBColorSpace;
  const plateMaterial = new T.MeshBasicMaterial({ map: texture });
  for (const f of [-1, 1]) {
    model(
      shell,
      new T.PlaneGeometry(0.535, 0.134),
      plateMaterial,
      0,
      0.57,
      1.993 * f,
    ).rotation.y = f < 0 ? pi : 0;
  }
  model(
    shell,
    cube,
    navy,
    0.145,
    1.073,
    1.641,
    0.699,
    0.026,
    0.031,
  ).rotation.z = -0.082;
  // Local board on the roof rack, cinched down with a pair of straps.
  model(shell, round, 0xf9802c, 0, 1.802, 0.05, 0.422, 0.096, 1.7);
  model(shell, round, 0xffe6a3, 0, 1.816, 0.05, 0.098, 0.091, 1.66);
  for (const z of [-0.316, 1.112])
    model(shell, cube, navy, 0, 1.805, z, 0.79, 0.175, 0.064);

  v.car.traverse((m) => {
    if (m.isMesh) m.castShadow = m.receiveShadow = true;
  });
  contact(v.car, 2.1, 4.6, 0.8);
  const ownSurf = s.carLook?.[1] === surfPlate;
  myCar = ownSurf ? v.car : e36(...(s.carLook || [0x8c0b14, "036 HIU"]));
  // Restore Joonas's car as well after loading a save with a borrowed car.
  if (s.carLook && s.carLook[1] !== "036 HIU")
    parkCar(e36(0x8c0b14, "036 HIU"), ...carStart);
  if (!ownSurf) parkCar(v.car, ...surfAt);
}

function resetSurfCar() {
  const car = islandVehicles.car;
  if (!car || car === myCar) return;
  unpark(car);
  parkCar(car, ...surfAt);
}

function vehicleTick(dt) {
  const v = islandVehicles;
  const driving = myCar === v.car && s.car;
  const speed = driving ? Math.abs(velocity) : 0;
  if (v.speed > speed + 0.6) v.brake = 0.32;
  v.speed = speed;
  v.brake = Math.max(0, v.brake - dt);
  const braking = driving && (v.brake > 0 || speed < 0.1);
  v.tail.color.setHex(braking ? 0xff3932 : driving ? 0xcc1524 : 0x821524);
  v.front.color.setHex(driving ? 0xfff5cc : 0xc2bea7);
  v.light.intensity = driving ? 45 + Math.min(150, speed * 5) : 0;
}
