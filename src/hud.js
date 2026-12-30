// Screen texts, minimap and the island map.
const ui = { dark: "rgba(10,18,22,.72)", solid: "#111c21", cream: "#f6f1e3", soft: "#a9b8b8", gold: "#f2c14e", green: "#6fdca9", red: "#ef6a4c", line: "#b57bff" };
const pinTone = ["#cf2b36", "#d59a2b", "#4f8f5b", "#8a5a3a", "#c96b3b", "#c96b3b", "#2f7fa5", "#2f7fa5", "#c96b3b", "#5c7f3f"];
const pinSign = ["S", "K", "P", "T", "M", "M", "⚓", "⚓", "M", "♣"];
function paintMap() {
  // A topographic map from the same height data as the 3D world.
  const W = 1100, H = 940, art = document.createElement("canvas");
  art.width = W;
  art.height = H;
  const g = art.getContext("2d"), image = g.createImageData(W, H), px = image.data;
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let y = 0, k = 0; y < H; y++)
    for (let x = 0; x < W; x++, k += 4) {
      const z = y - 45, on = z >= 0 && z < 895, shore = on ? sample(shoreGap, x, z) : -70;
      let col;
      if (shore < 0) {
        col = blend([139, 190, 196], [74, 128, 146], smooth(0, 60, -shore));
        if (Math.abs(((-shore + 2) % 14) - 2) < 0.7 && shore > -45) col = blend(col, [190, 220, 220], 0.35);
      } else {
        const slope = ground(x - 2, z) - ground(x + 2, z) + ground(x, z - 2) - ground(x, z + 2);
        col = blend([214, 211, 166], [128, 160, 108], sample(forest, x, z) * 0.9);
        col = blend([233, 218, 172], col, smooth(1, 6, shore));
        const light = 1 - Math.max(-0.22, Math.min(0.22, slope * 0.16)) + (noise(x / 3, z / 3) - 0.5) * 0.05;
        col = col.map((v) => v * light);
      }
      px[k] = col[0];
      px[k + 1] = col[1];
      px[k + 2] = col[2];
      px[k + 3] = 255;
    }
  g.putImageData(image, 0, 0);
  const m = bg.getContext("2d");
  m.setTransform(2, 0, 0, 2, 0, 0);
  m.drawImage(art, 0, 0);
  m.translate(0, 45);
  m.lineJoin = m.lineCap = "round";
  m.strokeStyle = "#6d8f86";
  m.lineWidth = 1.6;
  m.stroke(land);
  for (const [w, tone] of [[9, "#7a6a4c"], [6.2, "#fffaf0"]])
    smoothRoads.forEach((road, i) => {
      m.beginPath();
      for (const p of road) m.lineTo(...p);
      m.strokeStyle = i === 0 && w < 9 ? "#f7d989" : tone;
      m.lineWidth = w + (i === 0 ? 1.4 : 0);
      m.stroke();
    });
  m.textAlign = "center";
  m.font = "italic 600 19px Georgia";
  m.fillStyle = "#e6f3f2";
  m.letterSpacing = "6px";
  m.fillText("VÄINAMERI", 908, 750);
  m.fillText("LÄÄNEMERI", 233, 609);
  m.fillText("SOELA VÄIN", 420, 822);
}
function shade(text, x, y, size, color, align = "left", weight = 800) {
  // Text that stays readable over any scenery without a box behind it.
  ctx.font = weight + " " + size + "px Arial";
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size * 0.17);
  ctx.strokeStyle = "rgba(6,12,15,.68)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function trail(points, width, color) {
  if (points.length > 1) line(points, color, width);
}
function mapMarks(k, turn = 0) {
  // Everything that moves on the map, drawn at the same screen size at any zoom.
  if (gps && !route.length) {
    trail([[s.x, s.y], ...gps.path], 7 / k, "#2b1746");
    trail([[s.x, s.y], ...gps.path], 4.4 / k, ui.line);
  }
  if (route.length) {
    trail([[s.x, s.y], ...route.slice().reverse()], 7 / k, "#5a2415");
    trail([[s.x, s.y], ...route.slice().reverse()], 4.4 / k, "#ff8a57");
  }
  const mark = (x, z, size, tone, sign, dark = ui.solid) =>
    at(x, z, 1 / k, () => {
      dot(0, 0, size + 2.5, "#fffaf0");
      dot(0, 0, size, tone);
      ctx.rotate(turn);
      if (sign) txt(sign, 0, size * 0.38, size * 1.15, dark, "center", 800);
    });
  places.forEach(([x, z], i) => mark(x, z, 9, pinTone[i], pinSign[i], "#fffaf0"));
  if (!s.car) mark(s.carAt[0], s.carAt[1], 7, "#d8303a");
  if (!classicMode) roadside.map(mark);
  sights.forEach((one, i) => mark(one.at[0], one.at[1], 8, one.tone, one.icon, "#fffaf0"));
  for (const [kind, one] of Object.entries(gadgets)) if (!s.arms.includes(kind)) mark(one.at[0], one.at[1], 8, "#2b2f33", "✦", ui.gold);
  for (const r of ramps) mark(r.x, r.z, 5, "#b98545", "");
  mark(...dealer, 8, "#25c8af", "O");
  const start = !drive && giverSpot();
  if (start) mark(start[0], start[1], 10, ui.green, "!");
  const goal = wayGoal();
  if (goal) mark(goal[0], goal[1], 10, drive ? ui.gold : ui.line, drive ? "★" : "");
  const quest = target();
  if (quest >= 0) at(places[quest][0], places[quest][1], 1 / k, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 15 + sin(clock * 4) * 1.5, 0, 7);
    ctx.strokeStyle = ui.gold;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  });
  for (const cop of cops)
    if (cop.on) mark(cop.x, cop.z, 7, Math.floor(clock * 5) % 2 ? "#2f6bff" : "#e0323c");
  if (race) mark(...circuit[race.next], 10, ui.gold);
}
function playerArrow(k, angle) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(1 / k, 1 / k);
  ctx.rotate(angle);
  const arrow = [[0, -14], [10, 11], [0, 6], [-10, 11], [0, -14]];
  line(arrow, ui.solid, 5);
  line(arrow, "#ffffff", 0, true);
  ctx.restore();
}
function taskLines() {
  // The most urgent goal first: race, mission, then the original quest.
  if (race) return ["Heltermaa sprint", "Värav " + race.next + " / 4", "T   Katkesta"];
  if (drive) return [drive.title, drive.steps[drive.step].text, route.length ? "X   Peata sõit" : driveTarget() ? "R   Sõida ise kohale" : "Hoia politseist eemale"];
  if (mission()) return ["Reisipäevik  " + (progress().task + 1) + " / " + total, mission()[2] + ": " + places[target()][2], route.length ? "X   Peata sõit" : nearest() === target() ? "E   Alusta ülesannet" : "R   Sõida ise kohale"];
  const quest = ["Räägi Joonas Telleriga", "Too koolist dünamo", "Otsi üles Pompsud", "Vänta aku täis rattaga", "Vii aku Selverisse", ""][s.stage];
  if (!classicMode && roadside.tracking()) return ["TEEABI", "Peatu suitseva auto kõrval", "G   Välju   •   Hoia E, et parandada"];
  if (quest) return ["Külmikute päästmine", quest, route.length ? "X   Peata sõit" : "R   Sõida ise kohale"];
  if (!classicMode && giverSpot()) return ["Järgmine lugu",storyDrives[s.story].title,"P → 1   Märgi algus kaardile"];
  return null;
}
function clockText(t) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
const mini = { x: 26, w: 282, h: 176 };
function hud() {
  const W = hudWidth, H = hudHeight;
  ctx.setTransform(2880 / W, 0, 0, 1880 / H, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (intro) {
    drawIntro(W, H);
    return;
  }
  if (shopping) return shopHud(W,H);
  // Goal, top left.
  const lines = taskLines();
  if (lines) {
    shade(lines[0], 30, 50, 17, ui.gold);
    shade(lines[1], 30, 82, 26, ui.cream);
    shade(lines[2], 30, 111, 17, ui.soft);
  }
  const left = drive?.left ?? null;
  if (race || left !== null) {
    const t = race ? (performance.now() - race.start) / 1000 : left;
    shade(race ? t.toFixed(2) : clockText(t), W / 2, 62, 40, !race && t < 15 ? ui.red : ui.cream, "center", 900);
  }
  // Money and police stars, top right.
  shade(s.money + " €", W - 30, 56, 34, s.money < 0 ? ui.red : ui.green, "right", 900);
  if (stars) {
    const fade = calm > 0 && Math.floor(clock * 4) % 2;
    for (let i = 0; i < 3; i++)
      shade("★", W - 30 - (2 - i) * 34, 98, 34, i < Math.ceil(stars) ? (fade ? ui.soft : ui.cream) : "rgba(255,255,255,.22)", "right");
  }
  if (!race) {
    shade(classicMode ? "P  telefon    V  tegevused    J  päevik    Tab  klahvid" : "O  rolleripood    P  telefon    M  kaart    Tab  klahvid", W - 30, stars ? 132 : 90, 16, ui.soft, "right");
    shade(islandTime(), W - 30, stars ? 158 : 116, 17, ui.cream, "right");
    if (!classicMode) roadside.hud(W,H);
  }
  // Minimap, bottom left. It turns with the camera.
  const y = H - mini.h - 26, k = s.car ? 0.95 : 1.35;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mini.x, y, mini.w, mini.h, 14);
  ctx.fillStyle = "#4a8092";
  ctx.fill();
  ctx.clip();
  ctx.translate(mini.x + mini.w / 2, y + mini.h * 0.66);
  ctx.scale(k, k);
  ctx.rotate(-camYaw);
  ctx.translate(-s.x, -s.y);
  ctx.drawImage(bg, 0, -45, 1100, 940);
  mapMarks(k, camYaw);
  playerArrow(k, yaw);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(mini.x, y, mini.w, mini.h, 14);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(8,15,18,.85)";
  ctx.stroke();
  // Intersect the true north ray from the rider with the inset map border.
  const nx = -sin(camYaw), ny = -cos(camYaw), riderY = mini.h * 0.66;
  const radius = Math.min((mini.w / 2 - 15) / Math.abs(nx),
    ((ny > 0 ? mini.h - riderY : riderY) - 15) / Math.abs(ny));
  shade("N", mini.x + mini.w / 2 + nx * radius, y + riderY + ny * radius + 5, 15, ui.cream, "center");
  // Quest battery and counters above the minimap.
  if (s.stage === 3 || s.stage === 4) {
    box(mini.x, y - 20, mini.w, 11, "rgba(8,15,18,.8)", 5);
    if (s.power) box(mini.x, y - 20, (mini.w * s.power) / 100, 11, ui.gold, 5);
    shade("Aku " + Math.floor(s.power) + "%", mini.x, y - 30, 17, ui.cream);
  }
  shade("◆ " + (s.gems?.length || 0) + "/" + tokens.length + "    ⚑ " + s.seen.length + "/10", mini.x + mini.w + 18, H - 32, 17, ui.cream);
  if (s.car && ride.points > 60) {
    shade(String(Math.round(ride.points)), W / 2, 118, 46, ui.gold, "center", 900);
    shade("Triiv  ×" + ride.times, W / 2, 146, 19, ui.cream, "center");
  }
  if (s.car || ridingScooter()) {
    if (ridingScooter()) shade(ridingScooter().name, W-30, H-100, 19, ui.gold, "right");
    if (!route.length && velocity < -0.08) shade("R", W - 202, H - 37, 34, ui.gold, "right");
    shade(Math.round((route.length ? routeSpeed() : Math.abs(velocity)) * 3.6), W - 92, H - 34, 58, ui.cream, "right", 900);
    shade("km/h", W - 82, H - 36, 19, ui.soft);
  }
  prompts(W, H);
  drawBubble(W, H);
  if (clock < until || clock < boost) {
    // Subtitles.
    const words = clock < until ? message : "Kiirendus  " + Math.ceil(boost - clock) + " s";
    shade(words, W / 2, H - 46, 25, ui.cream, "center", 700);
  }
  if (banner && clock < banner.until) {
    const t = Math.min(1, (banner.until - clock) * 1.5);
    ctx.globalAlpha = t;
    shade(banner.top, W / 2, H * 0.3, 52, banner.bad ? ui.red : ui.gold, "center", 900);
    shade(banner.low, W / 2, H * 0.3 + 44, 27, ui.cream, "center");
    ctx.globalAlpha = 1;
  }
  if (held > 0.3) shade("Politsei peab su kinni – sõida minema!", W / 2, 118, 24, ui.red, "center");
  drawPhone(W, H);
  drawShop(W, H);
  if (keysOpen) drawKeys(W, H);
}
function prompts(W, H) {
  if (race || phone || shop.open) return;
  const b = nearBeggar(), n = nearest(), found = !s.car && !s.scooter && nearCar(), spot = !drive && giverSpot(), rows = [];
  if (s.car && Math.abs(ride.stuck) > 0.4 && Math.abs(ride.stuck) < 2.4)
    rows.push(ride.stuck > 0 ? ["S", "Tagurda või pööra kõrvale"] : ["W", "Sõida edasi või pööra kõrvale"]);
  if (dist(...dealer)<=5) rows.push(["O", "Kärdla rolleripood"]);
  if (s.foot && s.chosen!=null) rows.push(["L", scooters[s.chosen].name]);
  if (spot && dist(...spot) < storyRange()) rows.push(["N", storyDrives[s.story].title]);
  if (found) rows.push(["G", found.kind === "own" || drive?.steps[drive.step]?.take === found.car.userData.look[1] ? "Istu rooli" : found.car.userData.kit?.bike ? found.car.userData.kit.name + " · võti on ees" : "Võta " + (found.car.userData.kit?.name.toLowerCase() || "auto") + " (politsei!)"]);
  if (inShop() && !s.car) rows.push(["E", "Osta poest"]);
  else if (b) rows.push(["E", "Anna 1 €: " + b.name]);
  else if (n >= 0) rows.push(["E", mission() && n === target() ? "Alusta ülesannet" : n === 3 ? "Vaheta hobust ja ratast" : "Räägi: " + places[n][3]]);
  if (s.foot && !s.car && s.stage === 3) rows.push(["B", "Võta ratas, aku tahab laadimist"]);
  if (n === 0 && !s.car) rows.push(["T", "Heltermaa sprint"]);
  rows.slice(0, 3).forEach(([key, text], i) => {
    ctx.font = "700 20px Arial";
    const w = ctx.measureText(text).width + 62, x = W / 2 - w / 2, y = H - 118 - i * 46;
    box(x, y, w, 38, ui.dark, 10);
    box(x + 6, y + 6, 28, 26, ui.cream, 6);
    txt(key, x + 20, y + 26, 18, ui.solid, "center", 900);
    txt(text, x + 46, y + 26, 20, ui.cream);
  });
}
let keysOpen = false;
function sheet(x, y, w, h) {
  box(x, y, w, h, "rgba(12,21,25,.94)", 18);
}
function drawKeys(W, H) {
  const keyList = [["O / L", "Rolleripood / oma roller"], ["W A S D", "Liigu ja pööra"], ["Shift", "Jookse, vänta või täisgaas"], ["G", "Istu autosse, välju või astu rattalt maha"], ["B", "Ratas, talli järel ka hobune"], ["E", "Räägi või anna raha"], ["N", "Alusta lugu tegelase juures"], ["P", "Telefon ja tööd"], ["J / V", classicMode ? "Reisipäevik / 11 minimängu" : "Tuuni autot / teeabi GPS"], ["M", "Saarekaart"], ["R / X", "Automaatsõit / peata"], ["C / Q", "Vaade / graafika"], ["H / F", "Kell / täisekraan"], ["K", "Hääled sisse või välja"], ["Y", "Ilm • vihm, selge, automaatne"], ["Tühik", "Hüppa, autos käsipidur"], ["I / Z", "Võta relv / lase või löö"]];
  const w = 480, h = 62 + keyList.length * 34, x = W / 2 - w / 2, y = H / 2 - h / 2;
  sheet(x, y, w, h);
  keyList.forEach(([key, text], i) => {
    txt(key, x + 130, y + 52 + i * 34, 19, ui.gold, "right", 800);
    txt(text, x + 156, y + 52 + i * 34, 19, ui.cream, "left", 500);
  });
}

// ---- Full-screen map ----
const view = { zoom: 1, x: 550, y: 425 };
let grab = null;
const PANEL = 330;
function mapFrame() {
  const W = hudWidth, H = hudHeight, fit = Math.min((W - PANEL) / 1100, H / 940), k = fit * view.zoom;
  return { W, H, k, cx: (W - PANEL) / 2, cy: H / 2 };
}
function toLand(px, py) {
  const { k, cx, cy } = mapFrame();
  return [(px - cx) / k + view.x, (py - cy) / k + view.y];
}
// Project names in HUD pixels for both painting and hit testing. Keep them
// clear of nearby pins and never leave an orphaned label at a zoomed edge.
function islandLabels() {
  const { k, cx, cy } = mapFrame();
  const labels = [];
  ctx.save();
  ctx.font = "800 17px Arial";
  places.forEach(([x, z, name], i) => {
    const px = cx + (x - view.x) * k, py = cy + (z - view.y) * k;
    if (px < 0 || px > cx * 2 || py < 0 || py > cy * 2) return;
    const half = ctx.measureText(name).width / 2 + 5;
    const left = i === 1 ? px - half * 0.65 : px;
    const above = [0, 1, 3, 5, 8].includes(i);
    labels.push({
      name, x, z, half,
      sx: Math.max(half, Math.min(2 * cx - half, left)),
      sy: py < 39 ? py + 28 : py > cy * 2 - 39 || above ? py - 28 : py + 28,
    });
  });
  ctx.restore();
  return labels;
}
function mapDestination(px, py) {
  const [x, z] = toLand(px, py), { k } = mapFrame();
  for (const label of islandLabels()) {
    if ((Math.abs(px - label.sx) <= label.half && Math.abs(py - label.sy) <= 11) ||
        Math.hypot(label.x - x, label.z - z) * k < 10)
      return [label.x, label.z];
  }
  return [x, z];
}
function drawIsland() {
  const { W, H, k, cx, cy } = mapFrame();
  updateGps();
  ctx.setTransform(2880 / W, 0, 0, 1880 / H, 0, 0);
  box(0, 0, W, H, "#4a8092");
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W - PANEL, H);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.scale(k, k);
  ctx.translate(-view.x, -view.y);
  ctx.drawImage(bg, 0, -45, 1100, 940);
  mapMarks(k);
  if (view.zoom > 1.7)
    tokens.forEach((m, i) => {
      if (!s.gems?.includes(i)) at(m.position.x, m.position.z, 1 / k, () => dot(0, 0, 4, ui.gold));
    });
  playerArrow(k, yaw);
  ctx.restore();
  for (const { name, sx, sy } of islandLabels()) shade(name, sx, sy + 6, 17, ui.cream, "center");
  // Side panel.
  const x = W - PANEL;
  box(x, 0, PANEL, H, ui.solid);
  txt("Hiiumaa", x + 28, 62, 38, ui.cream, "left", 800, "Georgia");
  txt(s.money + " €", W - 28, 60, 26, s.money < 0 ? ui.red : ui.green, "right", 800);
  const lines = taskLines();
  let y = 112;
  if (lines) {
    txt(lines[0], x + 28, y, 17, ui.gold);
    ctx.font = "700 20px Arial";
    let row = "";
    y += 28;
    for (const word of lines[1].split(" ")) {
      if (row && ctx.measureText(row + " " + word).width > PANEL - 56) {
        txt(row, x + 28, y, 20, ui.cream);
        y += 24;
        row = "";
      }
      row = row ? row + " " + word : word;
    }
    txt(row, x + 28, y, 20, ui.cream);
    y += 48;
  }
  const next = storyDrives[s.story];
  const rows = [
    ["Lood", s.story + " / " + storyDrives.length],
    ["Tööotsad", s.jobs],
    ["Paigad", s.seen.length + " / 10"],
    ["Triivirekord", String(s.drift)],
    ["Erilised kohad", s.spots.length + " / " + sights.length],
    ["Kristallid", (s.gems?.length || 0) + " / " + tokens.length],
    ["Sõidetud", (s.distance * 0.0575).toFixed(1) + " km"],
  ];
  if (s.best) rows.push(["Sprindi rekord", s.best.toFixed(2) + " s"]);
  rows.forEach(([a, b], i) => {
    txt(a, x + 28, y + i * 30, 18, ui.soft, "left", 500);
    txt(b, W - 28, y + i * 30, 18, ui.cream, "right");
  });
  y += rows.length * 30 + 14;
  const legend = [[ui.green, next && !drive ? "Järgmine lugu: " + next.title : "Järgmine lugu"], [ui.gold, "Praegune siht"], ["#d8303a", "Sinu auto"], [ui.line, "Teekond"]];
  legend.forEach(([tone, name], i) => {
    dot(x + 36, y + i * 28 - 5, 7, tone);
    ctx.font = "500 16px Arial";
    ctx.textAlign = "left";
    ctx.fillStyle = ui.cream;
    ctx.fillText(name, x + 54, y + i * 28, PANEL - 72);
  });
  ["Klõps   märgi siht", "Rull   suumi, lohista", "R   sõida ise sihini"].forEach((t, i) => txt(t, x + 28, H - 196 + i * 26, 16, ui.soft, "left", 500));
  box(x + 28, H - 112, PANEL - 56, 38, ui.gold, 9);
  txt("M   Tagasi mängu", x + PANEL / 2, H - 87, 18, ui.solid, "center", 800);
  box(x + 28, H - 64, PANEL - 56, 38, "#26363c", 9);
  txt(reset ? "Kindel? Klõpsa veel kord" : "Uus mäng", x + PANEL / 2, H - 39, 17, reset ? ui.red : ui.cream, "center");
  if (clock < until) shade(message, (W - PANEL) / 2, H - 34, 22, ui.cream, "center");
}
function mapPress(px, py) {
  // Returns true when the side panel handled the click.
  const { W, H } = mapFrame();
  if (px < W - PANEL) return false;
  if (px < W - PANEL + 28 || px > W - 28) return true;
  if (py > H - 112 && py < H - 74) toggleMap();
  else if (py > H - 64 && py < H - 26) {
    if (reset) {
      reset = false;
      newGame();
    } else {
      reset = true;
      setTimeout(() => (reset = false), 3500);
    }
  }
  return true;
}
function newGame() {
  failDrive("");
  clearPolice();
  if (myCar) resetCars();
  selection=0;
  s = state();
  roadside.reset();
  applyHelmet();
  yaw = velocity = boost = 0;
  Object.assign(view, { zoom: 1, x: 550, y: 425 });
  route = [];
  waypoint = gps = null;
  until = 0;
  save();
}
// Use the canvas bounds just as the pointerdown handler in game.html does.
function mapPixels(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) * hudWidth / r.width, (e.clientY - r.top) * hudHeight / r.height];
}
addEventListener("wheel", (e) => {
  if (!mapOpen || !renderer || book.open || shopping || e.target !== canvas) return;
  const [px, py] = mapPixels(e);
  if (px >= hudWidth - PANEL) return;
  e.preventDefault();
  const before = toLand(px, py);
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? hudHeight : 1;
  view.zoom = Math.max(1, Math.min(6, view.zoom * Math.exp(-e.deltaY * unit * 0.0012)));
  const after = toLand(px, py);
  moveView(before[0] - after[0], before[1] - after[1]);
}, { passive: false });
function moveView(dx, dy) {
  view.x = Math.max(0, Math.min(1100, view.x + dx));
  view.y = Math.max(-45, Math.min(895, view.y + dy));
  if (view.zoom === 1) Object.assign(view, { x: 550, y: 425 });
}
addEventListener("pointermove", (e) => {
  if (!grab) return;
  if (!mapOpen || book.open || shopping) { grab = null; return; }
  const r = canvas.getBoundingClientRect();
  const { k } = mapFrame(), dx = ((e.clientX - grab.x) / r.width) * hudWidth, dy = ((e.clientY - grab.y) / r.height) * hudHeight;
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
  if (moved || !mapOpen || book.open || shopping || e.button !== 0) return;
  const [px, py] = mapPixels(e);
  if (px < 0 || px >= hudWidth - PANEL || py < 0 || py >= hudHeight) return;
  setWaypoint(...mapDestination(px, py));
});
