// Persistent IDs are the model codes. A bought car keeps its plate when
// collected again, including after borrowing a different vehicle in town.
const bmwShop = [
  { kind: "e36", name: "WMB E36", plate: "336 HII", colour: 0xb72025, price: economy.cars.e36.price, paint: "Kirsipunane" },
  { kind: "e46", name: "WMB E46", plate: "346 HII", colour: 0x145bb9, price: economy.cars.e46.price, paint: "Koobaltsinine" },
  { kind: "e92", name: "WMB E92", plate: "392 HII", colour: 0xd9e3eb, price: economy.cars.e92.price, paint: "Jäävalge" },
  { kind: "e60", name: "WMB E60", plate: "560 HII", colour: 0x343b53, price: economy.cars.e60.price, paint: "Grafiithall" },
  { kind: "omega", name: "Obel Omega", plate: "200 OPL", colour: 0x125441, price: economy.cars.omega.price, paint: "Metsaroheline" },
  { kind: "passat", name: "Wolksvagen Passat", plate: "190 VW", colour: 0x85898d, price: economy.cars.passat.price, paint: "Metallikhall" },
  { kind: "ponyche", name: "Ponyche 911", plate: "911 HII", colour: 0xe8b21a, price: economy.cars.ponyche.price, paint: "Kiirkollane" },
  { kind: "gls", name: dealerFleet.gls.name, plate: "600 GLS", colour: new T.Color().fromArray(carBodies.gls.at.importMaterials.paint.color).getHex(), price: economy.cars.gls.price, paint: "Tehasevärv" },
];
let bmwOpen = false;
const bmwStudio = { at: 0, turn: 0.86, note: "", hit: [], cars: new Map(), room: null, entered: -Infinity };
const dealerDoor = shopPlan.at(0, 4.35);
function nearDealerDoor() {
  return s.foot && !s.car && !s.scooter && !s.ride && !craft && !heroControlsLocked() && dist(...dealerDoor) < 1.65;
}
function bmwSave(g) {
  return { bmws: bmwShop.map((a) => a.kind).filter((id) => Array.isArray(g.bmws) && g.bmws.includes(id)) };
}
function nearBMW() {
  return !!(
    renderer &&
    !mapOpen &&
    !intro &&
    !race &&
    !s.jail &&
    !shopping &&
    !wardrobeOpen &&
    !shop.open &&
    dist(...dealer) <= 5
  );
}
function resetBMW() {
  for (const { plate } of bmwShop) {
    const car = findPlate(plate);
    if (car) scene.remove(car);
  }
  if (workshop.open) closeWorkshop();
  bmwOpen = false;
}
function bmwRoom() {
  const stage = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 45);
  stage.background = new T.Color(0x121e32);
  stage.environment = scene.environment;
  const light = (color, power, x, y, z) => {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    stage.add(l);
  };
  light(0xffefd7, 3.3, -4, 6, 5);
  light(0x98ceff, 3.5, 2, 4, -3);
  stage.add(new T.HemisphereLight(0xfffaff, 0x8293ad, 1.9));
  lens.position.set(0, 4.2, 12);
  lens.lookAt(0, 0.82, 0);
  const plinth = new T.Group();
  stage.add(plinth);
  model(plinth, cube, 0x1d2c49, 0, -0.31, 0, 45, 0.2, 28);
  model(plinth, new T.CylinderGeometry(3.12, 3.16, 0.19, 80), 0x52667c, 0, -0.105, 0);
  const strip = new T.MeshBasicMaterial({ color: 0x8be4ff });
  model(plinth, new T.CylinderGeometry(3.16, 3.16, 0.036, 80), strip, 0, -0.128, 0);
  model(plinth, new T.RingGeometry(2.94, 2.965, 80), strip, 0, -0.007, 0).rotation.x = -pi / 2;
  for (let i = -12; i <= 12; i++) {
    model(plinth, cube, 0x2d4463, i * 0.74, 3, -4, 0.721, 7, 0.2);
    if (i % 3 === 0) model(plinth, cube, strip, i * 0.74, 3, -3.86, 0.037, 7, 0.028);
  }
  return { stage, lens, plinth };
}
function bmwSelect(at) {
  const studio = bmwStudio;
  studio.at = (at + bmwShop.length) % bmwShop.length;
  studio.note = "";
  const { plate, kind, colour } = bmwShop[studio.at];
  if (!studio.cars.has(plate)) {
    let car = findPlate(plate);
    if (!car) {
      car = vehicle([colour, plate, kind]);
      scene.remove(car);
    }
    // Share the meshes' immutable geometry and paint without deep-copying
    // wheel and driver references, or disturbing the car on the road.
    const preview = new T.Group();
    for (const part of car.children) if (part !== car.userData.driver) preview.add(part.clone());
    studio.room.plinth.add(preview);
    studio.cars.set(plate, { car, preview });
  }
  for (const [id, entry] of studio.cars) entry.preview.visible = id === plate;
}
function bmwDelivery(spec) {
  // Leave the roller display and space for the old car clear. Check the
  // whole footprint, including vehicles parked on mission points.
  const selected = findPlate(spec.plate), shape = dealerFleet[spec.kind];
  const width = Math.max(1.15, shape.W + 0.1), depth = Math.max(2.5, shape.L + 0.1);
  const returning = bmwShop.some((a) => a.plate === myCar.userData.look[1]);
  const other = [myCar, ...parked, ...traffic.map((t) => t.car)].filter(
    (car) => car !== selected && !(returning && car === myCar),
  );
  const walls = obstacles.filter((wall) => wall !== selected?.userData.wall);
  for (const dz of [2, 3, 4, 5, 6, 7, 8, 9]) {
    for (const dx of [0, 4, -4, 6, -6, 9, -9]) {
      const [x, z] = shopPlan.at(dx, 9.55 + dz);
      if (!inside(x, z) || walls.some(([a, b, w, d]) => Math.abs(a - x) < w + width && Math.abs(b - z) < d + depth))
        continue;
      if (other.some(({ position: p }) => Math.abs(x - p.x) < 3.7 + width - 1.15 && Math.abs(z - p.z) < 5.1 + depth - 2.5)) continue;
      return [x, z, pi - shopPlan.turn];
    }
  }
}
function bmwCollect() {
  const spec = bmwShop[bmwStudio.at],
    { plate, kind, price } = spec;
  const cost = s.bmws.includes(kind) ? 0 : price;
  if (cost > 0 && s.money < cost) {
    bmwStudio.note = "Ostuks puudub " + (cost - s.money) + " €";
    return;
  }
  const at = bmwDelivery(spec);
  if (!at) {
    bmwStudio.note = "Plats on täis. Proovi uuesti.";
    return;
  }
  const car = findPlate(plate) || bmwStudio.cars.get(plate).car;
  if (car !== myCar) {
    unpark(car);
    if (bmwShop.some((a) => a.plate === myCar.userData.look[1])) scene.remove(myCar);
    else parkCar(myCar, ...s.carAt);
    myCar = car;
    scene.add(car);
  }
  if (cost) {
    s.money -= cost;
    s.bmws.push(kind);
  }
  s.carAt = at;
  s.carLook = car.userData.look;
  car.visible = true;
  placeCar(car, ...at);
  turnWheels(car, 0, 0);
  bmwOpen = false;
  takeCar({ kind: "own", car });
  bell();
  say(spec.name + "   •   " + plate + "   •   G välju");
}
function bmwAction(k) {
  if (workshop.open) workshopAction(k);
  else if (k === "arrowleft" || k === "arrowup") bmwSelect(bmwStudio.at - 1);
  else if (k === "arrowright" || k === "arrowdown") bmwSelect(bmwStudio.at + 1);
  else if (k === "a" || k === "d") bmwStudio.turn += k === "a" ? -0.38 : 0.38;
  else if (k === "enter") bmwCollect();
  else if (k === "escape" || k === "ä") bmwOpen = false;
  if (!bmwOpen) {
    keys = {};
    cameraHeight = null;
    bmwStudio.hit = [];
  }
}
function bmwKey(e) {
  const k = e.code === "Quote" ? "ä" : e.key.toLowerCase();
  if (bmwOpen) {
    e.preventDefault();
    if (!e.repeat || k === "a" || k === "d") bmwAction(k);
    return true;
  }
  if (
    (k !== "ä" && (k !== "e" || !nearDealerDoor())) ||
    !renderer ||
    mapOpen ||
    book.open ||
    intro ||
    shopping ||
    wardrobeOpen ||
    shop.open ||
    s.jail ||
    race ||
    phone
  )
    return false;
  e.preventDefault();
  if (e.repeat) return true;
  if (drive || stars) say("Lõpeta esmalt töö või pääse politsei eest.");
  else if (k === "ä") {
    setWaypoint(...dealer);
    if (waypoint) say("Kärdla autopood  •  Mine jalgsi ukse juurde");
  } else {
    Object.assign(s, bmwSave(s));
    keysOpen = false;
    keys = {};
    velocity = 0;
    route = [];
    quiet();
    bmwStudio.room ??= bmwRoom();
    bmwStudio.turn = 0.86;
    bmwStudio.entered = matchMedia("(prefers-reduced-motion: reduce)").matches ? -Infinity : performance.now();
    bmwSelect(
      Math.max(
        0,
        bmwShop.findIndex((a) => a.plate === myCar.userData.look[1]),
      ),
    );
    bmwOpen = true;
  }
  return true;
}
function studioFrame(sign, name, plate, car) {
  // The turning car on the left with its title. Returns the measures for the panel on the right.
  const { room, turn } = bmwStudio,
    { stage, lens, plinth } = room;
  const scale = Math.min(hudWidth / 1280, hudHeight / 850),
    w = hudWidth / scale,
    h = hudHeight / scale;
  const split = w * 0.61,
    px = 7.15 / Math.min(850, split);
  lens.left = (-w * px) / 2;
  lens.right = -lens.left;
  lens.top = (h * px) / 2;
  lens.bottom = -lens.top;
  lens.updateProjectionMatrix();
  plinth.position.x = ((split - w) * px) / 2;
  car.rotation.y = pi - turn + 0.06 * sin(clock);
  renderer.setRenderTarget(null);
  renderer.render(stage, lens);
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const sky = "#a9ecd2",
    white = "#eef9f4",
    muted = "#a9c2c1",
    dark = "#102127",
    x = split + (w - split - 406) / 2,
    y = (h - 746) / 2;
  bmwStudio.hit = [];
  function button(a, b, width, height, key) {
    bmwStudio.hit.push({ x: a / w, y: b / h, w: width / w, h: height / h, key });
  }
  box(0, 0, split, y + 102, dark);
  box(0, y + 100, split, 3, sky);
  txt("K Ä R D L A    /    " + sign, 48, y + 21, 18, sky);
  txt(name, 46, y + 74, 45, white, "left", 900);
  box(split - 196, y + 16, 146, 52, white, 6);
  box(split - 196, y + 16, 19, 52, "#174d9d", 4);
  txt(plate, split - 114, y + 51, 26, dark, "center", 900);
  box(split / 2 - 186, y + 665, 372, 57, dark, 14);
  txt("‹     A  /  D      Pööra autot     ›", split / 2, y + 702, 22, white, "center");
  button(split / 2 - 186, y + 665, 186, 57, "a");
  button(split / 2, y + 665, 186, 57, "d");
  box(split, 0, w - split, h, dark);
  txt("MU GARAAŽ", x, y + 27, 20, sky);
  txt(s.money + " €", x + 406, y + 28, 28, white, "right");
  return { x, y, w, h, split, sky, white, muted, dark, button };
}
function drawBMW() {
  if (workshop.open) return drawWorkshop();
  const { at, cars, note } = bmwStudio, spec = bmwShop[at], { car, preview } = cars.get(spec.plate),
    owned = s.bmws.includes(spec.kind),
    kit = car.userData.kit,
    { x, y, w, h, sky, white, muted, dark, button } = studioFrame("A U T O P O O D", spec.name, spec.plate, preview);
  const row = Math.min(65, Math.floor(458 / bmwShop.length));
  bmwShop.forEach(({ name, plate, kind, colour, price, paint }, i) => {
    const b = y + 50 + i * row,
      sel = at === i;
    box(x, b, 406, row - 6, sel ? white : "#1d353b", 6);
    dot(x + 32, b + 30, 15, "#869fb5");
    dot(x + 32, b + 30, 13, "#" + colour.toString(16).padStart(6, "0"));
    txt(name, x + 62, b + 26, 21, sel ? dark : white);
    txt(paint, x + 62, b + 47, 16, sel ? "#435972" : muted);
    txt(
      myCar.userData.look[1] === plate ? "Valitud" : s.bmws.includes(kind) ? "Oma" : price + " €",
      x + 383,
      b + 37,
      19,
      sel ? dark : sky,
      "right",
    );
    button(x, b, 406, row - 6, i);
  });
  txt("Tippkiirus", x, y + 528, 21, muted);
  txt(carSpec(car).top + " km/h", x + 406, y + 528, 23, white, "right");
  txt("Teljevahe", x, y + 552, 21, muted);
  txt(((kit?.base ?? 2.7) * 100).toFixed(0) + " cm", x + 406, y + 552, 23, white, "right");
  const text = note || (owned ? "Võta kasutusele" : "Osta  ·  " + spec.price + " €");
  box(x, y + 580, 406, 66, note ? "#ffb58a" : sky, 13);
  txt("Enter    " + text, x + 203, y + 621, 21, dark, "center", 900);
  button(x, y + 580, 406, 66, "enter");
  txt("←  →   Vali auto", x, y + 709, 20, white);
  txt("Esc    Loobu", x + 406, y + 709, 20, white, "right");
  button(x + 246, y + 666, 160, 63, "escape");
  const fade = 1 - (performance.now() - bmwStudio.entered) / 360;
  if (fade > 0) box(0, 0, w, h, `rgba(8,18,23,${Math.min(1, fade) ** 2})`);
}
canvas.addEventListener(
  "pointerdown",
  (e) => {
    if (!bmwOpen) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const r = canvas.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height;
    const hit = bmwStudio.hit.findLast((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (!hit) return;
    if (typeof hit.key === "number" && !workshop.open) bmwSelect(hit.key);
    else bmwAction(hit.key);
  },
  true,
);
