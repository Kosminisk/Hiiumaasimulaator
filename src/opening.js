// Startup film. The normal frame loop never runs while this is on screen.
const openingLength = 20;
let openingKey = null, openingActive = false, openingTime = 0, openingLast = null, openingSkipped = false;
let openingFade = null, openingView, openingActors, openingSound, openingSoundTried = false, openingSimple = false;
const openingCuts = [1.65, 6.1, 9.2, 10.35, 11.5, 12.65, 13.8, 15, 16.25];
const openingLerp = (a, b, t) => a + (b - a) * t;
const openingEase = (t) => t * t * (3 - 2 * t);

function beginOpening() {
  openingActive = prefs.opening;
}
function skipOpening(e) {
  if (!openingActive) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.type === "keydown") openingKey = e.key;
  if (openingSkipped) return;
  openingSkipped = true;
  stopOpeningSound();
}
addEventListener("keydown", skipOpening, true);
addEventListener("pointerdown", skipOpening, true);

function openingFrame(ms) {
  if (!openingActive) return false;
  if (openingSkipped) {
    // At startup game time is still zero, including if skipped before the first frame.
    pausedMillis = ms;
    openingActive = false;
    openingFade = ms;
    if (openingActors) {
      scene.remove(openingActors.stage);
      openingActors.paint?.dispose();
      openingActors = null;
    }
    return false;
  }
  if (openingLast !== null) openingTime = Math.min(openingLength, openingTime + Math.min(.09, (ms - openingLast) / 1000));
  openingLast = ms;
  try {
    paintOpening(openingTime);
  } catch (error) {
    // A renderer or graphics-driver failure must not trap the player at startup.
    console.warn("Avaintro 3D-vaade pole saadaval:", error);
    openingSimple = true;
    if (openingActors) openingActors.stage.visible = false;
    paintOpening(openingTime);
  }
  if (!openingSoundTried && !document.hidden && openingTime < openingLength &&
      (audioEnabled || navigator.userActivation?.hasBeenActive)) {
    openingSoundTried = true;
    startOpeningSound(openingTime);
  }
  return true;
}
function drawOpeningFade(ms) {
  if (openingFade === null) return;
  const amount = 1 - openingEase(Math.min(1, (ms - openingFade) / 440));
  if (amount <= 0) { openingFade = null; return; }
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = `rgba(5,9,13,${amount})`;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.restore();
}

// Clone render objects only. Never pose a live actor or call a game update.
function openingClone(source, map = new Map(), recolour) {
  // The detailed version of a figure is enough.
  if (source.isLOD) return openingClone(source.levels[0].object, map, recolour);
  const whole = !map.size, local = source.isMesh ? new T[source.isSkinnedMesh ? "SkinnedMesh" : "Mesh"](source.geometry, recolour ? recolour(source.material) : source.material) : new T.Group();
  local.name = source.name;
  local.position.copy(source.position);
  local.quaternion.copy(source.quaternion);
  local.scale.copy(source.scale);
  local.visible = source.visible;
  local.castShadow = source.castShadow;
  local.receiveShadow = source.receiveShadow;
  map.set(source, local);
  for (const child of source.children) local.add(openingClone(child, map, recolour));
  if (whole) rebindFigures(map);
  return local;
}
function buildOpeningActors() {
  const stage = new T.Group(), carSource = parked.find(o => o.userData.look?.[1] === "318 BMW") || myCar;
  const carMap = new Map();
  let paint;
  const car = openingClone(carSource, carMap, m => {
    if (Array.isArray(m) || m.color?.getHex() !== carSource.userData.look[0]) return m;
    if (!paint) { paint = m.clone(); paint.color.setHex(0xb82537); }
    return paint;
  });
  const wheelClones = carSource.userData.wheels.map(w => carMap.get(w.wheel));
  const planeSource = crafts.find(o => o.kind === "plane"), boatSource = crafts.find(o => o.kind === "boat");
  const planeMap = new Map(), plane = openingClone(planeSource.obj, planeMap), boat = openingClone(boatSource.obj);
  const prop = planeMap.get(planeSource.obj.userData.prop), horseMap = new Map(), horse = openingClone(mount, horseMap);
  const horseLegs = legs.flatMap(([node, f]) => horseMap.has(node) ? [[horseMap.get(node), f]] : []);
  const deerSource = scene.getObjectByName("Metsareivi metskits"), deer = openingClone(deerSource);
  const deerHome = deerSource.getWorldPosition(new T.Vector3()), deerAngle = deerSource.rotation.y;
  const gullClones = gulls.slice(0, 5).map(g => {
    const map = new Map(), bird = openingClone(g, map);
    return { bird, left: map.get(g.userData.left), right: map.get(g.userData.right) };
  });
  const neighbours = [0, 2].map(n => {
    const real = beggars[n].body, map = new Map(), g = openingClone(real.g, map);
    const limbs = real.limbs.map(({ f, leg, shin, arm, fore }) =>
      ({ f, leg: map.get(leg), shin: map.get(shin), arm: map.get(arm), fore: map.get(fore) }));
    return { g, frame: map.get(real.frame), head: map.get(real.head), limbs, real, rest: beggars[n].rest };
  });
  const actors = [car, plane, boat, horse, deer, ...neighbours.map(o => o.g), ...gullClones.map(o => o.bird)];
  stage.add(...actors);
  scene.add(stage);
  return { stage, actors, car, wheelClones, plane, planeSource, prop, boat, boatSource, horse, horseLegs, deer, deerHome, deerAngle, neighbours, gullClones, paint };
}
function openingShot(t) {
  const a = openingActors ??= buildOpeningActors();
  const view = openingView ??= new T.PerspectiveCamera(54, 1, .12, 1550);
  view.aspect = innerWidth / Math.max(1, innerHeight);
  view.fov = 54;
  a.actors.forEach(o => o.visible = false);
  const aim = (x, y, z, ax, ay, az) => {
    view.position.set(x, Math.max(y, ground(x, z) + .4), z);
    view.lookAt(ax, ay, az);
  };
  const n = openingCuts.findIndex(cut => t < cut) - 1;
  let scope = null, dawn = false, rave = false;
  if (t < 6.1) {
    const q = openingEase((t - 1.65) / 4.45);
    dawn = true;
    aim(tower.x - 42 + 35 * q, 2.4 + q * 2.2, tower.z - 140 + 104 * q, tower.x, tower.base + 7, tower.z);
    a.gullClones.forEach(({ bird, left, right }, i) => {
      const ph = t * 1.6 + i * .72;
      bird.visible = true;
      bird.position.set(tower.x - 22 + i * 7 + sin(ph) * 2, 8 + i * .75 + sin(ph * 1.4) * .65, tower.z - 73 + (t - 1.65) * 7 + i * 4);
      bird.rotation.y = .3 + i * .12;
      left.rotation.z = right.rotation.z = sin(ph * 4) * .48;
    });
  } else if (t < 9.2) {
    const q = (t - 6.1) / 3.1, path = smoothRoads[7];
    const travel = 4 + q * 30, [x, z, dx, dz] = along(path, travel);
    a.car.visible = true;
    // The parked original faces south, which its copy can store as a roll of half a turn.
    a.car.rotation.set(0, 0, 0, "YXZ");
    placeCar(a.car, x, z, Math.atan2(dx, -dz));
    a.wheelClones.forEach(w => w.rotation.x = -travel / .31);
    aim(x - dx * 3 - dz * 5, a.car.position.y + 1.7, z - dz * 3 + dx * 5, x + dx * 2, a.car.position.y + .7, z + dz * 2);
  } else if (t < 10.35) {
    const q = (t - 9.2) / 1.15, [px, pz] = worldAt(119, 322), x = px + q * 32, z = pz + q * 8, y = 16 + q * 2;
    a.plane.visible = true;
    a.plane.position.set(x, y, z);
    a.plane.rotation.set(.02, -1.82, -.12);
    if (a.prop) a.prop.rotation.z = t * 31;
    aim(x - 9, y - 4, z + 14, x + 7, y, z + 3);
  } else if (t < 11.5) {
    const q = (t - 10.35) / 1.15, [x0, z0, h] = a.boatSource.start, x = x0 + sin(h) * (4 + q * 9), z = z0 - cos(h) * (4 + q * 9);
    a.boat.visible = true;
    a.boat.position.set(x, SEA + .09 * sin(t * 11), z);
    a.boat.rotation.set(.03, -h, sin(t * 7) * .04);
    aim(x - 7, SEA + 3.05, z + 8, x, SEA + .65, z);
  } else if (t < 12.65) {
    const home = a.deerHome, q = (t - 11.5) / 1.15;
    rave = true;
    a.deer.visible = true;
    a.deer.position.copy(home);
    a.deer.position.y += .18 * Math.max(0, sin(t * 22));
    a.deer.rotation.set(.045 * sin(t * 13), a.deerAngle + .32 * sin(t * 11), .1 * sin(t * 18));
    aim(home.x - 3 + 1.7 * q, home.y + 1.5, home.z + 4.7, home.x, home.y + .5, home.z);
  } else if (t < 13.8) {
    const q = (t - 12.65) / 1.15, [hx, hz] = worldAt(770, 554), x = hx + q * 6, z = hz + q * 2.5;
    a.horse.visible = true;
    a.horse.position.set(x, ground(x, z) + .06 * sin(t * 20), z);
    a.horse.rotation.y = -1.9;
    a.horseLegs.forEach(([joint, f]) => joint.rotation.x = .27 * sin(t * 14 + f * pi / 2));
    aim(x - 4, ground(x, z) + 2.8, z + 6, x, ground(x, z) + 1.1, z);
  } else if (t < 15) {
    const q = (t - 13.8) / 1.2;
    a.neighbours.forEach(o => {
      o.g.visible = true;
      o.g.rotation.y = o.rest.face;
      setPose(o, movePose(o.rest.loop, q * 1.05));
    });
    const [v, u] = a.neighbours.map(o => o.g.position), x = (v.x + u.x) / 2, z = (v.z + u.z) / 2, y = ground(x, z);
    aim(x - 3.5 + 2.2 * q, y + 1.85, z + 6.5, x, y + .85, z);
  } else if (t < 16.25) {
    const q = (t - 15) / 1.25, heading = -.32 + .3 * q;
    scope = { aim: heading, zoom: 16 - 4 * q };
    view.fov = scope.zoom;
    view.position.set(tower.x, tower.base + tower.top + 1.64, tower.z - 2.2);
    view.rotation.set(-.055, -heading, 0, "YXZ");
  } else {
    const q = openingEase(Math.min(1, (t - 16.25) / 3.75));
    const eye = worldAt(184 - 62 * q, 415 + 88 * q), at = worldAt(318 + 200 * q, 335);
    aim(eye[0], 40 + 210 * q, eye[1], at[0], 6, at[1]);
  }
  view.updateProjectionMatrix();
  renderOpeningWorld(view, dawn, rave, t);
  return { scope, n };
}

function renderOpeningWorld(view, dawn, rave, t) {
  const { sky, sun } = scene.userData, fog = scene.fog, uniforms = sky?.material?.uniforms;
  const saved = { sky: sky?.position.clone(), fog: fog.color.clone(), density: fog.density,
    sun: sun.color.clone(), intensity: sun.intensity, at: sun.position.clone(), to: sun.target.position.clone(),
    waterClock: windTime.value, viewer: viewer.value.clone(), lod: lodCentre.value.clone(),
    target: renderer.getRenderTarget() };
  const skyValues = ["daylight", "sunset", "overcast", "moonPower"].map(k => uniforms?.[k]?.value);
  const actors = [avatar, myCar, ...aSceneExtras()].filter(Boolean), visibility = actors.map(o => o.visible);
  try {
    actors.forEach(o => o.visible = false);
    sky?.position.copy(view.position);
    ["daylight", "sunset", "overcast", "moonPower"].forEach((k, i) => {
      if (uniforms?.[k]) uniforms[k].value = [rave ? .18 : dawn ? .62 : 1, dawn ? .82 : .09, .04, 0][i];
    });
    fog.color.setHex(rave ? 0x32304c : dawn ? 0xb77d57 : 0x8eabbc);
    fog.density = view.position.y > 55 ? .0008 : .0027;
    sun.color.setHex(rave ? 0xb49bff : dawn ? 0xffb16e : 0xffecd0);
    sun.intensity = rave ? 1.45 : 2.1;
    sun.target.position.set(view.position.x, 0, view.position.z);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 85);
    showGround(view.position.x, view.position.z, 115, 1600, 0);
    windTime.value = t; viewer.value.copy(view.position); lodCentre.value.set(view.position.x, view.position.z);
    renderer.setRenderTarget(null);
    renderer.render(scene, view);
  } finally {
    renderer.setRenderTarget(saved.target);
    actors.forEach((o, i) => o.visible = visibility[i]);
    showGround(s.x, s.y, lite ? 85 : 125, 470, 0);
    sky?.position.copy(saved.sky);
    ["daylight", "sunset", "overcast", "moonPower"].forEach((k, i) => {
      if (uniforms?.[k]) uniforms[k].value = skyValues[i];
    });
    fog.color.copy(saved.fog); fog.density = saved.density;
    sun.color.copy(saved.sun); sun.intensity = saved.intensity;
    sun.position.copy(saved.at); sun.target.position.copy(saved.to);
    windTime.value = saved.waterClock; viewer.value.copy(saved.viewer); lodCentre.value.copy(saved.lod);
  }
  function aSceneExtras() {
    // The film stages duplicate these models; the real copies keep their saved positions.
    return [...gulls, ...beggars.map(b => b.body?.g), scene.getObjectByName("Metsareivi metskits"),
      openingActors?.planeSource.obj, openingActors?.boatSource.obj];
  }
}

function paintOpening(t) {
  const full = renderer && !lite && !openingSimple;
  const film = full && t >= 1.65 ? openingShot(t) : null;
  const W = 1280, H = W * (canvas.clientHeight || canvas.height) / Math.max(1, canvas.clientWidth || canvas.width);
  c.save();
  const oldContext = ctx;
  ctx = c;
  try {
    c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    c.clearRect(0, 0, W, H);
    if (!film) { c.fillStyle = "#05080c"; c.fillRect(0, 0, W, H); }
    if (full && !film) {
      c.globalAlpha = openingEase(Math.min(1, t / .32, (1.65 - t) / .32));
      drawCulineOpening(W, H);
    }
    if (!full || film) {
      if (film?.scope) drawScope(W, H, film.scope, null);
      if (film) {
        if (!film.scope) {
          const grade = c.createLinearGradient(0, 0, W * .7, H);
          grade.addColorStop(0, t < 6.1 ? "rgba(241,127,81,.24)" : "rgba(224,138,103,.13)");
          grade.addColorStop(.58, "rgba(38,74,89,0)");
          grade.addColorStop(1, "rgba(7,22,32,.25)");
          c.fillStyle = grade;
          c.fillRect(0, 0, W, H);
          if (t < 2.35) {
            c.fillStyle = `rgba(5,8,13,${1 - openingEase((t - 1.65) / .70)})`;
            c.fillRect(0, 0, W, H);
          }
        }
        const bar = H * .075;
        c.fillStyle = "#05080d";
        c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);
        const edge = openingCuts[film.n] ?? 16.25;
        if (t - edge < .11) { c.fillStyle = `rgba(5,8,13,${Math.max(0,.35 - (t-edge)*3)})`; c.fillRect(0,0,W,H); }
      }
      if (!full || t >= 16.25) {
        const x = full ? 78 : W / 2, y = full ? H * .34 : H * .48, align = full ? "left" : "center";
        const textSize = Math.min(132, H * .23), sub = Math.min(34, H * .071);
        c.globalAlpha = full ? Math.min(1, (t - 16.25) * 1.55) : 1;
        openingWords("HIIUMAA", x, y, textSize, "#fff5db", align);
        openingWords("S I M U L A A T O R", x + (full ? 4 : 0), y + sub * 1.37, sub, "#ffd681", align);
        c.globalAlpha = !full ? 1 : Math.min(1, Math.max(0, (t - 18.5) * 2));
        openingWords("Vajuta suvalist klahvi", W / 2, H * .86, Math.min(29, H * .059), "#fff5db", "center");
      }
    }
  } finally {
    ctx = oldContext;
    c.restore();
  }
}
// Exact paths from the supplied Culine logo. Canvas keeps the card offline.
let openingCulinePaths;
function drawCulineOpening(W, H) {
  const size = Math.min(115, W * .13, H * .20);
  const mark = openingCulinePaths ??= [
    new Path2D("M107.3 29.8A61.2 61.2 0 0 1 144.8 53.6L124.5 68.5A36.1 36.1 0 0 0 102.4 54.5Z"),
    new Path2D("M141.6 128.2A60.5 60.5 0 0 1 36.2 86L61.7 86A35.0 35.0 0 0 0 122.7 111.2Z"),
  ];
  c.save();
  c.translate(W / 2 - size / 2, H * .43 - size / 2);
  c.scale(size / 180, size / 180);
  c.fillStyle = "#00493e";
  c.beginPath(); c.arc(90, 90, 90, 0, pi * 2); c.fill();
  c.fillStyle = "#fff";
  c.beginPath(); c.arc(67.5, 51.6, 16.4, 0, pi * 2); c.fill();
  for (const shape of mark) c.fill(shape);
  c.restore();
  openingWords("Culine.", W / 2, H * .43 + size * .84, size * .36, "#fff8e9", "center");
}
function openingWords(words, x, y, size, colour, align) {
  c.font = `800 ${size}px system-ui, sans-serif`;
  c.textAlign = align;
  c.fillStyle = colour;
  c.shadowColor = "#080d19";
  c.shadowBlur = 20;
  c.fillText(words, x, y);
}

// Original procedural ambience and score. Do not attempt to unlock WebAudio
// ourselves: a browser that blocks autoplay keeps the film silent.
function startOpeningSound(offset) {
  try {
    if (!startAudio() || audioCtx.state !== "running") return;
    const ac = audioCtx, bus = ac.createGain(), now = ac.currentTime, zero = now - offset, nodes = [];
    bus.gain.setValueAtTime(.48, now);
    bus.gain.setValueAtTime(.48, zero + 18.6);
    bus.gain.linearRampToValueAtTime(0, zero + openingLength);
    bus.connect(audioGroups.effects);
    openingSound = { bus, nodes };
    let random = 19301;
    const noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
      data[i] = random / 2147483648 - 1;
    }
    const sea = ac.createBufferSource(), soft = ac.createBiquadFilter(), tide = ac.createGain();
    sea.buffer = noise; sea.loop = true; soft.type = "lowpass"; soft.frequency.value = 580;
    tide.gain.setValueAtTime(.11, now);
    for (let at = .75; at < openingLength; at += .75) if (at > offset) tide.gain.linearRampToValueAtTime(.1 + .055 * sin(at * 2.1), zero + at);
    sea.connect(soft).connect(tide).connect(bus); sea.start(now, offset % 3); sea.stop(zero + openingLength); nodes.push(sea);
    const tone = (at, span, f, gain, wave = "sine", end = f) => {
      if (at < offset || at + span > openingLength) return;
      const o = ac.createOscillator(), g = ac.createGain(), from = zero + at;
      o.type = wave; o.frequency.setValueAtTime(f, from);
      o.frequency.exponentialRampToValueAtTime(end, from + span);
      g.gain.setValueAtTime(.0001, from);
      g.gain.exponentialRampToValueAtTime(gain, from + Math.min(span / 3, .15));
      g.gain.exponentialRampToValueAtTime(.0001, from + span);
      o.connect(g).connect(bus); o.start(from); o.stop(from + span); nodes.push(o);
    };
    for (const at of [.4, .69, 1.55, 2.24]) {
      tone(at, .32, 1320, .023, "triangle", 725);
      tone(at + .03, .24, 1890, .009, "sine", 1150);
    }
    const hz = (note) => 440 * 2 ** ((note - 69) / 12);
    [[2.55,[38,45,53,64]],[6.2,[41,48,55,62]],[9.2,[36,43,50,57]],[13.2,[43,50,53,60]],[16.4,[38,45,53,64]]]
      .forEach(([at,chord]) => chord.forEach((note,i) => tone(at + i * .23, 2.8, hz(note), i < 2 ? .045 : .022, i % 2 ? "sine" : "triangle")));
    for (const at of [6.1, 9.2, 10.35, 11.5, 12.65, 13.8, 15, 16.25, 16.82, 17.4])
      tone(at, .28, 121, .095, "sine", 39);
  } catch { stopOpeningSound(); }
}
function stopOpeningSound() {
  if (!openingSound) return;
  const { bus, nodes } = openingSound;
  openingSound = null;
  for (const node of nodes) try { node.stop(); } catch {}
  bus.disconnect();
}
