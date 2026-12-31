// The indices are save-file IDs. New outfits go at the end of the rack.
const samaaria = [
  { name: "Kärdla suvi", detail: "Lilleline särk ja sinised teksad", price: 0, look: heroLook },
  {
    name: "Sõru madrus",
    detail: "Meretriibuline särk ja linased püksid",
    price: 2,
    look: { top: "tee", coat: 0x193454, legs: 0xe9dec3, shoes: 0x8c4129 },
    stripe: 0xfff7dc,
  },
  {
    name: "Ristna surf",
    detail: "Õlapaeltega särk ja rannapüksid",
    price: 3,
    look: { top: "tank", coat: 0xe66a49, legs: 0x124852, shoes: 0xffc539, shorts: true },
  },
  {
    name: "Kassari kadakad",
    detail: "Roheline matkajakk ja pruunid saapad",
    price: 5,
    look: { top: "jacket", coat: 0x3e6750, legs: 0xaba069, shoes: 0x6c3e2e },
    stripe: 0xb5ca71,
  },
  {
    name: "Tahkuna tuli",
    detail: "Punane tuulejakk ja helkurribad",
    price: 7,
    look: { top: "jacket", coat: 0xc8352c, legs: 0x252b35, shoes: 0xdb3e2c },
    stripe: 0xfff4be,
  },
  {
    name: "Käina rattatiim",
    detail: "Kollane rattasärk ja lühikesed püksid",
    price: 9,
    look: { top: "tee", coat: 0xffbd18, legs: 0x242637, shoes: 0xf6ece6, shorts: true },
    stripe: 0x23254a,
  },
  {
    name: "Kõpu kanarbik",
    detail: "Õitega särk ja heledad suvepüksid",
    price: 11,
    look: { top: "print", coat: 0x7d385d, legs: 0xe0bda0, shoes: 0x6b2644, shorts: true },
  },
  {
    name: "Hiiu öö",
    detail: "Must jakk ja türkiissinine laine",
    price: 15,
    look: { top: "jacket", coat: 0x171d29, legs: 0x293443, shoes: 0x27c6ac },
    stripe: 0x52e6c6,
  },
];
let wardrobeOpen = false;
const fitting = { index: 0, room: null, angle: 0, note: "", hit: [], fabric: new Map() };
function wardrobeSave(g) {
  const outfits = samaaria
    .map((_, i) => i)
    .filter((i) => i === 0 || (Array.isArray(g.outfits) && g.outfits.includes(i)));
  return { outfits, outfit: outfits.includes(g.outfit) ? g.outfit : 0 };
}
// Only modify a private copy of patterned fabric. Bystanders may share the
// source geometry from sculpt.js with the player and with the preview model.
function fittingGeometry(part, index) {
  const { look, stripe } = samaaria[index];
  const base = bodyGeo(part, { ...heroLook, ...look });
  if (!stripe || part !== "torso") return base;
  if (fitting.fabric.has(index)) return fitting.fabric.get(index);
  const cloth = base.clone(),
    { position, color } = cloth.attributes,
    tint = new T.Color(stripe);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    if (y < 1.035 || y > 1.41) continue;
    let edge;
    if (index === 1) edge = Math.abs(((y * 13) % 1) - 0.5) / 13 - 0.014;
    else if (index === 3) edge = Math.abs(y - 1.355) - 0.018;
    else if (index === 4) edge = Math.min(Math.abs(y - 1.135) - 0.02, Math.abs(y - 1.353) - 0.026);
    else if (index === 5) edge = Math.abs(y - 1.24 - x * 0.58) - 0.05;
    else edge = Math.abs(y - 1.28 - Math.sin(x * 21) * 0.042) - 0.025;
    // Blend across one surface cell to soften the edges on the curved mesh.
    const blend = T.MathUtils.clamp(0.5 - edge / 0.021, 0, 1);
    const mix = (a, b) => a + (b - a) * blend;
    color.setXYZ(i, mix(color.getX(i), tint.r), mix(color.getY(i), tint.g), mix(color.getZ(i), tint.b));
  }
  fitting.fabric.set(index, cloth);
  return cloth;
}
function dressFigure(figure, index) {
  figure.traverse((m) => {
    if (m.isMesh && m.userData.part && m.userData.part !== "head") m.geometry = fittingGeometry(m.userData.part, index);
  });
}
function wearOutfit() {
  Object.assign(s, wardrobeSave(s));
  if (hero) dressFigure(hero, s.outfit);
}
function nearWardrobe() {
  return !!(
    renderer &&
    !mapOpen &&
    !intro &&
    !shopping &&
    !shop.open &&
    !s.jail &&
    !race &&
    dist(...clothingStop) < 4.5
  );
}
function openWardrobe() {
  if (!nearWardrobe()) return;
  if (drive || stars) return say("Lõpeta esmalt töö või pääse politsei eest.");
  if (!s.foot || s.car || s.scooter) return say("G   Astu maha ja tule jalgsi poodi.");
  phone = keysOpen = false;
  velocity = 0;
  route = [];
  keys = {};
  quiet();
  wearOutfit();
  fitting.room ??= makeFittingRoom();
  fitting.angle = 0.17;
  wardrobeOpen = true;
  tryOutfit(s.outfit);
}
function tryOutfit(i) {
  fitting.index = (i + samaaria.length) % samaaria.length;
  fitting.note = "";
  dressFigure(fitting.room.figure, fitting.index);
}
function shopAction(key) {
  const i = fitting.index,
    item = samaaria[i];
  if (key === "arrowleft" || key === "arrowup") return tryOutfit(i - 1);
  if (key === "arrowright" || key === "arrowdown") return tryOutfit(i + 1);
  if (key === "a" || key === "d") {
    fitting.angle += key === "a" ? -0.55 : 0.55;
    return;
  }
  if (key === "enter") {
    if (!s.outfits.includes(i)) {
      if (s.money < item.price) {
        fitting.note = "Ostuks puudub " + (item.price - s.money) + " €";
        return;
      }
      s.money -= item.price;
      s.outfits.push(i);
    }
    s.outfit = i;
    wearOutfit();
    const stored = save();
    bell();
    say(stored ? item.name + "  •  Riided seljas!" : "Riided seljas. Salvestamine ei õnnestunud.");
  } else if (key !== "escape" && key !== "8") return;
  wardrobeOpen = false;
  fitting.hit = [];
  keys = {};
  cameraHeight = null;
}
function wardrobeKey(e) {
  const k = e.key.toLowerCase();
  if (wardrobeOpen) {
    e.preventDefault();
    if (!e.repeat || k === "a" || k === "d") shopAction(k);
    return true;
  }
  if (!renderer || mapOpen || book.open || intro || shopping || shop.open || s.jail || race || phone) return false;
  if (k !== "8" && !(k === "e" && nearWardrobe() && !drive && !stars)) return false;
  e.preventDefault();
  if (e.repeat) return true;
  if (nearWardrobe()) openWardrobe();
  else if (drive || stars) say("Lõpeta esmalt töö või pääse politsei eest.");
  else {
    setWaypoint(...clothingStop);
    go(...clothingStop);
    if (route.length) say("Samaaria  •  Kohal astu maha ja vajuta E");
  }
  return true;
}

// The showroom has a private skeleton and camera. Trying on something never
// touches held items, the live player's pose, or their saved clothes.
function makeFittingRoom() {
  const stage = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 18);
  stage.background = new T.Color(0x9abdb2);
  const key = new T.DirectionalLight(0xffefd6, 2.4);
  key.position.set(-2, 4, 3);
  const rim = new T.DirectionalLight(0xe4f6ff, 2);
  rim.position.set(1, 2, -3);
  stage.add(key, rim, new T.HemisphereLight(0xffffff, 0xdfc9ad, 1.8));
  lens.position.set(0, 1.54, 5);
  lens.lookAt(0, 0.92, 0);
  const stand = new T.Group(),
    figure = new T.Group();
  stage.add(stand);
  stand.add(figure);
  model(stand, new T.CylinderGeometry(0.695, 0.71, 0.12, 60), 0xb48551, 0, -0.076, 0);
  model(stand, new T.CylinderGeometry(0.696, 0.696, 0.027, 60), 0xf3e7d6, 0, -0.014, 0);
  model(stand, new T.CylinderGeometry(0.31, 0.31, 0.003, 36), 0x97795a, 0, 0.001, 0, 1.05, 1, 0.65);
  // Painted timber slats.
  for (let i = -26; i <= 26; i++) model(stand, cube, i % 2 ? 0xaacbbe : 0x99bfb5, i * 0.17, 1, -1.2, 0.162, 5, 0.05);
  model(stand, cube, 0x337468, 0, -0.03, -1.12, 9, 0.15, 0.13);
  model(stand, cube, 0xd1b391, 0, -0.172, 0, 14, 0.06, 8);
  const part = (name, x, y, z) => {
    const m = flesh(figure, fittingGeometry(name, 0));
    m.position.set(x, y, z);
    m.userData.part = name;
    return m;
  };
  part("torso", 0, 0, 0);
  const head = part("head", 0, 1.66, 0.015);
  headExtras(head, heroLook);
  for (const f of [-1, 1]) {
    part("thigh", f * 0.093, 0.94, 0);
    part("shin", f * 0.093, 0.52, 0);
    part("arm", f * 0.212, 1.4, 0).rotation.z = f * 0.12;
    part("fore", f * 0.245, 1.122, 0).rotation.x = -0.19;
  }
  return { stage, lens, stand, figure };
}

function drawWardrobe() {
  const W = hudWidth,
    H = hudHeight,
    { index, room } = fitting;
  const { stage, lens, stand, figure } = room;
  const scale = Math.min(H / 850, W / 1280);
  const w = W / scale,
    h = H / scale,
    split = w * 0.51;
  const worldPerUnit = 2.58 / 850;
  lens.left = (-w * worldPerUnit) / 2;
  lens.right = -lens.left;
  lens.top = (h * worldPerUnit) / 2;
  lens.bottom = -lens.top;
  lens.updateProjectionMatrix();
  stand.position.x = ((split - w) * worldPerUnit) / 2;
  figure.rotation.y = fitting.angle + 0.09 * sin(clock * 0.9);
  renderer.setRenderTarget(null);
  renderer.render(stage, lens);
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const navy = "#112f36",
    sea = "#35615c",
    chalk = "#f9f4e4",
    amber = "#ffcc58";
  const x = split + (w - split - 510) / 2,
    y = (h - 804) / 2,
    center = split / 2;
  const item = samaaria[index],
    owned = s.outfits.includes(index);
  const css = (c) => "#" + c.toString(16).padStart(6, "0");
  fitting.hit = [];
  function button(a, b, width, height, key) {
    fitting.hit.push({ x: a / w, y: b / h, w: width / w, h: height / h, key });
  }
  box(split, 0, w - split, h, navy);
  box(center - 229, y + 4, 458, 90, chalk, 19);
  txt("SAMAARIA", center, y + 49, 38, navy, "center", 900, "Georgia");
  txt("K Ä R D L A    •    T A A S K A S U T U S", center, y + 76, 14, sea, "center");
  box(center - 205, y + 736, 410, 50, navy, 14);
  txt("‹     A  /  D      Pööra tegelast     ›", center, y + 768, 21, chalk, "center");
  button(center - 205, y + 736, 205, 50, "a");
  button(center, y + 736, 205, 50, "d");
  txt("PROOVIKABIIN", x, y + 40, 19, amber);
  txt(s.money + " €", x + 510, y + 41, 25, chalk, "right", 900);
  txt(item.name, x, y + 96, 42, chalk, "left", 800, "Georgia");
  txt(item.detail, x, y + 133, 21, "#a9cdc8", "left", 500);
  samaaria.forEach(({ name, look, price }, i) => {
    const b = y + 164 + i * 60,
      selected = i === index;
    box(x, b, 510, 53, selected ? chalk : "#1d4248", 11);
    dot(x + 29, b + 26, 15, css(look.coat));
    dot(x + 44, b + 29, 10, css(look.legs));
    txt(name, x + 67, b + 34, 22, selected ? navy : chalk);
    const state = s.outfit === i ? "Seljas" : s.outfits.includes(i) ? "Oma" : price + " €";
    txt(state, x + 490, b + 33, 18, selected ? sea : state === "Seljas" ? "#97e8c1" : amber, "right");
    button(x, b, 510, 53, i);
  });
  const action =
    fitting.note ||
    (s.outfit === index ? "Tagasi saarele" : owned ? "Pane selga" : "Osta ja pane selga  ·  " + item.price + " €");
  box(x, y + 660, 510, 61, fitting.note ? "#ffab87" : amber, 13);
  txt("Enter    " + action, x + 255, y + 699, 22, navy, "center", 900);
  button(x, y + 660, 510, 61, "enter");
  txt("←  →   Vali komplekt", x, y + 771, 20, chalk);
  txt("Esc    Loobu", x + 510, y + 771, 20, chalk, "right");
  button(x + 351, y + 730, 159, 61, "escape");
}
canvas.addEventListener(
  "pointerdown",
  (e) => {
    if (!wardrobeOpen) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const r = canvas.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width,
      y = (e.clientY - r.top) / r.height;
    const hit = fitting.hit.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (!hit) return;
    if (typeof hit.key === "number") tryOutfit(hit.key);
    else shopAction(hit.key);
  },
  true,
);
