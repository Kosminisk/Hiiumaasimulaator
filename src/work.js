// One modal per visit. Pausing keeps the player, traffic and mission clock together.
let workPanel = null;
function openBench(step, solved) {
  if (workPanel) return;
  const panel = document.createElement("dialog");
  panel.id = "job-panel";
  panel.setAttribute("aria-labelledby","job-title");
  panel.innerHTML = `<style>
    #job-panel {padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;background:transparent;color:#fff}
    #job-panel::backdrop {background:#08191ec2;backdrop-filter:blur(4px)}
    #job-panel .workwrap {position:relative;display:grid;place-items:center;min-height:100%;z-index:1}
    #job-panel .workcard {width:min(640px,95vw);background:#102731;border:1px solid #ffffff44;box-shadow:0 20px 70px #0008;border-radius:20px;overflow:hidden}
    #job-panel header {display:flex;align-items:center;justify-content:space-between;padding:14px 18px;font:700 17px system-ui;gap:12px}
    #job-panel small {display:block;color:#81dfc9;font:700 11px system-ui;letter-spacing:2px;margin-bottom:4px}
    #job-panel .exitjob {background:#29434c;color:white;border:1px solid #ffffff44;border-radius:9px;padding:9px;cursor:pointer;white-space:nowrap}
  </style><div class="workwrap"><div class="workcard"><header><div><small></small><div id="job-title"></div></div>
    <button class="exitjob">Sulge · Esc</button></header></div></div>`;
  if (step.shop) panel.prepend(shopRoom());
  panel.querySelector("small").textContent = step.shop ? "KÄRDLA SELVER   /   KASSA 02" : (step.service ? "TEEABI" : drive.title.toUpperCase());
  panel.querySelector("#job-title").textContent = step.text;
  const start = performance.now();
  function leave(success) {
    if (workPanel !== panel) return;
    pausedMillis += performance.now() - start;
    workPanel = null;
    panel.close();
    panel.remove();
    keys = {};
    if (success) solved();
  }
  panel.oncancel = e => { e.preventDefault(); leave(false); };
  panel.querySelector(".exitjob").onclick = () => leave(false);
  const task = makeBenchTask(step, () => leave(true));
  panel.querySelector(".workcard").append(task);
  document.body.append(panel);
  workPanel = panel;
  keys = {};
  releaseMouseLook();
  quiet();
  panel.showModal();
  task.focus({preventScroll:true});
}
function startWork() {
  const job = drive, step = job.steps[job.step];
  if (job.work && !step.fish) return tapRing();
  if (craft || phone || !inMissionVehicle(step) || job.work || route.length || Math.abs(velocity)>=1 ||
      (step.full && job.charge<100)) return;
  // Only the shop and the fishing rod need a closer look. Everything else is done by hand, on the spot.
  if (!step.shop && !step.fish) {
    if (s.car) leaveCar();
    else if (!step.cycle && !s.ride && !s.scooter) s.foot = true;
    job.work = handStart;
    job.walk = 0;
    job.ring = finePlay[step.prop] && { hits: 0, zone: 2 };
    return;
  }
  openBench(step, () => {
    if (drive !== job || job.steps[job.step] !== step) return;
    // Show the catch being reeled onto the 3D quay after a successful strike.
    if (step.fish) { yaw = pi/2; job.work = step.work*.68; return; }
    if (step.say) say(step.say);
    nextStep();
  });
}

// ---- Work by hand: walk up to the object, then kneel or reach for it. Moving away stops it ----
const handStart = 0.001, tallProps = ["terminal", "cafe", "sign", "flag"];
function handWork(dt) {
  const step = drive.steps[drive.step], near = storyProp(), prop = near && dist(near.x, near.z) < 9 && near;
  if (craft || s.car || route.length || Math.abs(velocity) >= 1 || dist(...workSpot(step)) > 9) return (drive.work = 0);
  if (boarding.out && (drive.walk += dt) < 2) return;
  if (s.foot && prop) {
    const dx = prop.x - s.x, dz = prop.z - s.y, gap = Math.hypot(dx, dz), pace = Math.min(2.6 * dt, gap - 0.9);
    const [x, z] = passTrunks(s.x + dx / gap * pace, s.y + dz / gap * pace, 0.25, 0);
    yaw += angleGap(Math.atan2(dx, -dz), yaw) * Math.min(1, dt * 9);
    // shortcut: a straight line, so behind a car or a wall the work is done from there; use the path finder if it shows.
    if (pace > 0.01 && drive.work === handStart && drive.walk < 4 && dryGround(x, z) && !blocked(x, z)) {
      drive.walk += dt;
      [s.x, s.y] = [x, z];
      return;
    }
  }
  // Lighting and tuning wait for the player at each third of the way.
  drive.work = Math.min(drive.work + dt, drive.ring ? step.work * (drive.ring.hits + 0.95) / ringHits : Infinity);
}
// ---- Lamps, radios and batteries: press E when the hand passes the green part of the ring ----
const ringHits = 3, ringWidth = 1.5;
const finePlay = { lamp: "Süüta tuli", radio: "Püüa signaal", battery: "Taba vool" };
const ringHand = () => (clock * 3.4) % (pi * 2);
const ringReady = () => Math.abs(angleGap(ringHand(), drive.ring.zone)) < ringWidth / 2;
function tapRing() {
  const ring = drive.ring, step = drive.steps[drive.step];
  if (!ring || drive.work <= handStart) return;
  const hit = ringReady();
  // A miss costs a hit, or hammering the key would win.
  ring.hits = Math.max(0, ring.hits + (hit ? 1 : -1));
  if (hit) bell();
  ring.zone = (ring.zone + 2.4) % (pi * 2);
  if (hit) drive.work = ring.hits === ringHits ? step.work : Math.max(drive.work, step.work * ring.hits / ringHits);
}
function ringHud(W, H) {
  if (!drive?.ring || drive.work <= handStart) return;
  const x = W / 2 + 190, y = H * 0.6, step = drive.steps[drive.step];
  const arc = (from, to, tone, width) => {
    ctx.beginPath();
    ctx.arc(x, y, 46, from - pi / 2, to - pi / 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = tone;
    ctx.stroke();
  };
  ctx.save();
  arc(0, pi * 2, ui.dark, 16);
  arc(drive.ring.zone - ringWidth / 2, drive.ring.zone + ringWidth / 2, ui.green, 12);
  arc(ringHand() - 0.06, ringHand() + 0.06, ui.gold, 20);
  txt("E", x, y + 8, 26, ui.cream, "center", 700);
  txt(finePlay[step.prop] + "   " + drive.ring.hits + " / " + ringHits, x, y + 86, 18, ui.cream, "center", 700);
  ctx.restore();
}

// ---- Hidden objects: `hide` puts them behind a tree or a building near the mark ----
const workSpot = (step) => drive.spot || spotOf(step.to);
const searchRange = 27;
function hidingPlace([x, z]) {
  const covers = [];
  for (let i = Math.floor((x - 22) / 24); i <= Math.floor((x + 22) / 24); i++)
    for (let j = Math.floor((z - 22) / 24); j <= Math.floor((z + 22) / 24); j++)
      // A spruce or a juniper hides better than a bare trunk.
      for (const t of treeCells.get(i + ":" + j) || []) covers.push([t.x, t.z, trunkRadius(t) + 0.9, t.type % 2 ? 1 : 0]);
  for (const [a, b, w, d] of obstacles) if (Math.hypot(a - x, b - z) < 22) covers.push([a, b, Math.hypot(w, d) + 0.9, 2]);
  let best = null, most = -1;
  for (const [a, b, room, good] of covers) {
    const d = Math.hypot(a - x, b - z), far = d + room;
    if (d < 1 || far < 9 || far > 23) continue;
    const u = x + (a - x) / d * far, v = z + (b - z) / d * far, value = good * 30 + far;
    if (value <= most || !inside(u, v) || !dryGround(u, v) || blocked(u, v) || offRoad(u, v) < 2.5) continue;
    const [p, q] = passTrunks(u, v, 0.5, 0);
    if (Math.hypot(p - u, q - v) > 0.01) continue;
    best = [u, v];
    most = value;
  }
  return best;
}
function searchHint() {
  const d = dist(...drive.spot);
  return "Otsi peidetud eset   •   " + (d > 20 ? "Külm" : d > 13 ? "Leige" : d > 8 ? "Soe" : "Väga soe!");
}
function handsBusy() {
  const step = drive?.steps[drive.step];
  return !!(step?.work && !step.shop && !step.fish && drive.work > handStart && !drive.carry && s.foot && !craft);
}
const kneeling = () => handsBusy() && !tallProps.includes(drive.steps[drive.step].prop);
// ---- `load`: the box goes into the parked car. The player walks it to the boot, or gets in with it. Far from the car it is back at its place ----
const carWaits = () => !s.car && dist(s.carAt[0], s.carAt[1]) < 30;
function carryBox() {
  const [x, z, heading] = s.carAt, back = heroTrafficRoom(myCar)[1] + 0.6, boot = [x - sin(heading) * back, z + cos(heading) * back];
  if (!s.car && (!s.foot || craft || !carWaits())) return (drive.carry = false), (drive.work = 0), false;
  return s.car || (blocked(...boot) ? dist(x, z) < 3.6 : dist(...boot) < 1.3);
}
function poseHands() {
  if (drive?.carry && s.foot) {
    for (const { f, arm, fore } of hero.userData.limbs) {
      arm.rotation.set(0.35, 0, f * 0.16);
      fore.rotation.x = 1.15;
    }
    return;
  }
  if (!handsBusy()) return;
  const low = kneeling();
  hero.userData.limbs.forEach(({ f, arm, fore }) => {
    const beat = sin(clock * 7 + (f > 0 ? 0 : 1.7));
    arm.rotation.set((low ? 1.05 : 1.15) + beat * 0.12, 0, -f * 0.12);
    fore.rotation.x = 0.55 + beat * 0.22;
  });
}
