// The full-screen map: search, place cards, directions and layers.
// Everything is drawn from the game's own coastline, height map and road list.
const sheetTone = { land: [246, 243, 234], forest: [205, 230, 200], sand: [250, 238, 208], sea: [156, 205, 226], deep: [128, 186, 214], ink: "#26343a", soft: "#66757b", line: "#dfe3e2", blue: "#1a6bd0", road: "#ffffff", main: "#ffd966", edge: "#b9bfb9" };
let aerial = null, satellite = false;
const sheetCentre = { x: MAP.x + MAP.w / 2, y: MAP.z + 425 * WORLD_SCALE };
// The painted map has a margin of 45 map units above the island.
const drawSheet = (g, sheet) => g.drawImage(sheet, MAP.x, MAP.z - 45 * WORLD_SCALE, 1100 * WORLD_SCALE, 940 * WORLD_SCALE);
const roadPaths = [];
let trackPath;
function mapBitmap(photo) {
  // One pixel per map unit, not per metre; roads and names are drawn as sharp lines on top.
  const W = 1100, H = 940, art = document.createElement("canvas");
  art.width = W;
  art.height = H;
  const g = art.getContext("2d"), image = g.createImageData(W, H), px = image.data;
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let y = 0, k = 0; y < H; y++)
    for (let x = 0; x < W; x++, k += 4) {
      const flat = [x, y - 45], X = MAP.x + x * WORLD_SCALE, z = MAP.z + flat[1] * WORLD_SCALE, on = flat[1] >= 0 && flat[1] < 890, shore = on ? sample(shoreGap, X, z) : -70;
      let col;
      if (shore < 0) {
        const t = Math.max(smooth(0, 68, -shore), smooth(40, 4, Math.min(W - x, x, H - y, y)));
        col = photo ? blend([92, 128, 122], [21, 52, 68], Math.sqrt(t)) : blend(sheetTone.sea, sheetTone.deep, t);
      } else {
        const slope = ground(X - 2, z) - ground(X + 2, z) + ground(X, z - 2) - ground(X, z + 2), wood = sample(forest, X, z);
        if (photo) {
          // Fields in patches, dark forest with a rough canopy, pale beach.
          const field = noise(Math.floor(x / 13) * 7.3, Math.floor(flat[1] / 10) * 5.1), rough = noise(x * 0.9, flat[1] * 0.9) - 0.5;
          col = blend([112, 122, 68], [150, 138, 88], field);
          col = blend(col, [38, 54, 32], Math.min(1, wood * 1.15)).map((v) => v * (1 + rough * (0.2 + wood * 0.5)));
          col = blend([196, 182, 148], col, smooth(1, 5, shore));
        } else col = blend(sheetTone.sand, blend(sheetTone.land, sheetTone.forest, wood * 0.95), smooth(1, 5, shore));
        const light = 1 - Math.max(-0.2, Math.min(0.2, slope * (photo ? 0.2 : 0.07)));
        col = col.map((v) => v * light);
      }
      px[k] = col[0];
      px[k + 1] = col[1];
      px[k + 2] = col[2];
      px[k + 3] = 255;
    }
  g.putImageData(image, 0, 0);
  return art;
}
function roadLines(g, k, photo, thin = 1) {
  // Width in metres with a lower limit in screen pixels.
  g.lineJoin = g.lineCap = "round";
  for (const pass of [0, 1])
    for (let i = smoothRoads.length - 1; i >= 0; i--) {
      const main = i < 5, w = Math.max(main ? 6.6 : 5.6, ((main ? 5 : 3.2) * thin) / k);
      if (!roadPaths[i]) {
        roadPaths[i] = new Path2D();
        for (const p of smoothRoads[i]) roadPaths[i].lineTo(...p);
      }
      g.strokeStyle = pass ? (i === 0 ? sheetTone.main : photo ? "#f2efe4" : sheetTone.road) : i === 0 ? "#d9a93c" : photo ? "rgba(20,28,24,.6)" : sheetTone.edge;
      g.lineWidth = pass ? w : w + 2 / k;
      g.stroke(roadPaths[i]);
    }
  trackPath ??= tracks.reduce((path, line) => (line.forEach(([x, z], i) => (i ? path.lineTo(x, z) : path.moveTo(x, z))), path), new Path2D());
  g.setLineDash([9, 6]);
  g.strokeStyle = photo ? "#cbb890" : "#a08a62";
  g.lineWidth = Math.max(2.4, (1.6 * thin) / k);
  g.stroke(trackPath);
  g.setLineDash([]);
}
function paintMap() {
  const m = bg.getContext("2d");
  m.setTransform(2, 0, 0, 2, 0, 0);
  m.drawImage(mapBitmap(false), 0, 0);
  m.save();
  m.scale(1 / WORLD_SCALE, 1 / WORLD_SCALE);
  m.translate(-MAP.x, 45 * WORLD_SCALE - MAP.z);
  m.strokeStyle = "#7fb0c4";
  m.lineWidth = 1.2 * WORLD_SCALE;
  m.stroke(land);
  roadLines(m, 1.6 / WORLD_SCALE, false);
  m.restore();
  m.translate(0, 45);
  m.textAlign = "center";
  m.font = "italic 600 19px Georgia";
  m.fillStyle = "#4b87a3";
  m.letterSpacing = "6px";
  m.fillText("VÄINAMERI", 908, 750);
  m.fillText("LÄÄNEMERI", 233, 609);
  m.fillText("SOELA VÄIN", 420, 822);
  m.letterSpacing = "0px";
}

// ---- Places that can be searched ----
const placeNotes = [
  "Poeruumi saab sisse astuda ja asju osta", "Mari ootab siin dünamoga", "Volli töökoda ja veidrad rattad", "Aadu hobused ja rattad", "Üks maailma vanimaid tuletorne, aastast 1531",
  "Malmist tuletorn saare põhjatipus", "Sadam, kust saab Saaremaale", "Praamid mandrile", "Punane majakas saare läänetipus", "Metsatee ja kukeseened",
];
const placeKinds = ["Poed", "Küla", "Küla", "Vaatamist", "Vaatamist", "Vaatamist", "Transport", "Transport", "Vaatamist", "Loodus"];
let atlasList = null;
function atlas() {
  if (!atlasList) {
    const add = (name, at, kind, note, tone, sign, more) => atlasList.push({ name, at, kind, note, tone, sign, ...more });
    atlasList = [];
    places.forEach(([x, z, name], i) => add(name, [x, z], placeKinds[i], placeNotes[i], pinTone[i], pinSign[i], { place: i }));
    add("Kärdla Keskväljak", squareStop, "Vaatamist", "Kohvikutepäevade ja laternarongkäigu koht", "#c17425", "K");
    for (const [name,x,z,kind,note] of townPins) add(name,[x,z],kind,note,"#227788","•",{near:true});
    for (const {name,at,note} of islandPins) add(name,at,"Vaatamist",note,"#476f56","i",{near:true});
    for (const {name, at, note} of restStops) add(name, at, "Peatus", note, "#975629", "P", {near:true});
    add("Lehtma kalakai", fishingBank, "Loodus", "Uudo kalakoht • P ja 7", "#267f85", "⚓");
    add("Samaaria", clothingStop, "Poed", "Riidepood Keskväljakul • Tulge jalgsi, vajutage E", "#a44074", "8");
    add("Kärdla autopood", [dealer[0]+3, dealer[1]], "Poed", "WMB, Obel, Wolksvagen ja Ponyche • uksest sisse, E", "#264bb0", "Ä");
    add("Pompsude garaaž", garageStop, "Teenus", "Sõida uksest sisse • J töökoda, 9 parandab", "#2f5a4e", "J");
    for (const one of stations) add(one.name, one.at, "Teenus", "Sõida tankuri kõrvale ja vajuta 9 • " + economy.fuel.toFixed(2).replace(".", ",") + " €/l", "#1f6f8b", "+");
    for (const one of activitySpots) add(one.name + (one.kind === "saun" ? " saun" : " külapood"), one.at, "Poed", one.kind === "saun" ? "Maga hommikuni • E" : "Ostab marju ja seeni • E", "#3f7a4a", one.kind === "saun" ? "S" : "K", { near: true });
    add("Rolleripood", dealer, "Poed", "Viis rolleri mudelit ja oma garaaž", "#25a58f", "O");
    add("Kärdla vangla", [jailhouse[0], jailhouse[1] + 20], "Teenus", "Siia satub, kes politsei eest liiga kaugele jookseb", "#4b5960", "V", { eye: [...jailhouse, 40, 15] });
    for (const one of landmarks) add(one.name, one.at, one.kind === "Transport" ? "Transport" : "Vaatamist", one.note, one.kind === "Transport" ? "#2f7fa5" : "#8a5fb0", one.icon, { near: true });
    for (const one of sights) add(one.name, one.at, "Vaatamist", "Eriline koht. Esimene külastus toob " + economy.sight + " €", one.tone, one.icon, { near: true });
    for (const [name, x, z] of villages) add(name, [x, z], "Küla", "Hiiumaa küla", "#7b8a8f", "", { village: true, eye: [x, z, 28, 17] });
  }
  return atlasList;
}
function myCarPlace() {
  return { name: "Minu auto", at: s.carAt.slice(0, 2), kind: "Auto", note: "Siia jätsid auto viimati seisma", tone: "#d8303a", sign: "" };
}
const plain = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// ---- State and input ----
const view = { zoom: 1, ...sheetCentre };
const finder = { open: false, text: "", kind: "", pick: null, first: 0 };
let grab = null, mapButtons = [];
const PANEL = 372;
function mapFrame() {
  const W = hudWidth, H = hudHeight, fit = Math.min((W - PANEL) / 1080, H / 870) / WORLD_SCALE, k = fit * view.zoom;
  return { W, H, k, cx: PANEL + (W - PANEL) / 2, cy: H / 2 };
}
function toLand(px, py) {
  const { k, cx, cy } = mapFrame();
  return [(px - cx) / k + view.x, (py - cy) / k + view.y];
}
function moveView(dx, dy) {
  view.x = Math.max(MAP.x, Math.min(MAP.x + MAP.w, view.x + dx));
  view.y = Math.max(MAP.z, Math.min(MAP.z + MAP.h, view.y + dy));
  if (view.zoom === 1) Object.assign(view, sheetCentre);
}
function zoomMap(factor, px, py) {
  const before = toLand(px, py);
  view.zoom = Math.max(1, Math.min(20, view.zoom * factor));
  const after = toLand(px, py);
  moveView(before[0] - after[0], before[1] - after[1]);
}
// Names of the ten main places in screen pixels, for painting and for clicks.
// All pins come first; a name that would cover something is left out.
function islandLabels() {
  const { W, H, k, cx, cy } = mapFrame(), labels = [], taken = [];
  const at = places.map(([x, z]) => [cx + (x - view.x) * k, cy + (z - view.y) * k]);
  const free = (x, y, w, h) => x > PANEL && x + w < W && y > 0 && y + h < H && !taken.some(([a, b, c, d]) => x < a + c && x + w > a && y < b + d && y + h > b);
  for (const [x, y] of [...at, [cx + (s.x - view.x) * k, cy + (s.y - view.y) * k]]) taken.push([x - 12, y - 12, 24, 24]);
  ctx.save();
  ctx.font = "700 15px Arial";
  places.forEach(([x, z, name], i) => {
    const half = ctx.measureText(name).width / 2 + 4, [px, py] = at[i];
    for (const [sx, sy] of [[px, py + 23], [px, py - 23], [px + half + 14, py], [px - half - 14, py]])
      if (free(sx - half, sy - 10, half * 2, 20)) {
        taken.push([sx - half, sy - 10, half * 2, 20]);
        labels.push({ name, x, z, half, sx, sy });
        break;
      }
  });
  ctx.restore();
  return labels;
}
function mapDestination(px, py) {
  const { k } = mapFrame(), [x, z] = toLand(px, py);
  for (const one of islandLabels())
    if ((Math.abs(px - one.sx) <= one.half && Math.abs(py - one.sy) <= 10) || Math.hypot(one.x - x, one.z - z) * k < 10) return [one.x, one.z];
  return [x, z];
}
function results() {
  const q = plain(finder.text.trim());
  const list = [myCarPlace(), ...atlas()].filter((p) => (!finder.kind || p.kind === finder.kind) && (!q || plain(p.name).includes(q) || plain(p.kind).includes(q)));
  const rank = (p) => (q && plain(p.name).startsWith(q) ? 0 : 1000) + dist(...p.at);
  return list.sort((a, b) => rank(a) - rank(b));
}
function pickPlace(p, look = true) {
  finder.pick = p;
  finder.open = false;
  finder.route = null;
  if (look) {
    view.zoom = Math.max(view.zoom, 5);
    Object.assign(view, { x: p.at[0], y: p.at[1] });
    moveView(0, 0);
  }
}
function routeTo(p) {
  // Stop beside the building, not inside it.
  const [x, z] = p.at, free = inside(x, z) && !blocked(x, z);
  setWaypoint(...(free ? [x, z] : clearSpot(x, z, 0, 1.5)));
  finder.goal = p;
}
function mapKey(e) {
  // Typing goes to the search box while it is open.
  if (mapBusy()) return false;
  const k = e.key;
  if (!finder.open) {
    if (k === "1") { realIsland.enter(); return true; }
    if (k !== "/") return false;
    e.preventDefault();
    finder.open = true;
    finder.first = 0;
    return true;
  }
  if (k === "Tab" || e.ctrlKey || e.metaKey || e.altKey) return false;
  e.preventDefault();
  if (k === "Escape") Object.assign(finder, { open: false, text: "", kind: "" });
  else if (k === "Backspace") Object.assign(finder, { text: finder.text.slice(0, -1), first: 0 });
  else if (k === "Enter") {
    const [first] = results();
    if (first) pickPlace(first);
  } else if (k.length === 1 && finder.text.length < 24) Object.assign(finder, { text: finder.text + k, first: 0 });
  return true;
}
function mapPress(px, py) {
  // Returns true when a button or the side panel handled the click.
  for (const [x, y, w, h, act] of mapButtons.slice().reverse())
    if (px >= x && px <= x + w && py >= y && py <= y + h) {
      act();
      return true;
    }
  return realIsland.active || px < PANEL;
}
function mapTap(px, py) {
  const { k } = mapFrame(), [x, z] = mapDestination(px, py);
  finder.open = false;
  let best = null, gap = 17 / k;
  for (const p of [myCarPlace(), ...atlas()]) {
    if (p.village && view.zoom < 1.6) continue;
    const d = Math.hypot(p.at[0] - x, p.at[1] - z);
    if (d < gap) [best, gap] = [p, d];
  }
  if (best) return pickPlace(best, false);
  const old = waypoint;
  setWaypoint(x, z);
  if (waypoint === old) return;
  const near = villages.map(([name, a, b]) => [Math.hypot(a - x, b - z), name]).sort((a, b) => a[0] - b[0])[0];
  const town = x>490 && x<775 && z>-28 && z<260;
  const lat = (town ? 58.98974-(z-246.5)/13510 : 59.12-(z-MAP.z)/WORLD_SCALE/1930).toFixed(4);
  const lon = (town ? 22.76409+(x-754)/7000 : 22+(x-MAP.x)/WORLD_SCALE/1000).toFixed(4);
  pickPlace({ name: "Märgitud koht", at: [x, z], kind: near[1] + " lähedal", note: "Ligikaudu " + lat + "° N   " + lon + "° E", tone: "#d93025", sign: "" }, false);
  finder.goal = finder.pick;
}
// Use the canvas bounds just as the pointerdown handler in game.html does.
function mapPixels(e) {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) * hudWidth) / r.width, ((e.clientY - r.top) * hudHeight) / r.height];
}
const mapBusy = () => !mapOpen || !renderer || book.open || shopping;
addEventListener("wheel", (e) => {
  if (mapBusy() || e.target !== canvas) return;
  e.preventDefault();
  const [px, py] = mapPixels(e), unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? hudHeight : 1;
  if (px >= PANEL) return zoomMap(Math.exp(-e.deltaY * unit * 0.0012), px, py);
  const list = finder.open || !finder.pick ? finder : finder.goal === finder.pick && finder.route;
  if (list) list.first = Math.max(0, list.first + Math.sign(e.deltaY));
}, { passive: false });
addEventListener("pointermove", (e) => {
  if (!grab) return;
  if (mapBusy()) return (grab = null);
  const r = canvas.getBoundingClientRect(), { k } = mapFrame(), dx = ((e.clientX - grab.x) / r.width) * hudWidth, dy = ((e.clientY - grab.y) / r.height) * hudHeight;
  if (Math.hypot(dx, dy) > 6) grab.moved = true;
  if (grab.moved && view.zoom > 1) {
    moveView(-dx / k, -dy / k);
    grab.x = e.clientX;
    grab.y = e.clientY;
  }
});
addEventListener("pointercancel", () => { grab = null; });
addEventListener("blur", () => { grab = null; });
addEventListener("pointerup", (e) => {
  if (!grab) return;
  const { moved } = grab;
  grab = null;
  if (moved || mapBusy() || e.button !== 0) return;
  const [px, py] = mapPixels(e);
  if (px >= PANEL && px < hudWidth && py >= 0 && py < hudHeight) mapTap(px, py);
});

// ---- Directions ----
const km = (units) => {
  const d = units * unitKm;
  return d < 1 ? Math.max(10, Math.round((d * 1000) / 10) * 10) + " m" : d.toFixed(1).replace(".", ",") + " km";
};
const minutes = (units, speed) => {
  const t = Math.max(1, Math.round(((units * unitKm) / speed) * 60));
  return t < 60 ? t + " min" : Math.floor(t / 60) + " h " + (t % 60) + " min";
};
function segmentGap([a, b], [c, d], x, z) {
  const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(a + u * t - x, b + v * t - z);
}
function roadNumber(x, z) {
  // Only the five main roads have a number.
  if (!smoothRoads.slice(0, 5).some((road) => road.some(([a, b], i) => i && segmentGap(road[i - 1], [a, b], x, z) < 6))) return "";
  const near = shields.map(([n, a, b]) => [Math.hypot(a - x, b - z), n]).sort((a, b) => a[0] - b[0])[0];
  return near[0] < 95 ? near[1] : "";
}
function onAsphalt(path) {
  // The path finder walks over a grid. On the map its line follows the middle of the road.
  const out = path.map(([x, z]) => {
    if (offRoad(x, z) > 5.5) return [x, z];
    let best = null;
    for (const road of smoothRoads)
      for (let i = 1; i < road.length; i++) {
        const [a, b] = road[i - 1], u = road[i][0] - a, v = road[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
        const p = [a + u * t, b + v * t, Math.hypot(a + u * t - x, b + v * t - z)];
        if (!best || p[2] < best[2]) best = p;
      }
    return best.slice(0, 2);
  });
  // Elsewhere round off the steps of the grid.
  for (let n = 0; n < 6; n++) {
    let before = out[0];
    for (let i = 1; i < out.length - 1; i++) {
      const p = out[i], q = out[i + 1];
      out[i] = [(before[0] + 2 * p[0] + q[0]) / 4, (before[1] + 2 * p[1] + q[1]) / 4];
      before = p;
    }
  }
  return out;
}
const smoothRide = new WeakMap();
function rideLine() {
  // The ride uses up its route from the end, so the smooth copy is cut to the same length.
  if (!smoothRide.has(route)) smoothRide.set(route, onAsphalt(route));
  return [[s.x, s.y], ...smoothRide.get(route).slice(0, route.length).reverse()];
}
function directions() {
  // Total length and the turns, read from the path the GPS draws.
  if (!gps?.path.length) return null;
  if (finder.route?.from === gps && finder.route.left === gps.path.length) return finder.route;
  const path = [[s.x, s.y], ...gps.path], along = [0], steps = [];
  for (let i = 1; i < path.length; i++) along.push(along[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const point = (d) => path[Math.max(0, along.findIndex((v) => v >= d))] || path.at(-1), total = along.at(-1);
  let last = 0;
  for (let d = 16; d < total - 16; d += 4) {
    const [a, b, c] = [point(d - 15), point(d), point(d + 15)];
    const turn = Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]));
    if (Math.abs(turn) < 0.85 || d - last < (last ? 46 : 34)) continue;
    const n = roadNumber(...c);
    steps.push([d - last, (turn > 0 ? "Pööra paremale" : "Pööra vasakule") + (n ? ", tee " + n : ""), turn > 0 ? 1 : -1]);
    last = d;
  }
  steps.push([total - last, "Oled kohal", 0]);
  // GPS refreshes every four seconds, even while the player reads the map.
  const prev = finder.route;
  const first = prev && prev.x === s.x && prev.y === s.y && prev.from.goal[0] === gps.goal[0] && prev.from.goal[1] === gps.goal[1] ? prev.first : 0;
  return (finder.route = { from: gps, left: gps.path.length, total, steps, first, x: s.x, y: s.y });
}

// ---- Picture of a place ----
const pictures = new Map();
function placePicture(p) {
  // The 3D world itself is the photographer: look at the place from the side with the best view.
  const id = p.name + p.at.map(Math.round);
  if (pictures.has(id)) return pictures.get(id);
  const art = document.createElement("canvas");
  art.width = 664;
  art.height = 340;
  pictures.set(id, art);
  if (pictures.size > 24) pictures.delete(pictures.keys().next().value);
  const old = { x: s.x, y: s.y, at: camera.position.clone(), turn: camera.quaternion.clone(), aspect: camera.aspect }, shown = clusters.map((m) => m.visible);
  const [x, z, far = 19, high = 6] = p.eye || p.at, hidden = [avatar].filter((m) => m.visible);
  try {
    let best = null;
    for (let i = 0; i < 12; i++) {
      // Prefer the front, which faces south, and never look through a wall or from the sea.
      const a = i * 0.52 * (i % 2 ? 1 : -1) * 0.5 + 0.35, u = x + sin(a) * far, v = z + cos(a) * far;
      if (!blocked(u, v) && inside(u, v)) { best = [u, v]; break; }
    }
    const [u, v] = best || [x + 6, z + far];
    [s.x, s.y] = [x, z];
    camera.position.set(u, Math.max(0, ground(u, v)) + high, v);
    camera.lookAt(x, ground(x, z) + 2.2, z);
    camera.aspect = art.width / art.height;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    clusters.forEach((m) => (m.visible = Math.hypot(x - m.boundingSphere.center.x, z - m.boundingSphere.center.z) < 150 + m.boundingSphere.radius));
    hidden.forEach((m) => (m.visible = false));
    const sun = scene.userData.sun;
    sun.target.position.set(x, 0, z);
    sun.position.copy(SUN).multiplyScalar(95).add(sun.target.position);
    scene.userData.sky?.position.copy(camera.position);
    updateLook();
    present();
    const size = renderer.domElement;
    art.getContext("2d").drawImage(size, 0, 0, size.width, size.height, 0, 0, art.width, art.height);
  } finally {
    [s.x, s.y] = [old.x, old.y];
    camera.position.copy(old.at);
    camera.quaternion.copy(old.turn);
    camera.aspect = old.aspect;
    camera.updateProjectionMatrix();
    clusters.forEach((m, i) => (m.visible = shown[i]));
    hidden.forEach((m) => (m.visible = true));
  }
  return art;
}

// ---- Drawing ----
function raised(x, y, w, h, r = 14, tone = "#ffffff") {
  ctx.save();
  ctx.shadowColor = "rgba(20,40,50,.28)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  box(x, y, w, h, tone, r);
  ctx.restore();
}
function mapButton(x, y, w, h, label, act, look = {}) {
  box(x, y, w, h, look.tone || "#e8f0fa", look.r ?? h / 2);
  txt(label, x + w / 2, y + h / 2 + (look.size || 16) * 0.36, look.size || 16, look.color || sheetTone.blue, "center", 700);
  mapButtons.push([x, y, w, h, act]);
}
function pinShape(tone, sign, size = 1) {
  ctx.save();
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4, -13, -14, -17, -14, -28);
  ctx.arc(0, -28, 14, pi, 0);
  ctx.bezierCurveTo(14, -17, 4, -13, 0, 0);
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  if (sign) txt(sign, 0, -22, 16, "#fff", "center", 800);
  else dot(0, -28, 5, "#fff");
  ctx.restore();
}
function halo(text, x, y, size, color, align = "center", weight = 700) {
  ctx.font = weight + " " + size + "px Arial";
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = satellite ? "rgba(10,20,22,.8)" : "rgba(255,255,255,.92)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = satellite ? "#fff" : color;
  ctx.fillText(text, x, y);
}
// The local save and backups share the same world-space grid.
function explorationGrid() {
  const size = 64;
  return { size, cols: Math.ceil(MAP.w / size), rows: Math.ceil(MAP.h / size) };
}
function savedExploration(cells) {
  const { cols, rows } = explorationGrid();
  return Array.isArray(cells) ?
    [...new Set(cells.filter((i) => Number.isInteger(i) && i >= 0 && i < cols * rows))] : [];
}
let lastExploration, lastExploredCell = -1;
function exploreMap() {
  const { size, cols, rows } = explorationGrid();
  const x = Math.floor((s.x - MAP.x) / size), y = Math.floor((s.y - MAP.z) / size);
  if (x < 0 || x >= cols || y < 0 || y >= rows) return;
  const cell = y * cols + x;
  if (lastExploration === s.explored && lastExploredCell === cell) return;
  lastExploration = s.explored;
  lastExploredCell = cell;
  const known = new Set(s.explored);
  for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, y + 1); j++)
    for (let i = Math.max(0, x - 1); i <= Math.min(cols - 1, x + 1); i++)
      if (!known.has(j * cols + i)) s.explored.push(j * cols + i);
}
function drawMapFog(w, h, k, cx, cy) {
  const { size, cols } = explorationGrid();
  ctx.beginPath();
  ctx.rect(view.x - cx / k, view.y - cy / k, w / k, h / k);
  for (const cell of s.explored) {
    const x = (cell % cols) * size, z = Math.floor(cell / cols) * size;
    ctx.rect(MAP.x + x, MAP.z + z, Math.min(size, MAP.w - x), Math.min(size, MAP.h - z));
  }
  ctx.fillStyle = "rgba(12, 31, 47, .62)";
  ctx.fill("evenodd");
}
function drawIsland() {
  const { W, H, k, cx, cy } = mapFrame();
  updateGps();
  mapButtons = [];
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  if (realIsland.active) return realIsland.draw(W,H);
  box(0, 0, W, H, satellite ? "#153444" : "rgb(" + sheetTone.deep + ")");
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  ctx.translate(-view.x, -view.y);
  if (satellite) aerial ??= mapBitmap(true);
  drawSheet(ctx, satellite ? aerial : bg);
  if (view.zoom > 1.5 || satellite) {
    // Sharp shore, roads and house outlines over the soft bitmap.
    if (!satellite) {
      ctx.strokeStyle = "#7fb0c4";
      ctx.lineWidth = 1.5 / k;
      ctx.stroke(land);
      const [rx, rz, rw, rd] = runway;
      box(rx - rw, rz - rd, rw * 2, rd * 2, "#c9d2dc");
    }
    if (!satellite) {
      box(654,82,32,34,"#bee0af");
      box(696,181,20,28,"#94ca99");
      box(620,130,34,18,"#e9dcc6");
      box(631,158,20,10,"#e9dcc6");
    }
    roadLines(ctx, k, satellite);
    if (view.zoom > 4)
      for (const [x, z, w, d] of obstacles) if (w > 1.2 && d > 0.3) box(x - w, z - d, w * 2, d * 2, satellite ? "#a88f7c" : "#d9d3c7");
  }
  if (prefs.mapFog) drawMapFog(W, H, k, cx, cy);
  const goal = wayGoal();
  if (gps && !route.length) {
    trail([[s.x, s.y], ...gps.path], 8 / k, "#0d4aa0");
    trail([[s.x, s.y], ...gps.path], 5 / k, "#4c9bff");
  } else if (route.length) {
    trail([[s.x, s.y], ...route.slice().reverse()], 8 / k, "#0d4aa0");
    trail([[s.x, s.y], ...route.slice().reverse()], 5 / k, "#4c9bff");
  }
  ctx.restore();
  // Icons and names keep their size and give way to more important ones.
  const taken = [[0, 0, PANEL, H]], spot = ([x, z]) => [(x - view.x) * k + cx, (z - view.y) * k + cy];
  const fits = (x, y, w, h) => {
    if (x < PANEL || taken.some(([a, b, c, d]) => x < a + c && x + w > a && y < b + d && y + h > b)) return false;
    taken.push([x, y, w, h]);
    return true;
  };
  const icon = (at, tone, sign, r = 11) => {
    const [x, y] = spot(at);
    if (x < PANEL - 20 || !fits(x - r, y - r, r * 2, r * 2)) return false;
    dot(x, y, r + 2, "#fff");
    dot(x, y, r, tone);
    if (sign) txt(sign, x, y + r * 0.38, r * 1.15, "#fff", "center", 800);
    return true;
  };
  const name = (at, text, size, tone, drop, weight) => {
    ctx.font = (weight || 700) + " " + size + "px Arial";
    const [x, y] = spot(at), w = ctx.measureText(text).width;
    if (fits(x - w / 2 - 3, y + drop - size, w + 6, size + 5)) halo(text, x, y + drop, size, tone, "center", weight);
  };
  const [px, py] = spot([s.x, s.y]);
  taken.push([px - 13, py - 13, 26, 26]);
  const start = !drive && giverSpot(), quest = target();
  if (start) icon(start, "#1d9c62", "!", 13);
  for (const cop of cops) if (cop.on) icon([cop.x, cop.z], Math.floor(clock * 5) % 2 ? "#2f6bff" : "#e0323c", "", 8);
  if (!s.car) icon(s.carAt, "#d8303a", "A", 9);
  craftMarks((x, z, r, tone, sign) => icon([x, z], tone, sign, r));
  const list = atlas(), big = list.filter((p) => p.place !== undefined);
  for (const p of big) {
    icon(p.at, p.tone, p.sign);
    if (p.place === quest) {
      const [x, y] = spot(p.at);
      ctx.beginPath();
      ctx.arc(x, y, 17 + sin(clock * 4) * 1.5, 0, 7);
      ctx.strokeStyle = "#e8a600";
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
  }
  for (const { name: text, half, sx, sy } of islandLabels()) {
    taken.push([sx - half, sy - 10, half * 2, 20]);
    halo(text, sx, sy + 5, 15, sheetTone.ink);
  }
  for (const p of list) if (p.village) name(p.at, p.name, view.zoom > 2 ? 16 : 13, "#4b5a60", 4, 600);
  const showingStops = finder.kind === "Peatus";
  if (showingStops) {
    for (const p of list) if (p.kind === "Peatus" && icon(p.at, p.tone, p.sign, 9) && view.zoom > 1.9) name(p.at, p.name, 13, p.tone, 25, 600);
  }
  if (view.zoom > 1.25)
    for (const p of list) if (!p.village && p.place === undefined && !(showingStops && p.kind === "Peatus") &&
        icon(p.at, p.tone, p.sign, 9) && view.zoom > 1.9) name(p.at, p.name, 13, p.tone, 25, 600);
  if (view.zoom >= 8) {
    ctx.font = "600 12px Arial";
    for (const [label,...path] of townStreets) {
      for (let i=1;i<path.length;i++) {
        const [x,z]=spot(path[i-1]),[a,b]=spot(path[i]), dx=a-x, dy=b-z;
        const w=ctx.measureText(label).width+8, d=Math.hypot(dx,dy);
        if (d<w+16) continue;
        const u=(x+a)/2, v=(z+b)/2, hw=(Math.abs(dx)*w/d+14)/2, hh=(Math.abs(dy)*w/d+14)/2;
        if (u+hw>W || v-hh<0 || v+hh>H || !fits(u-hw,v-hh,2*hw,2*hh)) continue;
        ctx.save();
        ctx.translate(u,v);
        ctx.rotate(Math.atan2(dy,dx)+(dx<0?pi:0));
        halo(label,0,4,12,"#4d6071","center",600);
        ctx.restore();
        break;
      }
    }
  }
  if (!classicMode && view.zoom > 1.25) roadside.map((x, z, r, tone, sign) => icon([x, z], tone, sign, 9));
  jobMarks((x, z, r, tone, sign) => icon([x, z], tone, sign, r + 1));
  if (view.zoom > 1.6) {
    for (const [kind, one] of Object.entries(gadgets)) if (!s.arms.includes(kind)) icon(one.at, "#2b2f33", "✦", 8);
    for (const end of roadEnds) if (end.closed) icon([end.x,end.z], "#c43428", "−", 7);
    tokens.forEach((m, i) => {
      if (s.gems?.includes(i)) return;
      const [x, y] = spot([m.position.x, m.position.z]);
      if (x > PANEL) dot(x, y, 3.5, "#e8a600");
    });
  }
  for (const [n, x, z] of shields) {
    const [a, b] = spot([x, z]);
    if (!fits(a - 14, b - 10, 28, 20)) continue;
    box(a - 14, b - 10, 28, 20, "#fff", 5);
    box(a - 12, b - 8, 24, 16, n === "80" ? "#c98b12" : "#5d6b72", 4);
    txt(n, a, b + 5, 13, "#fff", "center", 800);
  }
  const pinAt = (at, tone, sign, size) => {
    const [x, y] = spot(at);
    ctx.save();
    ctx.translate(x, y);
    pinShape(tone, sign, size);
    ctx.restore();
  };
  if (goal) pinAt(goal, drive ? "#e8a600" : "#d93025", drive ? "★" : "", 1);
  if (finder.pick && !(goal && Math.hypot(goal[0] - finder.pick.at[0], goal[1] - finder.pick.at[1]) < 12)) pinAt(finder.pick.at, "#d93025", finder.pick.sign, 1.15);
  // The player: blue dot with a beam that shows the direction.
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(yaw);
  const beam = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
  beam.addColorStop(0, "rgba(26,107,208,.55)");
  beam.addColorStop(1, "rgba(26,107,208,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 44, -pi / 2 - 0.5, -pi / 2 + 0.5);
  ctx.fill();
  dot(0, 0, 11, "#fff");
  dot(0, 0, 8, sheetTone.blue);
  ctx.restore();
  mapControls(W, H, k);
  mapPanel(H);
  if (clock < until) {
    ctx.font = "600 18px Arial";
    const w = ctx.measureText(message).width + 44;
    raised(cx - w / 2, H - 70, w, 42, 21, "#26343a");
    txt(message, cx, H - 43, 18, "#fff", "center", 600);
  }
}
function mapControls(W, H, k) {
  // Buttons and scale bar in the right-hand corner.
  const x = W - 66, middle = [PANEL + (W - PANEL) / 2, H / 2];
  raised(x, H - 178, 44, 90, 10);
  box(x + 9, H - 134, 26, 1, sheetTone.line);
  for (const [i, sign, f] of [[0, "+", 1.6], [1, "−", 1 / 1.6]]) {
    txt(sign, x + 22, H - 146 + i * 46, 28, sheetTone.ink, "center", 500);
    mapButtons.push([x, H - 178 + i * 45, 44, 45, () => zoomMap(f, ...middle)]);
  }
  raised(x, H - 232, 44, 44, 22);
  ctx.beginPath();
  ctx.arc(x + 22, H - 210, 9, 0, 7);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = sheetTone.blue;
  ctx.stroke();
  dot(x + 22, H - 210, 4.5, sheetTone.blue);
  mapButtons.push([x, H - 232, 44, 44, () => {
    view.zoom = Math.max(view.zoom, 7);
    Object.assign(view, { x: s.x, y: s.y });
    moveView(0, 0);
  }]);
  // Layer switch shows a piece of the other layer.
  const lx = PANEL + 22, ly = H - 104;
  mapButton(lx+96,ly+8,177,42,"Hiiumaa  1:1    [1]",realIsland.enter,{tone:"#124c55",color:"#fff"});
  raised(lx, ly, 82, 82, 12);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(lx + 3, ly + 3, 76, 76, 10);
  ctx.clip();
  if (satellite) ctx.drawImage(bg, 1300, 480, 340, 340, lx + 3, ly + 3, 76, 76);
  else {
    const shade2 = ctx.createLinearGradient(lx, ly, lx + 76, ly + 76);
    for (const [t, c] of [[0, "#1b4152"], [0.35, "#8f8a63"], [0.6, "#33482b"], [1, "#6d7844"]]) shade2.addColorStop(t, c);
    ctx.fillStyle = shade2;
    ctx.fillRect(lx + 3, ly + 3, 76, 76);
  }
  ctx.fillStyle = "rgba(15,25,28,.62)";
  ctx.fillRect(lx + 3, ly + 55, 76, 24);
  ctx.restore();
  txt(satellite ? "Kaart" : "Satelliit", lx + 41, ly + 72, 14, "#fff", "center", 700);
  mapButtons.push([lx, ly, 82, 82, () => (satellite = !satellite)]);
  const step = [0.5, 1, 2, 5, 10].findLast((v) => (v / unitKm) * k < 150) || 0.5, w = (step / unitKm) * k;
  halo("© OpenStreetMapi kaastöölised · ODbL", lx + 98, H - 25, 13, sheetTone.ink, "left");
  halo(String(step).replace(".", ",") + " km", W - 24, H - 40, 14, sheetTone.ink, "right");
  for (const [tone, h] of [["#fff", 6], [sheetTone.ink, 3]]) box(W - 24 - w, H - 32 + (6 - h) / 2, w, h, tone);
}
function mapLabelSize(text, width, size, weight) {
  ctx.font = weight + " " + size + "px " + uiFont;
  const measured = ctx.measureText(text).width;
  return measured > width ? Math.floor(size * width / measured) : size;
}
function mapPanel(H) {
  const pad = 22, w = PANEL - pad * 2;
  raised(0, -20, PANEL, H + 40, 0);
  // Search box.
  raised(pad - 6, 20, w + 12, 50, 25);
  ctx.beginPath();
  ctx.arc(pad + 19, 43, 7, 0, 7);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = sheetTone.soft;
  ctx.stroke();
  line([[pad + 24, 48], [pad + 30, 54]], sheetTone.soft, 2.6);
  const caret = finder.open && Math.floor(performance.now() / 500) % 2 ? "|" : "";
  const query = finder.text || finder.open ? finder.text + caret : "Otsi Hiiumaalt";
  txt(query, pad + 44, 51, mapLabelSize(finder.text + "|", w - 80, 18, 500), finder.text ? sheetTone.ink : sheetTone.soft, "left", 500);
  mapButtons.push([pad - 6, 20, w + 12, 50, () => Object.assign(finder, { open: true, first: 0 })]);
  if (finder.open || finder.text || finder.pick || finder.kind) {
    txt("×", pad + w - 12, 54, 28, sheetTone.soft, "center", 500);
    mapButtons.push([pad + w - 32, 20, 38, 50, () => Object.assign(finder, { open: false, text: "", kind: "", pick: null, first: 0 })]);
  }
  let x = pad - 4;
  for (const [kind, label] of [["Vaatamist", "Vaatamist"], ["Poed", "Poed"], ["Transport", "Transport"], ["Küla", "Külad"], ["Peatus", "Peatused"]]) {
    ctx.font = "600 14px Arial";
    const wide = ctx.measureText(label).width + 17, on = finder.kind === kind;
    mapButton(x, 84, wide, 30, label, () => Object.assign(finder, { kind: on ? "" : kind, open: !on, pick: null, first: 0 }), { size: 14, tone: on ? sheetTone.blue : "#eef1f1", color: on ? "#fff" : sheetTone.ink });
    x += wide + 5;
  }
  const y = 134;
  if (finder.open || (!finder.pick && (finder.text || finder.kind))) return placeList(pad, y, w, H);
  if (finder.pick) placeCard(finder.pick, pad, y, w, H);
  else overview(pad, y, w, H);
  mapButton(pad, H - 58, w, 40, "Tagasi mängu   M", toggleMap, { tone: "#26343a", color: "#fff", r: 10 });
}
function placeList(x, y, w, H) {
  const list = results(), room = Math.floor((H - y - 16) / 62);
  finder.first = Math.max(0, Math.min(finder.first, list.length - room));
  if (!list.length) txt("Sellist kohta ei leidnud.", x, y + 24, 17, sheetTone.soft, "left", 500);
  list.slice(finder.first, finder.first + room).forEach((p, i) => {
    const t = y + i * 62;
    dot(x + 18, t + 26, 16, p.tone);
    if (p.sign) txt(p.sign, x + 18, t + 32, 16, "#fff", "center", 800);
    txt(p.name, x + 48, t + 22, mapLabelSize(p.name, w - 48, 17, 700), sheetTone.ink, "left", 700);
    txt(p.kind + "  ·  " + km(dist(...p.at)), x + 48, t + 42, 14, sheetTone.soft, "left", 500);
    box(x + 48, t + 57, w - 48, 1, sheetTone.line);
    mapButtons.push([x - 8, t, w + 16, 60, () => pickPlace(p)]);
  });
}
function placeCard(p, x, y, w, H) {
  const here = finder.goal === p && (waypoint || drive) && directions();
  // Keep the first turns visible when large HUD text leaves a shorter panel.
  const photoHeight = here ? Math.min(168, Math.max(76, H - 596)) : 168;
  const photo = placePicture(p), crop = photo.height * photoHeight / 168;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, photoHeight, 14);
  ctx.clip();
  ctx.drawImage(photo, 0, (photo.height - crop) / 2, photo.width, crop, x, y, w, photoHeight);
  ctx.restore();
  y += photoHeight;
  txt(p.name, x, y + 36, mapLabelSize(p.name, w, 25, 800), sheetTone.ink, "left", 800);
  txt(p.kind + "  ·  linnulennult " + km(dist(...p.at)), x, y + 60, 15, sheetTone.soft, "left", 500);
  wrapped(p.note, x, y + 86, w, 16);
  y += 124;
  if (craft && finder.goal === p && waypoint) {
    mapButton(x, y, w, 42, "Eemalda sihtkoht", () => { waypoint = finder.goal = null; });
    return;
  }
  if (!here) {
    mapButton(x, y, w, 42, "Juhised", () => routeTo(p), { tone: sheetTone.blue, color: "#fff" });
    return;
  }
  mapButton(x, y, w, 42, "Eemalda sihtkoht", () => {
    waypoint = gps = null;
    route = [];
    finder.goal = null;
  });
  y += 62;
  [["Autoga", 75], ["Rattaga", 18], ["Jalgsi", 5]].forEach(([name, speed], i) => {
    const wide = (w - 16) / 3, a = x + i * (wide + 8);
    box(a, y, wide, 54, i ? "#f3f5f4" : "#e8f0fa", 10);
    txt(name, a + wide / 2, y + 21, 13, sheetTone.soft, "center", 600);
    txt(minutes(here.total, speed), a + wide / 2, y + 43, 17, i ? sheetTone.ink : sheetTone.blue, "center", 800);
  });
  y += 78;
  txt("Teekond " + km(here.total), x, y + 4, 16, sheetTone.ink, "left", 800);
  const room = Math.floor((H - 76 - y - 18) / 42), count = here.steps.length;
  here.first = Math.max(0, Math.min(here.first, count - room));
  if (count > room) txt(`Keri  ${here.first + 1}–${here.first + room} / ${count}`, x + w, y + 4, 14, sheetTone.soft, "right", 600);
  y += 18;
  here.steps.slice(here.first, here.first + room).forEach(([d, text, side], i) => {
    const t = y + i * 42;
    dot(x + 14, t + 19, 13, side ? "#eef1f1" : "#d93025");
    if (side) {
      line([[x + 14 - side * 4, t + 26], [x + 14 - side * 4, t + 17], [x + 14 + side * 6, t + 17]], sheetTone.ink, 2.6);
      line([[x + 14 + side * 2, t + 12], [x + 14 + side * 7, t + 17], [x + 14 + side * 2, t + 22]], sheetTone.ink, 2.6);
    } else dot(x + 14, t + 19, 4.5, "#fff");
    txt(text, x + 40, t + 17, 15, sheetTone.ink, "left", 700);
    txt(km(d) + (side ? " pärast" : ""), x + 40, t + 34, 13, sheetTone.soft, "left", 500);
  });
}
function wrapped(text, x, y, w, size) {
  ctx.font = "500 " + size + "px Arial";
  let row = "", n = 0;
  for (const word of text.split(" ")) {
    if (row && ctx.measureText(row + " " + word).width > w) {
      txt(row, x, y + n++ * size * 1.3, size, sheetTone.ink, "left", 500);
      row = word;
    } else row += (row ? " " : "") + word;
  }
  txt(row, x, y + n * size * 1.3, size, sheetTone.ink, "left", 500);
}
function overview(x, y, w, H) {
  txt("Hiiumaa", x, y + 30, 32, sheetTone.ink, "left", 800, "Georgia");
  txt(s.money + " €", x + w, y + 28, 24, s.money < 0 ? "#c5362b" : "#1d8a55", "right", 800);
  y += 56;
  const lines = taskLines();
  if (lines) {
    box(x, y, w, 66, "#fff6dc", 12);
    txt(lines[0], x + 16, y + 26, 15, "#99701a", "left", 700);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w - 8, 66);
    ctx.clip();
    txt(lines[1], x + 16, y + 49, 17, sheetTone.ink, "left", 700);
    ctx.restore();
    y += 84;
  }
  const rows = [
    ["Lood", s.story + " / " + storyDrives.length], ["Tööotsad", s.jobs], ["Paigad", s.seen.length + " / 10"], ["Erilised kohad", s.spots.length + " / " + sights.length],
    ["Kristallid", (s.gems?.length || 0) + " / " + tokens.length], ["Triivirekord", String(s.drift)], ["Sõidetud", (s.distance * unitKm).toFixed(1).replace(".", ",") + " km"],
  ];
  if (s.best) rows.push(["Sprindi rekord", s.best.toFixed(2).replace(".", ",") + " s"]);
  rows.forEach(([a, b], i) => {
    txt(a, x, y + 18 + i * 29, 16, sheetTone.soft, "left", 500);
    txt(b, x + w, y + 18 + i * 29, 16, sheetTone.ink, "right", 700);
  });
  y += rows.length * 29 + 14;
  box(x, y, w, 1, sheetTone.line);
  if (H - y > 230) ["Klõps   vali koht või märgi siht", "Rull   suumi, lohista", craft ? "M   tagasi juhtima" : "R   sõida ise sihini"].forEach((t, i) => txt(t, x, y + 26 + i * 25, 15, sheetTone.soft, "left", 500));
  mapButton(x, H - 106, w, 38, reset ? "Kindel? Klõpsa veel kord" : "Uus mäng", () => {
    if (reset) {
      reset = false;
      newGame();
      if (prefs.menu) startArrival(); // Not inside newGame: tests and tools reset with it.
    } else {
      reset = true;
      setTimeout(() => (reset = false), 3500);
    }
  }, { tone: "#f1f3f2", color: reset ? "#c5362b" : sheetTone.ink, r: 10, size: 15 });
}
