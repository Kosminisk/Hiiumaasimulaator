// Screen texts and minimap. The full-screen map is in maps.js.
const ui = { dark: "rgba(10,18,22,.72)", solid: "#111c21", cream: "#f6f1e3", soft: "#a9b8b8", gold: "#f2c14e", green: "#6fdca9", red: "#ef6a4c", line: "#b57bff" };
const pinTone = ["#cf2b36", "#d59a2b", "#4f8f5b", "#8a5a3a", "#c96b3b", "#c96b3b", "#2f7fa5", "#2f7fa5", "#c96b3b", "#5c7f3f"];
const pinSign = ["S", "K", "P", "T", "M", "M", "⚓", "⚓", "M", "♣"];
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
  for (const end of roadEnds) if (end.closed) mark(end.x,end.z,7,"#c43428","−","#fff");
  for (const r of ramps) mark(r.x, r.z, 5, "#b98545", "");
  mark(...clothingStop, 8, "#c95287", "8");
  mark(...dealer, 8, "#25c8af", "O");
  craftMarks(mark);
  mark(...jailhouse, 8, "#4b5960", "V", "#fffaf0");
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
  const job = craftLines();
  if (job) return job;
  if (race) return ["Heltermaa sprint", "Värav " + race.next + " / 4", "T   Katkesta"];
  if (drive) {
    const step = drive.steps[drive.step];
    const title = drive.kind === "story" ? (s.story + 1) + "/" + storyDrives.length + "  •  " + drive.title : drive.title;
    let hint = route.length ? "X   Peata sõit" : driveTarget() ? "R   Sõida kohale" : "Hoia politseist eemale";
    if (craft) hint = craft.kind === "ladder" ? "Tule tornist alla" : craft.air || craft.kind === "chute" ? "Maandu kõigepealt" : inMissionVehicle(step) && !step.work ? "Järgi suunamärki" : "G   Välju kõigepealt";
    else if (step.take && !s.car && nearCar()?.car.userData.look[1] === step.take) hint = "G   Istu rooli";
    else if (!inMissionVehicle(step)) {
      if (step.foot) hint = "G   Astu maha ja jätka jalgsi";
      else if (step.cycle) hint = s.car ? "G   Välju autost, siis B rattale" : "B   Võta jalgratas";
      else if (s.car || s.scooter) hint = "G   Välju sõidukist";
      else if (nearCar() && (!step.plate || nearCar().car.userData.look[1] === step.plate)) hint = "G   Istu rooli";
      else hint = route.length ? "X   Peata sõit" : "R   Mine auto juurde, seejärel G";
    } else if (atWork()) hint = route.length || Math.abs(velocity) >= 1 ? "Peatu tähise juures" : step.shop ? "E   Ava kassa töölaud" : "E   Alusta tegevust";
    if (step.speed && s.foot && !craft) hint = "B   Võta ratas, hoia Shift ja W";
    if (step.fish && drive.work) hint = "Näkkas!   •   Kerin sisse…";
    if (step.full && drive.charge < 100 && onBicycle()) hint = "Vänta veel " + Math.ceil((100-drive.charge)*3.3) + " m";
    const status = step.charge ? "   •   Aku " + Math.floor(drive.charge) + "%" : "";
    return [title + status, step.text, hint];
  }
  if (mission()) return ["Reisipäevik  " + (progress().task + 1) + " / " + total, mission()[2] + ": " + places[target()][2], route.length ? "X   Peata sõit" : nearest() === target() ? "E   Alusta ülesannet" : "R   Sõida ise kohale"];
  const quest = ["Räägi Joonas Telleriga", "Too koolist dünamo", "Otsi üles Pompsud", "Vänta aku täis rattaga", "Vii aku Selverisse", ""][s.stage];
  if (!classicMode && roadside.tracking()) return ["TEEABI", "Peatu suitseva auto kõrval", "G   Välju   •   E   Paranda mootor"];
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
  // Binoculars cover everything but their own keys.
  if (craft?.scope && !phone && !keysOpen) {
    drawScope(W, H);
    return prompts(W, H);
  }
  // Goal, top left.
  const lines = s.jail ? null : taskLines();
  if (lines) {
    shade(lines[0], 30, 50, 17, ui.gold);
    shade(lines[1], 30, 82, 26, ui.cream);
    shade(lines[2], 30, 111, 17, ui.soft);
  }
  if (atWork()) {
    box(30, 124, 245, 6, ui.dark, 3);
    if (drive.work) box(30, 124, 245 * drive.work / drive.steps[drive.step].work, 6, ui.gold, 3);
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
  if (!race && !s.jail) {
    const escape = isMouseLookLocked() ? "Esc  vabasta hiir" : "Esc  seaded";
    const shortcuts = craft ? "P  telefon    M  kaart" : classicMode ?
      "P  telefon    V  tegevused    J  päevik" : "F1  vaade    P  telefon    M  kaart";
    shade(shortcuts + "    Tab  klahvid    " + escape, W - 30, stars ? 132 : 90, 16, ui.soft, "right");
    shade(islandTime(), W - 30, stars ? 158 : 116, 17, ui.cream, "right");
    if (!classicMode) roadside.hud(W,H);
    if (!isMouseLookLocked() && lookInputMode()) {
      const hint = mouseLookFallback || typeof canvas.requestPointerLock !== "function" ?
        "Ringivaatamiseks hoia paremat hiirenuppu ja lohista" :
        "Vaba hiirevaade  ·  Klõpsa mängupildi keskele või vajuta F2";
      shade(hint, W / 2, H * .24, 17, ui.cream, "center", 700);
    }
  }
  // On foot, align the map with the camera-relative movement controls.
  const miniYaw = camYaw + (onOwnFeet() && useOrbitView() ? orbitLook.azimuth : 0);
  const y = H - mini.h - 26, k = craft ? 0.62 : s.car ? 0.95 : 1.35;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mini.x, y, mini.w, mini.h, 14);
  ctx.fillStyle = "#82bcd8";
  ctx.fill();
  ctx.clip();
  ctx.translate(mini.x + mini.w / 2, y + mini.h * 0.66);
  ctx.scale(k, k);
  ctx.rotate(-miniYaw);
  ctx.translate(-s.x, -s.y);
  ctx.drawImage(bg, 0, -45, 1100, 940);
  mapMarks(k, miniYaw);
  playerArrow(k, yaw);
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(mini.x, y, mini.w, mini.h, 14);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(8,15,18,.85)";
  ctx.stroke();
  // Intersect the true north ray from the rider with the inset map border.
  const nx = -sin(miniYaw), ny = -cos(miniYaw), riderY = mini.h * 0.66;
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
  wildlife.hud(W,H);
  drawCraft(W, H);
  if (!s.jail) prompts(W, H);
  drawJail(W, H);
  drawBubble(W, H);
  if (clock < until || clock < boost) {
    // Subtitles.
    const words = clock < until ? message : "Kiirendus  " + Math.ceil(boost - clock) + " s";
    ctx.font = "700 25px Arial";
    const scale = craft ? Math.min(1, (W - 2 * (mini.x + mini.w + 12)) / ctx.measureText(words).width) : 1;
    shade(words, W / 2, H - (craft ? 56 : 46), 25 * scale, ui.cream, "center", 700);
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
  if (craft && !race && !phone) return promptRows(craftRows(), W, H);
  if (race || phone || shop.open || atWork()) return;
  const b = nearBeggar(), n = nearest(), found = !s.car && !s.scooter && nearCar(), spot = !drive && giverSpot(), rows = [];
  if (s.car && Math.abs(ride.stuck) > 0.4 && Math.abs(ride.stuck) < 2.4)
    rows.push(ride.stuck > 0 ? ["S", "Tagurda või pööra kõrvale"] : ["W", "Sõida edasi või pööra kõrvale"]);
  if (!classicMode && s.car && !myCar.userData.kit?.bike && inGarageBay() && (s.tune || 0) < 4)
    rows.push(["J", "Tuuni mootorit • 30 €"]);
  if (nearBMW()) rows.push(["Ä", "Kärdla autopood"], ["O", "Kärdla rolleripood"]);
  if (s.foot && s.chosen!=null) rows.push(["L", scooters[s.chosen].name]);
  if (spot && dist(...spot) < storyRange()) rows.push(["N", storyDrives[s.story].title]);
  const ship = nearCraft();
  if (nearLadder() && !found) rows.push(["G", "Roni tuletorni otsa"]);
  if (ship && !found) rows.push(["G", ship.kind === "plane" ? "Istu lennukisse" : "Mine paati"]);
  if (found) rows.push(["G", found.kind === "own" || ownedAuto(found.car) || drive?.steps[drive.step]?.take === found.car.userData.look[1] ? "Istu rooli" : found.car.userData.kit?.bike ? found.car.userData.kit.name + " · võti on ees" : "Võta " + (found.car.userData.kit?.name.toLowerCase() || "auto") + " (politsei!)"]);
  if (nearWardrobe() && !drive && !stars) rows.push(["E", "Samaaria • Proovi riideid"]);
  else if (inShop() && !s.car) rows.push(["E", "Osta poest"]);
  else if (b) rows.push(["E", "Anna 1 €: " + b.name]);
  else if (n >= 0) rows.push(["E", mission() && n === target() ? "Alusta ülesannet" : n === 3 ? "Vaheta hobust ja ratast" : "Räägi: " + places[n][3]]);
  if (s.foot && !s.car && s.stage === 3) rows.push(["B", "Võta ratas, aku tahab laadimist"]);
  if (n === 0 && !s.car) rows.push(["T", "Heltermaa sprint"]);
  promptRows(rows, W, H);
}
function promptRows(rows, W, H) {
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
  const keyList = [["Ä", "Kärdla autopood"], ["F1", "Esimene / kolmas isik"], ["F2", "Vaba hiirevaade sisse / välja"], ["Parem hiir", "Hoia ja lohista ringivaatamiseks"], ["U", "Hoia kükitamiseks"], ["8", "Samaaria riidepood"], ["O / L", "Rolleripood / oma roller"], ["W A S D", "Liigu ja pööra"], ["Shift", "Jookse, vänta või täisgaas"], ["G", "Auto, lennuk või paat • sisse ja välja"], ["B", "Ratas, talli järel ka hobune"], ["E", "Räägi või anna raha"], ["N", "Alusta lugu tegelase juures"], ["P", "Telefon ja tööd"], ["J / V", classicMode ? "Reisipäevik / 11 minimängu" : "Pompsude garaaž / teeabi GPS"], ["M", "Saarekaart"], ["R / X", "Automaatsõit / peata"], ["Esc", "Vabasta hiir või ava seaded"], ["C / Q", "Vaade / graafika"], ["H / F", "Kell / täisekraan"], ["K", "Hääled sisse või välja"], ["Y", "Ilm • vihm, selge, automaatne"], ["Tühik", "Hüppa, autos käsipidur"], ["I / Z", "Võta relv / lase või löö"]];
  const row = Math.min(34, (H - 84) / keyList.length);
  const w = 520, h = 62 + keyList.length * row, x = W / 2 - w / 2, y = H / 2 - h / 2;
  sheet(x, y, w, h);
  keyList.forEach(([key, text], i) => {
    txt(key, x + 130, y + 52 + i * row, 19, ui.gold, "right", 800);
    txt(text, x + 156, y + 52 + i * row, 19, ui.cream, "left", 500);
  });
}

function newGame() {
  if (craft) {
    if (errand) endErrand("");
    if (craft.obj) sendHome(craft);
    landHero(s.x, s.y);
  }
  failDrive("");
  clearPolice();
  if (myCar) resetCars();
  selection=0;
  s = state();
  if (liida) liida.next = liida.speed = liida.chat = 0;
  if (renderer) wearOutfit();
  restorePrison();
  finder.pick = finder.goal = null;
  roadside.reset();
  applyHelmet();
  yaw = velocity = boost = 0;
  Object.assign(view, { zoom: 1, x: 550, y: 425 });
  route = [];
  waypoint = gps = null;
  until = 0;
  save();
}
