// The phone: a model in the player's hand and its screen in the corner.
let phoneProp, phoneSlide = 0, phoneWallet = false;
function togglePhone() {
  phone = !phone;
  phoneWallet = false;
}
function makePhone() {
  phoneProp = new T.Group();
  model(phoneProp, rounded(0.078, 0.158, 0.011, 0.012), 0x15181c, 0, 0, 0);
  model(phoneProp, cube, new T.MeshBasicMaterial({ color: 0x9fd6e6 }), 0, 0, 0.007, 0.068, 0.142, 0.002);
  hero.userData.limbs[1].fore.add(phoneProp);
  phoneProp.position.set(-0.05, -0.32, -0.02);
  phoneProp.rotation.set(-1.2, 0, 0);
  phoneProp.visible = false;
}
function posePhoneHands(dt) {
  // Runs after animateHero: lift the phone or aim the gadget.
  phoneSlide += ((phone ? 1 : 0) - phoneSlide) * Math.min(1, dt * 9);
  phoneProp.visible = s.foot && !s.car && phoneSlide > 0.1;
  const { arm, fore } = hero.userData.limbs[1];
  if (phoneProp.visible) {
    arm.rotation.x += (0.55 - arm.rotation.x) * phoneSlide;
    fore.rotation.x += (1.65 - fore.rotation.x) * phoneSlide;
  } else if (clock - punchAt < 0.34) {
    const t = sin(((clock - punchAt) / 0.34) * pi), { arm: a, fore: b } = hero.userData.limbs[punchSide];
    a.rotation.x = 0.5 + t * 1.05;
    b.rotation.x = 1.9 * (1 - t);
  } else if (armed) {
    arm.rotation.x = 1.45;
    fore.rotation.x = 0.1;
  }
}
const phoneSize = { w: 300, h: 560 };
// App icons on a 24 by 24 grid. A leading "+" means filled, the rest are outlines.
const appIcons = {
  star: "+M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z",
  box: "M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9M7.7 5.3l8.5 4.5",
  taxi: "M4 17v-4l2-5h12l2 5v4zM4 13h16M9.5 8V5h5v3M6 17v2.5M18 17v2.5M7.3 15h1.4M15.3 15h1.4",
  bottle: "M10 3h4M10.5 3v5L8 11v10h8V11l-2.5-3V3M8 14h8",
  paw: "+M12 12c3 0 5.5 3 5.5 5.6 0 3-3 2.6-5.5 2.6s-5.5.4-5.5-2.6C6.5 15 9 12 12 12zM5 9a2 2.5 0 1 0 .01 0zM9.3 4a2 2.5 0 1 0 .01 0zM14.7 4a2 2.5 0 1 0 .01 0zM19 9a2 2.5 0 1 0 .01 0z",
  screen: "M3 5h18v11H3zM9 20h6M12 16v4M7 11l2.5-2.5L12 11l4-3.5",
  fish: "M3 12c3-5 9-6 13-1l5-4v10l-5-4c-4 5-10 4-13-1zM7.5 11.5h.01",
  bolt: "+M13.5 2 4.5 13.5h6L9.5 22l10-12.5h-6.5z",
  spanner: "M14.5 6.5a4.5 4.5 0 0 1 5.8-3l-2.8 2.8.4 2 2 .4 1.3-1.3a4.5 4.5 0 0 1-6 4.8L7 20.5 3.5 17l8.3-8.2",
  cog: "M12 8.5a3.5 3.5 0 1 0 .01 0zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1",
  pin: "M12 21.5c-5-6-7-8.5-7-11.5a7 7 0 0 1 14 0c0 3-2 5.5-7 11.5zM12 7.5a2.5 2.5 0 1 0 .01 0z",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  pen: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5 17.5 10",
  cross: "M5.5 5.5l13 13M18.5 5.5l-13 13",
  flag: "M5 21V4M5 4h13l-3 4 3 4H5",
  mobile: "M7 3h10v18H7zM10 6h4M11 18h2",
  wallet: "M4 7V5l13-2v4M3 7h18v13H3zM21 11h-7v5h7M16.5 13.5h.01",
  condition: "M3 8h4l2-3h7l2 3h3v9h-3l-2 2H8l-2-2H3zM8 11h7",
  fuel: "M5 19V5h9v14M3 19h13M6 11h7M14 12h2l2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3",
};
const iconPaths = {};
function drawIcon(name, x, y, size) {
  const data = appIcons[name], path = iconPaths[name] ||= new Path2D(data.replace(/^\+/, ""));
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.lineCap = ctx.lineJoin = "round";
  if (data[0] === "+") ctx.fill(path);
  else ctx.stroke(path);
  ctx.restore();
}
function phoneApps() {
  if (ringUntil) return [["1", "Vasta", "mobile", "#3f9a57"], ["2", "Keeldu", "cross", "#c9393f"]];
  const next = nextStoryPlan();
  const fb = ["0","Facebook","f","#176ae6"];
  const extra = classicMode
    ? [["v", "Tegevused", "grid", "#7a5bd6"], ["j", "Päevik", "pen", "#c4603a"]]
    : [["v", "Teeabi", "spanner", "#e08a2c"], ["j", "Töökoda", "cog", "#5a6b75"]];
  if (drive) return [["1", "Loobu tööst", "cross", "#c9393f"], ...extra, ["m", "Kaart", "pin", "#3f8f6a"], fb];
  if (tracksPage) return trackApps();
  return [
    ["1", next ? next.steps[s.checkpoint]?.checkpoint ? "Jätka lugu" : "Lugu " + (s.story + 1) : voteOpen() ? "Hääletus" : "Lood tehtud", "star", next || voteOpen() ? "#d9a024" : "#4b5a5e"],
    ["2", "Kuller", "box", "#3a7bd5"], ["3", "Takso", "taxi", "#e3b91f"], ["4", "Taararing", "bottle", "#3f9a57"],
    ["5", "Joonas · Pitsu", "paw", "#ab6d3b"], ["6", "Joonas · IT", "screen", "#3778a6"], ["7", "Kalapüük", "fish", "#267f85"],
    ["8", "Joonas · Aku", "bolt", "#3c9869"], ["9", "Rajad", "flag", "#c9573a"],
    ...extra, ["m", "Kaart", "pin", "#3f8f6a"], fb, ["u", "Postiring", "✉", "#227776"], ["h", "Küttepuud", "box", "#905526"],
  ];
}
function phoneFrame() {
  const { w, h } = phoneSize;
  return { w, h, x: hudWidth - w - 36, y: hudHeight - (h + 26) * phoneSlide };
}
function appSpot(i) {
  // A fifth row of apps needs smaller tiles.
  const { x, y, w } = phoneFrame(), tight = phoneApps().length > 12, size = tight ? 42 : 56, gap = (w - 36 - size * 3) / 2;
  return [x + 18 + (i % 3) * (size + gap), y + (tight ? 195 : 200) + Math.floor(i / 3) * (tight ? 71 : 86), size];
}
function drawPhone(W, H) {
  if (phoneSlide < 0.02) return;
  const { x, y, w, h } = phoneFrame();
  // Case, side button and glass.
  box(x - 9, y - 9, w + 18, h + 18, "#2a2e33", 46);
  box(x - 6, y - 6, w + 12, h + 12, "#08090b", 43);
  box(x + w + 8, y + 130, 4, 64, "#3b4046", 2);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 37);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  for (const [at, tone] of [[0, "#e9a26b"], [0.36, "#c9728a"], [0.62, "#4c5f8c"], [1, "#14263c"]]) sky.addColorStop(at, tone);
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(12,28,40,.55)";
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  for (let i = 0; i <= 30; i++) ctx.lineTo(x + (w * i) / 30, y + h * 0.66 + sin(i * 0.6) * 9 - (i % 2 ? 15 : 0));
  ctx.lineTo(x + w, y + h);
  ctx.fill();
  const [time, ...rest] = islandTime().split(" · ");
  txt(time, x + 30, y + 27, 14, "#fff", "left", 700);
  box(x + w / 2 - 42, y + 12, 84, 22, "#050607", 11);
  for (let i = 0; i < 4; i++) box(x + w - 76 + i * 6, y + 24 - i * 3, 4, 4 + i * 3, "#fff", 1);
  box(x + w - 46, y + 15, 24, 12, "rgba(255,255,255,.35)", 3);
  box(x + w - 45, y + 16, 17, 10, "#fff", 2);
  if (phoneWallet) {
    drawWallet(x, y, w, h);
    ctx.restore();
    return;
  }
  txt(rest.join(" · ") || "Hiiumaa", x + 24, y + 64, 15, "#fff", "left", 600);
  box(x + 14, y + 82, w - 28, 48, "#173d48", 12);
  drawIcon("wallet", x + 39, y + 106, 23);
  txt("Rahakott", x + 58, y + 111, 18, "#fff", "left", 700);
  keycap("R", x + w - 48, y + 110, 12);
  // One notification with what matters now.
  const next = nextStoryPlan();
  const note = ringUntil ? ["Saabuv kõne", caller() + " helistab"] : drive ? [drive.title, drive.steps[drive.step].text] : next ? [next.offer.split(" • ")[0], next.title + "  ·  " + next.pay + " €"]
    : voteOpen() ? ["Hääletus", "Mine jalgsi Keskväljakule"] : ["Hiiumaa", "Kõik lood on läbi"];
  box(x + 14, y + 140, w - 28, 46, "rgba(255,255,255,.24)", 14);
  txt(note[0], x + 28, y + 159, 13, "#fff", "left", 800);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 14, y + 140, w - 42, 46);
  ctx.clip();
  txt(note[1], x + 28, y + 177, 13, "rgba(255,255,255,.9)", "left", 500);
  ctx.restore();
  box(x + w - 34, y + 135, 20, 19, "#fff9ed", 6);
  txt("N", x + w - 24, y + 149.5, 13, ui.solid, "center", 900);
  phoneApps().forEach(([key, name, icon, tone], i) => {
    const [u, v, size] = appSpot(i);
    box(u, v, size, size, tone, 17);
    const shine = ctx.createLinearGradient(0, v, 0, v + size);
    shine.addColorStop(0, "rgba(255,255,255,.24)");
    shine.addColorStop(1, "rgba(0,0,0,.14)");
    box(u, v, size, size, shine, 17);
    if (appIcons[icon]) drawIcon(icon, u + size / 2, v + size / 2, size * 0.55);
    else txt(icon, u + size / 2, v + size * 0.72, size * 0.64, "#fff", "center", 800);
    box(u + size - 15, v - 5, 20, 19, "#fff9ed", 6);
    txt(key.toUpperCase(), u + size - 5, v + 9.5, 13, ui.solid, "center", 900);
    if (key==="0" && s.unread) {
      box(u-7,v-7,22,21,"#dc303c",8);
      txt(String(s.unread),u+4,v+9,13,"white","center",800);
    }
    txt(name, u + size / 2, v + size + (size < 56 ? 14 : 17), 12.5, "#fff", "center", 600);
  });
  box(x + w / 2 - 55, y + h - 14, 110, 5, "rgba(255,255,255,.8)", 3);
  ctx.restore();
}
const balanceFormat = new Intl.NumberFormat("et-EE");
function savedSavings(value) {
  return Number.isInteger(value) && value >= 0 && value <= 1e6 ? value : 0;
}
function transferSavings(deposit) {
  if (s.purse != null) return say("Säästude muutmiseks lülita arendajarežiim välja.");
  const amount = Math.min(100, deposit ? s.money : s.savings, 1e6 - (deposit ? s.savings : s.money));
  if (amount <= 0) return say(deposit ? "Hoiule panemiseks pole vaba raha." : "Väljavõtt pole praegu võimalik.");
  s.money += deposit ? -amount : amount;
  s.savings += deposit ? amount : -amount;
  save();
}
function drawWallet(x, y, w, h) {
  box(x, y + 44, w, h - 44, "#0e2531");
  txt("‹ Tagasi", x + 23, y + 77, 15, "#a9e3ce", "left", 700);
  txt("Rahakott", x + 23, y + 130, 31, "#f2fbf8", "left", 750);
  box(x + 18, y + 156, w - 36, 132, "#173d48", 17);
  drawIcon("wallet", x + w - 48, y + 190, 25);
  txt("Kasutatav raha", x + 36, y + 196, 16, "#c8e5e3", "left", 650);
  const balance = s.purse ?? s.money, amount = balanceFormat.format(balance) + " €";
  const size = amount.length > 10 ? 28 : 35;
  txt(amount, x + 36, y + 252, size, balance < 0 ? "#ffc2ab" : "#f2fbf8", "left", 800);
  txt("Säästud", x + 25, y + 323, 17, "#c8e5e3", "left", 650);
  txt(balanceFormat.format(s.savings) + " €", x + 25, y + 362, 27, "#f2fbf8", "left", 800);
  txt("Trahvid sääste ei vähenda", x + 25, y + 387, 14, "#c8e5e3", "left", 600);
  for (const [i, label] of ["1  Pane hoiule kuni 100 €", "2  Võta välja kuni 100 €"].entries()) {
    const row = y + 410 + i * 47;
    box(x + 18, row, w - 36, 40, s.purse == null ? "#225260" : "#25404b", 9);
    txt(label, x + 29, row + 26, 15, "#f2fbf8", "left", 700);
  }
  if (s.purse != null) txt("Arendajarežiim · " + balanceFormat.format(s.money) + " €", x + 25, y + 530, 14, "#c8e5e3", "left", 650);
  box(x + w / 2 - 48, y + h - 14, 96, 4, "#aacdce", 2);
}
function phoneClick(px, py) {
  const { x, y, w, h } = phoneFrame();
  if (px < x - 9 || px > x + w + 9 || py < y - 9) return false;
  if (py > y + h - 32) {
    phone = false;
    return true;
  }
  if (phoneWallet) {
    if (py < y + 91 && px < x + 112) phoneWallet = false;
    else if (px >= x + 18 && px <= x + w - 18) {
      if (py >= y + 410 && py <= y + 450) transferSavings(true);
      else if (py >= y + 457 && py <= y + 497) transferSavings(false);
    }
    return true;
  }
  if (py >= y + 82 && py <= y + 130) return phoneKey("r");
  if (py > y + 134 && py < y + 188) return phoneKey("n");
  const at = phoneApps().findIndex((_, i) => {
    const [u, v, size] = appSpot(i);
    return px > u - 8 && px < u + size + 8 && py > v - 8 && py < v + size + 22;
  });
  const key = phoneApps()[at]?.[0];
  if (key === "m") toggleMap();
  else if (key === "v" || key === "j") {
    phone = false;
    if (!classicMode) islandKey(key);
    else if (key === "v") activities();
    else journal();
  } else if (key) phoneKey(key);
  return true;
}

// A story mission with `call` opens by phone. Nothing here is saved: after a reload it rings again.
// ringUntil: when the ringing call is given up. callTalk: the story whose call is being talked through.
let ringUntil = 0, ringDue = 0, ringBeat = 0, ringStory = null, callTalk = null;
const caller = () => storyDrives[s.story].offer.split(" • ")[0];
const canCall = () => !!renderer && !!storyDrives[s.story]?.call && !drive && !race && !craft && !stars && !s.jail && !intro;
function updateCall() {
  if (ringStory !== s.story) {
    ringStory = s.story;
    ringUntil = 0;
    callTalk = null;
    ringDue = clock + 8;
  }
  if (callTalk !== null) {
    // The mission and its clock start only after the last line.
    if (!canCall()) {
      callTalk = null;
      ringDue = clock + 30;
      if (!drive) sagaQueue = []; // A new job has already queued its own lines.
    } else if (!sagaQueue.length && clock >= until && !voiceNow) {
      callTalk = null;
      startDrive(storyDrives[s.story], "story");
      // The offer was just heard on the phone.
      hushVoice();
      if (drive) say(drive.steps[drive.step].text);
    }
  // Beside the giver N starts the talk face to face, so no call.
  } else if (!canCall() || mapOpen || shop.open || aid.open || dist(...giverSpot()) < storyRange()) ringUntil = 0;
  else if (ringUntil) {
    if (clock > ringUntil) endCall("Vastamata kõne", 60);
    else if (clock >= ringBeat) {
      ringBeat = clock + 2.4;
      ringTone();
    }
  } else if (clock >= ringDue && clock >= until && !sagaQueue.length && !voiceNow) {
    ringUntil = clock + 16;
    ringBeat = clock;
  }
}
function endCall(why, wait) {
  ringUntil = 0;
  ringDue = clock + wait;
  say(why + "  •  P → 1 helistab tagasi");
}
function answerCall() {
  ringUntil = 0;
  phone = false;
  callTalk = s.story;
  until = 0;
  hushVoice();
  sagaSay(sagaLines(storyDrives[s.story]), 0);
}
function ringTone() {
  try {
    if (!startAudio()) return;
    const tone = audioCtx.createOscillator(), gain = audioCtx.createGain(), t = audioCtx.currentTime;
    for (let i = 0; i < 18; i++) tone.frequency.setValueAtTime(i % 2 ? 1320 : 1050, t + i * 0.05);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.setTargetAtTime(0, t + 0.8, 0.03);
    tone.connect(gain).connect(audioGroups.effects);
    tone.start(t);
    tone.stop(t + 1);
  } catch {}
}
