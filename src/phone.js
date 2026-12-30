// The phone: a model in the player's hand and its screen in the corner.
let phoneProp, phoneSlide = 0;
function makePhone() {
  phoneProp = new T.Group();
  model(phoneProp, rounded(0.078, 0.158, 0.011, 0.012), 0x15181c, 0, 0, 0);
  model(phoneProp, cube, new T.MeshBasicMaterial({ color: 0x9fd6e6 }), 0, 0, 0.007, 0.068, 0.142, 0.002);
  hero.userData.limbs[1].fore.add(phoneProp);
  phoneProp.position.set(-0.05, -0.32, -0.02);
  phoneProp.rotation.set(-1.2, 0, 0);
  phoneProp.visible = false;
}
function poseHands(dt) {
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
function phoneApps() {
  const next = storyDrives[s.story];
  const fb = ["0","Facebook","f","#176ae6"];
  const extra = classicMode
    ? [["v", "Tegevused", "▦", "#7a5bd6"], ["j", "Päevik", "✎", "#c4603a"]]
    : [["v", "Teeabi", "⚒", "#e08a2c"], ["j", "Töökoda", "⚙", "#5a6b75"]];
  if (drive) return [["1", "Loobu tööst", "✕", "#c9393f"], ...extra, ["m", "Kaart", "⌖", "#3f8f6a"], fb];
  return [
    ["1", next ? "Lugu " + (s.story + 1) : "Lood tehtud", "★", next ? "#d9a024" : "#4b5a5e"],
    ["2", "Kuller", "▣", "#3a7bd5"], ["3", "Takso", "T", "#e3b91f"], ["4", "Taararing", "♻", "#3f9a57"],
    ["5", "Joonas · Pitsu", "🐾", "#ab6d3b"], ["6", "Joonas · IT", "⌁", "#3778a6"], ["7", "Kalapüük", "⚓", "#267f85"],
    ["8", "Joonas · Aku", "ϟ", "#3c9869"],
    ...extra, ["m", "Kaart", "⌖", "#3f8f6a"], fb,
  ];
}
function phoneFrame() {
  const { w, h } = phoneSize;
  return { w, h, x: hudWidth - w - 36, y: hudHeight - (h + 26) * phoneSlide };
}
function appSpot(i) {
  const { x, y, w } = phoneFrame(), size = 56, gap = (w - 36 - size * 3) / 2;
  return [x + 18 + (i % 3) * (size + gap), y + 196 + Math.floor(i / 3) * 83, size];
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
  txt(time, x + w / 2, y + 98, 56, "#fff", "center", 300);
  txt(rest.join(" · ") || "Hiiumaa", x + w / 2, y + 126, 15, "rgba(255,255,255,.85)", "center", 500);
  // One notification with what matters now.
  const next = storyDrives[s.story];
  const note = drive ? [drive.title, drive.steps[drive.step].text] : next ? [next.offer.split(" • ")[0], next.title + "  ·  " + next.pay + " €"] : ["Hiiumaa", "Kõik lood on läbi"];
  box(x + 14, y + 140, w - 28, 46, "rgba(255,255,255,.24)", 14);
  txt(note[0], x + 28, y + 159, 13, "#fff", "left", 800);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 14, y + 140, w - 42, 46);
  ctx.clip();
  txt(note[1], x + 28, y + 177, 13, "rgba(255,255,255,.9)", "left", 500);
  ctx.restore();
  phoneApps().forEach(([key, name, icon, tone], i) => {
    const [u, v, size] = appSpot(i);
    box(u, v, size, size, tone, 17);
    txt(icon, u + size / 2, v + 38, 28, "#fff", "center", 800);
    box(u + size - 17, v - 6, 22, 21, "#f6f1e3", 7);
    txt(key.toUpperCase(), u + size - 6, v + 10, 14, ui.solid, "center", 900);
    if (key==="0" && s.unread) {
      box(u-7,v-7,22,21,"#dc303c",8);
      txt(String(s.unread),u+4,v+9,13,"white","center",800);
    }
    txt(name, u + size / 2, v + size + 17, 12.5, "#fff", "center", 600);
  });
  box(x + w / 2 - 55, y + h - 14, 110, 5, "rgba(255,255,255,.8)", 3);
  ctx.restore();
}
function phoneClick(px, py) {
  const { x, y, w, h } = phoneFrame();
  if (px < x - 9 || px > x + w + 9 || py < y - 9) return false;
  if (py > y + h - 32) {
    phone = false;
    return true;
  }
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
