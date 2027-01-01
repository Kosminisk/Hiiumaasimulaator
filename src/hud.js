// Screen texts and minimap. The full-screen map is in maps.js.
// Colours and lettering follow the settings menu.
const ui = { dark: "rgba(13,28,41,.8)", solid: "#101c29", cream: "#fff9ed", soft: "#c2d1d6", gold: "#ffd66b", peach: "#ff976e", green: "#7be3b1", red: "#ff7a5c", line: "#b57bff" };
const pinTone = ["#cf2b36", "#d59a2b", "#4f8f5b", "#8a5a3a", "#c96b3b", "#c96b3b", "#2f7fa5", "#2f7fa5", "#c96b3b", "#5c7f3f"];
const pinSign = ["S", "K", "P", "T", "M", "M", "⚓", "⚓", "M", "♣"];
function shade(text, x, y, size, color, align = "left", weight = 800) {
  // Text that stays readable over any scenery without a box behind it.
  ctx.font = weight + " " + size + "px " + uiFont;
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size * 0.17);
  ctx.strokeStyle = "rgba(6,12,15,.68)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function keycap(key, x, y, size = 17) {
  // A key drawn like a real one. Returns where the text after it starts.
  ctx.font = "800 " + size + "px " + uiFont;
  const w = Math.max(size * 1.6, ctx.measureText(key).width + size * 0.8), h = size * 1.55;
  box(x, y - h * 0.72 + 2.5, w, h, "rgba(4,10,16,.6)", 6);
  box(x, y - h * 0.72, w, h, ui.cream, 6);
  txt(key, x + w / 2, y, size, ui.solid, "center", 800, uiFont);
  return x + w + size * 0.55;
}
function title(text, x, y, size, align = "left", color = ui.cream) {
  // Heavy slanted heading with the peach full stop of the settings menu.
  ctx.font = "italic 900 " + size + "px " + uiTitle;
  const w = ctx.measureText(text).width, from = align === "center" ? x - w / 2 : x;
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.12;
  ctx.strokeStyle = "rgba(6,14,22,.6)";
  ctx.strokeText(text + ".", from, y);
  ctx.fillStyle = color;
  ctx.fillText(text, from, y);
  ctx.fillStyle = ui.peach;
  ctx.fillText(".", from + w, y);
}
function goalCard([kicker, text, hint]) {
  const key = /^(\S)   (?=\S)/.exec(hint);
  ctx.font = "750 20px " + uiFont;
  const heading = ctx.measureText(text).width;
  ctx.font = "600 14px " + uiFont;
  const detail = Math.max(ctx.measureText(kicker).width, ctx.measureText(hint).width + (key ? 18 : 0));
  const width = Math.max(196, Math.ceil(Math.max(heading, detail)) + 37);
  box(25, 22, width, hint ? 84 : 62, "rgba(13,26,34,.91)", 8);
  box(25, 34, 3, 28, "#83c7b1", 1.5);
  txt(kicker, 42, 44, 13, "#a9e3ce", "left", 700, uiFont);
  txt(text, 42, 68, 20, ui.cream, "left", 750, uiFont);
  if (hint) txt(key ? hint.slice(4) : hint, key ? keycap(key[1], 42, 92, 12) : 42, 92, 14, ui.soft, "left", 600, uiFont);
}
const hudCurrency = new Intl.NumberFormat("et-EE");
function trail(points, width, color) {
  if (points.length > 1) line(points, color, width);
}
// On foot the screen stays clean until the map has something to guide.
function guiding() {
  return !prefs.mapAuto || !!(s.car || s.ride || s.scooter || craft || waypoint || route.length || drive || stars);
}
function miniShown() {
  return prefs.map < 2 && guiding();
}
function drawCompass(W, heading) {
  const place = (bearing) => Math.atan2(sin(bearing - heading), cos(bearing - heading));
  box(W / 2 - 170, 12, 340, 26, "rgba(13,28,41,.62)", 8);
  box(W / 2 - 1, 34, 2, 6, ui.gold);
  ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].forEach((name, i) => {
    const off = place((i * pi) / 4);
    if (Math.abs(off) < 1.35) txt(name, W / 2 + off * 118, 30, i % 2 ? 11 : 15, i % 2 ? ui.soft : ui.cream, "center", 800, uiFont);
  });
  for (const cop of cops) {
    if (!cop.on || dist(cop.x, cop.z) > 250) continue;
    const off = place(Math.atan2(cop.x - s.x, s.y - cop.z));
    box(W / 2 + Math.max(-1.35, Math.min(1.35, off)) * 118 - 7, 38, 14, 5, "#e0323c", 2);
  }
}
function mapMarks(k, turn = 0) {
  // Everything that moves on the map, drawn at the same screen size at any zoom.
  if (gps && !route.length) {
    trail([[s.x, s.y], ...gps.path], 7 / k, "#2b1746");
    // The player's own pin is cyan, the way to a mission is pink.
    trail([[s.x, s.y], ...gps.path], 4.4 / k, waypoint && !drive ? "#46d9d0" : "#ff6fb5");
  }
  if (route.length) {
    const line = rideLine();
    trail(line, 7 / k, "#5a2415");
    trail(line, 4.4 / k, "#ff8a57");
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
  jobMarks(mark);
  for (const one of stations) mark(...one.at, 7, "#1f6f8b", "+", "#fffaf0");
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
  // No dot per officer: the area they are searching flashes around where they last saw the player.
  if (stars > 0) {
    ctx.beginPath();
    ctx.arc(lastSeen.x, lastSeen.z, 85, 0, 7);
    ctx.fillStyle = Math.floor(clock * 3) % 2 ? "rgba(47,107,255,.28)" : "rgba(224,50,60,.28)";
    ctx.fill();
  }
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
    let hint = driveTarget() ? "Järgi kaardil joont" : "Hoia politseist eemale";
    if (craft) hint = craft.kind === "ladder" ? "Tule tornist alla" : craft.air || craft.kind === "chute" ? "Maandu kõigepealt" : inMissionVehicle(step) && !step.work ? "Järgi suunamärki" : "G   Välju kõigepealt";
    else if (step.take && !s.car && nearCar()?.car.userData.look[1] === step.take) hint = "G   Istu rooli";
    else if (drive.carry) hint = "Vii kast auto pakiruumi juurde";
    else if (drive.work && !step.fish && step.work) hint = drive.ring ? "E   Taba rohelist" : "Töö käib…";
    else if (!inMissionVehicle(step)) {
      if (step.foot) hint = "G   Astu maha ja jätka jalgsi";
      else if (step.cycle) hint = s.car ? "G   Välju autost, siis B rattale" : "B   Võta jalgratas";
      else if (s.car || s.scooter) hint = "G   Välju sõidukist";
      else if (nearCar() && (!step.plate || nearCar().car.userData.look[1] === step.plate)) hint = "G   Istu rooli";
      else hint = "Mine auto juurde, seejärel G";
    } else if (atWork()) hint = route.length || Math.abs(velocity) >= 1 ? "Peatu tähise juures" : step.shop ? "E   Ava kassa töölaud" : s.car ? "E   Astu välja ja tee töö ära" : "E   Tee töö ära";
    else if (drive.spot && dist(...driveTarget()) < searchRange) hint = searchHint();
    if (step.speed && s.foot && !craft) hint = "G   Istu autosse, ratas ei jõua nii kiiresti";
    if (step.fish && drive.work) hint = "Näkkas!   •   Kerin sisse…";
    if (step.full && drive.charge < 100 && onBicycle()) hint = "Vänta veel " + Math.ceil((100-drive.charge)*3.3) + " m";
    if (drive.kind === "trial") hint = s.car ? "P → 1   Katkesta" : "G   Istu rooli";
    const status = step.charge ? "   •   Aku " + Math.floor(drive.charge) + "%" : jobStatus();
    return [title + status, step.text, hint];
  }
  if (mission()) return ["Reisipäevik  " + (progress().task + 1) + " / " + total, mission()[2] + ": " + places[target()][2], nearest() === target() ? "E   Alusta ülesannet" : "R   Näita teed"];
  const quest = ["Räägi Joonas Telleriga", "Too koolist dünamo", "Otsi üles Pompsud", "Vänta aku täis rattaga", "Vii aku Selverisse", ""][s.stage];
  if (!classicMode && roadside.tracking()) return ["TEEABI", "Peatu suitseva auto kõrval", "G   Välju   •   E   Paranda mootor"];
  if (quest) return ["Külmikute päästmine", quest, "R   Näita teed"];
  if (!classicMode && giverSpot()) return [roman(chapterOf(s.story)) + " peatükk  •  " + saga[chapterOf(s.story)].title, saga[chapterOf(s.story)].goal, "P → 1   Järgmine: " + storyDrives[s.story].title];
  if (!classicMode && voteOpen()) return ["Viimane otsus", "Mine jalgsi Keskväljakule ja anna oma hääl", "P → 1   Märgi kaardile"];
  return null;
}
function clockText(t) {
  return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
}
// ---- Dashboard: rev counter, gear, speed, fuel and condition, bottom right. ----
const revDial = { r: 92, from: Math.PI * 0.75, sweep: Math.PI * 1.5, art: document.createElement("canvas"), max: -1 };
const dashFont = { gear: "900 40px " + uiFont, speed: "900 60px " + uiFont, unit: "700 15px " + uiFont, row: "700 13px " + uiFont };
function dialFace(max, redline) {
  // Everything that stands still is painted once per kind of engine. max 0 is a plain scale without numbers.
  const g = revDial.art.getContext("2d"), { r, from, sweep } = revDial;
  revDial.max = max;
  revDial.art.width = revDial.art.height = 520;
  g.setTransform(2.4, 0, 0, 2.4, 260, 260);
  const arc = (a, b, radius, width, color) => {
    g.beginPath();
    g.arc(0, 0, radius, from + sweep * a, from + sweep * b);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };
  g.beginPath();
  g.arc(0, 0, r + 12, 0, 7);
  g.fillStyle = ui.dark;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = "rgba(255,249,237,.55)";
  g.stroke();
  arc(0, 1, r - 4, 8, "rgba(255,255,255,.14)");
  if (max) arc(redline / max, 1, r + 4, 6, ui.red);
  const ticks = max ? max / 500 : 10;
  g.font = dashFont.row;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i <= ticks; i++) {
    const a = from + (sweep * i) / ticks, big = i % 2 === 0, red = max && i * 500 >= redline;
    g.beginPath();
    g.moveTo(Math.cos(a) * (r - 9), Math.sin(a) * (r - 9));
    g.lineTo(Math.cos(a) * (r - (big ? 17 : 13)), Math.sin(a) * (r - (big ? 17 : 13)));
    g.lineWidth = big ? 2.5 : 1.5;
    g.strokeStyle = red ? ui.red : ui.soft;
    g.stroke();
    g.fillStyle = red ? ui.red : ui.cream;
    if (max && big) g.fillText(i / 2, Math.cos(a) * (r - 26), Math.sin(a) * (r - 26));
  }
}
function dashShown() {
  return (s.car || ridingScooter()) && !craft && !s.jail && phoneSlide < 0.02;
}
function dashBar(label, y, share, low) {
  ctx.textAlign = "left";
  ctx.fillStyle = low ? ui.red : ui.soft;
  ctx.fillText(label, -234, y + 4);
  box(-154, y - 3, 108, 7, "rgba(255,255,255,.16)", 3);
  if (share > 0.01) box(-154, y - 3, 108 * share, 7, low ? ui.red : ui.cream, 3);
}
function drawDash(W, H) {
  if (!dashShown()) return;
  const scooter = ridingScooter(), spec = !scooter && carSpec(), speed = route.length ? routeSpeed() : Math.abs(velocity);
  // share: how far round the rev counter is. gear: "" for a scooter, which has no gears.
  let max = 0, share, gear;
  if (spec) {
    max = Math.ceil((spec.redline + 600) / 1000) * 1000;
    share = roadRevs(scooter, spec, speed) / max;
    gear = telemetry.gear;
    if (route.length) for (gear = 1; gear < spec.gears && gearSpeeds(spec)[gear - 1] <= speed * 1.4; ) gear++;
    if (outOfFuel() || (speed < 0.5 && (route.length || !telemetry.throttle))) gear = "N";
  } else {
    share = roadRevs(scooter, spec, speed);
    gear = scooter ? "" : speed < 0.5 ? "N" : Math.floor(speed / 10) + 1;
  }
  if (!route.length && velocity < (spec ? -0.1 : -0.08)) gear = "R";
  if (revDial.max !== max) dialFace(max, spec ? spec.redline : 0);
  share = Math.max(0, Math.min(1, share));
  const { r, from, sweep } = revDial, angle = from + sweep * share, hot = spec && share * max >= spec.redline * 0.95;
  ctx.save();
  // A tall phone screen shrinks everything, so the dashboard is drawn larger there.
  ctx.translate(W, H);
  ctx.scale(H > W ? 1.7 : 1, H > W ? 1.7 : 1);
  ctx.translate(-130, -178);
  ctx.drawImage(revDial.art, -260 / 2.4, -260 / 2.4, 520 / 2.4, 520 / 2.4);
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, from, angle);
  ctx.lineWidth = 8;
  ctx.strokeStyle = hot ? ui.red : ui.peach;
  ctx.stroke();
  const c = Math.cos(angle), n = Math.sin(angle);
  ctx.beginPath();
  ctx.moveTo(c * (r - 18), n * (r - 18));
  ctx.lineTo(c * (r + 8), n * (r + 8));
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.strokeStyle = ui.cream;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = dashFont.gear;
  ctx.fillStyle = gear === "R" ? ui.red : ui.gold;
  ctx.fillText(gear, 0, -20);
  ctx.font = dashFont.speed;
  ctx.fillStyle = ui.cream;
  ctx.fillText(Math.round(speed * 3.6), 0, 37);
  ctx.font = dashFont.unit;
  ctx.fillStyle = ui.soft;
  ctx.fillText("km/h", 0, 60);
  ctx.translate(130, 178);
  // Fuel and condition. A shop scooter has neither, a parked two-wheeler only takes damage.
  const damage = scooter ? 0 : carDamage();
  if (spec || damage) {
    box(-244, -66, 208, spec ? 52 : 28, ui.dark, 8);
    ctx.font = dashFont.row;
    if (spec) {
      const fuel = fuelLeft() / carClass().tank;
      dashBar("Kütus", -28, fuel, fuel <= 0.12);
    }
    dashBar(damage ? "Auto " + (100 - damage) + "%" : "Auto korras", -52, 1 - damage / 100, damage >= 70);
    if (damage) keycap("9", -280, -48, 15);
  }
  if (scooter) shade(scooter.name, -130, -296, 18, ui.gold, "center");
  ctx.restore();
}
const mini = { x: 26, w: 282, h: 176 };
function hud() {
  const W = hudWidth, H = hudHeight;
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (intro) {
    drawIntro(W, H);
    return;
  }
  if (shopping) return shopHud(W,H);
  if (keysOpen) return drawKeys(W, H);
  // Binoculars cover everything but their own keys.
  if (craft?.scope && !phone) {
    drawScope(W, H);
    return prompts(W, H);
  }
  // Goal, top left.
  const lines = s.jail ? null : taskLines();
  if (lines) {
    goalCard(lines);
  }
  ringHud(W, H);
  if (atWork()) {
    box(31, 132, 245, 7, ui.dark, 3);
    if (drive.work) box(31, 132, 245 * drive.work / drive.steps[drive.step].work, 6, ui.gold, 3);
  }
  jobHud(W);
  const left = drive?.left ?? null;
  if (race || left !== null) {
    const t = race ? (performance.now() - race.start) / 1000 : left;
    shade(race ? t.toFixed(2) : clockText(t), W / 2, 62, 40, !race && t < 15 ? ui.red : ui.cream, "center", 900);
  }
  // Money and police stars, top right.
  const showClock = !race && !s.jail;
  box(W - 198, 22, 172, showClock ? 63 : 38, "rgba(13,26,34,.88)", 8);
  txt(hudCurrency.format(s.money) + " €", W - 39, 49, 23, s.money < 0 ? ui.red : ui.cream, "right", 750, uiFont);
  if (showClock) txt(islandTime(), W - 39, 72, 13, ui.soft, "right", 650, uiFont);
  if (stars) {
    const fade = calm > 0 && Math.floor(clock * 4) % 2;
    for (let i = 0; i < 3; i++)
      shade("★", W - 34 - (2 - i) * 24, 111, 23, i < Math.ceil(stars) ? (fade ? ui.soft : ui.gold) : "rgba(255,255,255,.22)", "right");
  }
  if (!race && !s.jail) {
    // Every key is listed for the first minute, afterwards only the way to the list.
    const keys = prefs.tips === 2 ? [] : !prefs.tips ? [["Tab", "klahvid"]] :
      [["P", "telefon"], ["M", "kaart"], ["Tab", "klahvid"], ["Esc", isMouseLookLocked() ? "vabasta hiir" : "seaded"]];
    const keysY = stars ? 137 : 108;
    let right = W - 30;
    for (const [key, name] of keys.reverse()) {
      ctx.font = "700 15px " + uiFont;
      const w = ctx.measureText(name).width;
      ctx.font = "800 13px " + uiFont;
      const cap = Math.max(20.8, ctx.measureText(key).width + 10.4) + 7.15;
      shade(name, right, keysY, 15, ui.soft, "right", 700);
      keycap(key, right - w - cap, keysY, 13);
      right -= w + cap + 16;
    }
    if (!classicMode) roadside.hud(W,H, prefs.tips !== 2);
    if (!window.chrome?.webview && clock < 15 && !isMouseLookLocked() && lookInputMode() && !(banner && clock < banner.until)) {
      const hint = mouseLookFallback || typeof canvas.requestPointerLock !== "function" ?
        "Ringivaatamine  ·  Parem hiir" : "Ringivaatamine  ·  F2";
      shade(hint, W - 30, H - 19, 13, ui.soft, "right", 600);
    }
  }
  // On foot, align the map with the camera-relative movement controls.
  const miniYaw = camYaw + (onOwnFeet() && useOrbitView() ? orbitLook.azimuth : 0);
  const shown = miniShown(), y = H - (shown ? mini.h : 0) - 26, k = craft ? 0.62 : s.car ? 0.95 : 1.35;
  if (prefs.compass && guiding()) drawCompass(W, miniYaw);
  if (shown) {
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
    drawSheet(ctx, bg);
    roadLines(ctx, k, false, 0.6);
    mapMarks(k, miniYaw);
    playerArrow(k, yaw);
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(mini.x, y, mini.w, mini.h, 14);
    const hour = islandHour();
    if (hour < 6 || hour > 21) {
      ctx.fillStyle = "rgba(8,14,44,.38)";
      ctx.fill();
    }
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(13,28,41,.8)";
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ui.cream;
    ctx.stroke();
    // Intersect the true north ray from the rider with the inset map border.
    const nx = -sin(miniYaw), ny = -cos(miniYaw), riderY = mini.h * 0.66;
    const radius = Math.min((mini.w / 2 - 15) / Math.abs(nx),
      ((ny > 0 ? mini.h - riderY : riderY) - 15) / Math.abs(ny));
    shade("N", mini.x + mini.w / 2 + nx * radius, y + riderY + ny * radius + 5, 15, ui.cream, "center");
  }
  // Quest battery and counters above the minimap.
  if (s.stage === 3 || s.stage === 4) {
    box(mini.x, y - 20, mini.w, 11, "rgba(8,15,18,.8)", 5);
    if (s.power) box(mini.x, y - 20, (mini.w * s.power) / 100, 11, ui.gold, 5);
    shade("Aku " + Math.floor(s.power) + "%", mini.x, y - 30, 17, ui.cream);
  }
  if (prefs.counters) shade("◆ " + (s.gems?.length || 0) + "/" + tokens.length + "    ⚑ " + s.seen.length + "/10", shown ? mini.x + mini.w + 18 : mini.x, H - 32, 17, ui.cream);
  if (s.car && ride.points > 60) {
    shade(String(Math.round(ride.points)), W / 2, 118, 46, ui.gold, "center", 900);
    shade("Triiv  ×" + ride.times, W / 2, 146, 19, ui.cream, "center");
  }
  drawDash(W, H);
  wildlife.hud(W,H);
  drawCraft(W, H);
  if (!s.jail) prompts(W, H);
  drawJail(W, H);
  drawBubble(W, H);
  if (clock < until || clock < boost) {
    // Subtitles.
    const words = clock < until ? message : "Kiirendus  " + Math.ceil(boost - clock) + " s";
    ctx.font = "700 25px " + uiFont;
    // Beside the dashboard the line has less room. On a tall screen it goes above it instead.
    const dash = dashShown(), side = craft ? mini.x + mini.w + 12 : dash && H <= W ? 330 : 0;
    const scale = side ? Math.min(1, Math.max(0.6, (W - 2 * side) / ctx.measureText(words).width)) : 1;
    shade(words, W / 2, H - (craft ? 56 : dash ? (H > W ? 540 : 60) : 46), 25 * scale, ui.cream, "center", 700);
  }
  if (banner && clock < banner.until) {
    const t = Math.min(1, (banner.until - clock) * 1.5);
    ctx.globalAlpha = t;
    title(banner.top.replace(/[.!]$/, ""), W / 2, H * 0.3, 58, "center", banner.bad ? ui.red : ui.cream);
    shade(banner.low, W / 2, H * 0.3 + 46, 26, ui.gold, "center", 700);
    ctx.globalAlpha = 1;
  }
  if (stars) {
    const leads = [seenAs.plate && ["AUTO", !(s.car && myCar.userData.look[1] === seenAs.plate)], ["RIIDED", s.outfit !== seenAs.outfit]].filter(Boolean);
    leads.forEach(([name, broken], i) => shade(broken ? name + " ✓" : name, W - 120 - (leads.length - 1 - i) * 74, 108, 12, broken ? ui.green : ui.soft, "right", 800));
  }
  if (stars && lastSeen.hidden && calm > 0.5) shade("Sind ei nähta  •  püsi peidus " + Math.ceil(escapeTime() - calm) + " s", W / 2, 118, 22, ui.gold, "center");
  if (ride.tip > 0.35) shade("Liiga järsk kalle – lase pöördest lahti!", W / 2, 150, 24, ui.gold, "center");
  if (held > 0.3) shade("Politsei peab su kinni – sõida minema!", W / 2, 118, 24, ui.red, "center");
  drawPhone(W, H);
  drawShop(W, H);
  drawAid();
}
function prompts(W, H) {
  if (craft && !race && !phone) return promptRows(craftRows(), W, H);
  if (race || phone || shop.open || aid.open || atWork()) return;
  const b = nearBeggar(), n = nearest(), found = !s.car && !s.scooter && nearCar(), spot = !drive && giverSpot(), rows = [];
  if (s.car && Math.abs(ride.stuck) > 0.4 && Math.abs(ride.stuck) < 2.4)
    rows.push(ride.stuck > 0 ? [drivingLabel("reverse"), "Tagurda või pööra kõrvale"] : [drivingLabel("accelerate"), "Sõida edasi või pööra kõrvale"]);
  if (glsRecovery.left || canGlsRecover()) rows.push(["5", glsRecovery.left ? "Lülita taastumisrežiim välja" : "Taastumisrežiim"]);
  if (!classicMode && s.car && !myCar.userData.kit?.bike && inGarageBay())
    rows.push(["J", inGarage() ? "Töökoda • osad, veljed ja värv" : "Sõida garaaži sisse, et tuunida"]);
  if (s.car && carSpec() && atPump() && fuelLeft() < carClass().tank - 1) rows.push(["9", "Tangi"]);
  else if (s.car && carSpec() && (outOfFuel() || carDamage() === 100)) rows.push(["9", "Teeabi"]);
  else if (s.car && inGarageBay() && carDamage()) rows.push(["9", "Remont • " + repairPrice() + " €"]);
  if (activityPrompt()) rows.push(["E", activityPrompt()]);
  if (jobPrompt()) rows.push(["E", jobPrompt()]);
  if (nearDealerDoor()) rows.push(["E", salon.wanted ? "Sulge uks" : "Ava autopoe uks"]);
  else if (nearDesk()) rows.push(["E", "Autode müügilett"]);
  else if (!shopping && !race && !s.jail && !s.car && dist(...dealer) <= 5) rows.push(["O", "Kärdla rolleripood"]);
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
  if (!s.car && dist(...places[0]) < 16) rows.push(["T", "Heltermaa sprint"]);
  promptRows(rows, W, H);
}
function promptRows(rows, W, H) {
  rows.slice(0, 3).forEach(([key, text], i) => {
    // Beside the hero on foot, in the middle of the road when driving.
    ctx.font = "700 19px " + uiFont;
    const w = ctx.measureText(text).width + 62;
    promptRow(key, text, onOwnFeet() ? W / 2 + 84 : W / 2 - w / 2, H - 118 - i * 45, w, !i);
  });
}
function promptRow(key, text, x, y, w, first = true) {
  box(x, y, w, 38, ui.dark, 6);
  if (first) box(x, y, 4, 38, ui.peach, 2);
  txt(text, keycap(key, x + 11, y + 25, 17), y + 25.5, 19, ui.cream, "left", 700, uiFont);
}
let keysOpen = false;
function sheet(x, y, w, h) {
  box(x, y, w, h, "rgba(13,28,41,.95)", 12);
  box(x, y + 18, 4, h - 36, ui.peach, 2);
}
function drawKeys(W, H) {
  const groups = [
    ["Liikumine", [movementLabel("walk"), "Liigu jalgsi"], [movementLabel("car"), "Juhi autot"], [bindingLabel(prefs.bindings.walk.sprint), "Jookse"], [bindingLabel(prefs.bindings.walk.jump), "Hüppa"], [bindingLabel(prefs.bindings.car.handbrake), "Käsipidur"], ["⇧", "Drift rooliga"], [bindingLabel(prefs.bindings.walk.crouch), "Hoia kükitamiseks"], ["G", "Auto, lennuk või paat"], ["B", "Ratas, talli järel ka hobune"], ["R", "Sõida ise sihini"], ["X", "Peata automaatsõit"]],
    ["Tegevused", ["E", "Räägi või anna raha"], ["N", "Alusta lugu tegelase juures"], ["P", "Telefon ja tööd"], ["M", "Saarekaart"], ["J", classicMode ? "Reisipäevik" : "Pompsude garaaž"], ["V", classicMode ? "11 minimängu" : "Teeabi GPS"], ["I", "Võta relv"], ["Z", "Lase või löö"], ["8", "Samaaria riidepood"], ["Ä", "Autopoe GPS"], ["O", "Kärdla rolleripood"], ["L", "Oma roller"], ["9", "Teeabi: kütus, puksiir, remont"]],
    ["Vaade ja mäng", ["F1", "Esimene / kolmas isik"], ["F2", "Vaba hiirevaade"], ["Parem hiir", "Hoia ja vaata ringi"], ["C", "Kaamera kaugus"], ["Q", "Graafika"], ["F", "Täisekraan"], ["H", "Kell"], ["K", "Hääled sisse või välja"], ["Y", "Ilm"], ["Esc", "Vabasta hiir või ava seaded"]],
  ];
  box(0, 0, W, H, "rgba(8,21,32,.86)");
  const x = W * 0.055, gap = (W - 2 * x) / 3, row = Math.min(44, (H - 330) / 12);
  title("KLAHVID", x, 128, 74);
  groups.forEach(([name, ...keys], i) => {
    const left = x + i * gap;
    txt(name, left, 196, 21, ui.gold, "left", 700, uiFont);
    box(left, 210, gap - 44, 2, "rgba(213,250,255,.28)");
    box(left, 209, 64, 4, ui.peach, 2);
    keys.forEach(([key, text], j) => {
      const y = 250 + j * row;
      keycap(key, left, y, 16);
      txt(text, left + Math.min(118, gap * 0.3), y, Math.min(18, gap * 0.047), ui.cream, "left", 600, uiFont);
    });
  });
  txt("Sulge", keycap("Tab", x, H - 42, 16), H - 42, 18, ui.soft, "left", 600, uiFont);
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
  Object.assign(view, { zoom: 1, ...sheetCentre });
  route = [];
  waypoint = gps = null;
  until = 0;
  save();
}
