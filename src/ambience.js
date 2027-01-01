// The living island: wind, sea, rain, animals, villages, footsteps and passing cars.
// Everything is synthesised by one fixed audio graph. Nature goes to its own mixer group,
// steps, the bicycle and cars to the effects. Positions are in metres, like the game.
const ambience = (() => {
  const E = { hour: 12, wood: 0, open: 1, sea: 0, village: 0, field: 0, rain: 0, wet: 0, storm: 0, day: 1, night: 0, song: 0, evening: 0, inside: 0, x: 0, z: 0 };
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const roll = (a, b) => a + Math.random() * (b - a);
  const bump = (h, a, b, c, d) => smooth(a, b, h) * (1 - smooth(c, d, h));
  const surface = {}, seaAt = [0, 0], villageAt = [0, 0], fieldAt = [0, 0], right = [1, 0];
  let graph, settlements, due = 0, gust = 0.5, gustGoal = 0.5, gustDue = 0, lastHour = -1, bellLeft = 0, bellDue = 0;
  let tractorDue = 0, tractorOn = false, wasUp = false, fall = 0, crept = 0, stepSide = 0, stepX = 0, stepZ = 0;
  const footDown = [true, true];
  const paused = () => !renderer || document.hidden || openingActive || menuOpen() || mapOpen || book.open || optionsPanel.open || aid.open;

  // ---- Notes of the animals. Each schedules one call on a voice and returns when it ends ----
  function note(v, t, length, from, to, level, attack = 0.012) {
    v.pitch.setValueAtTime(from, t);
    v.pitch.exponentialRampToValueAtTime(to, t + length);
    v.env.setValueAtTime(0, t);
    v.env.linearRampToValueAtTime(level, t + Math.min(attack, length * 0.35));
    v.env.linearRampToValueAtTime(level * 0.75, t + length * 0.65);
    v.env.linearRampToValueAtTime(0, t + length);
    return t + length;
  }
  function cry(v, t, length, from, top, to, peak, level) {
    // One breath that rises to `top` and falls again.
    v.pitch.setValueAtTime(from, t);
    v.pitch.exponentialRampToValueAtTime(top, t + length * peak);
    v.pitch.exponentialRampToValueAtTime(to, t + length);
    v.env.setValueAtTime(0, t);
    v.env.linearRampToValueAtTime(level, t + length * peak);
    v.env.linearRampToValueAtTime(level * 0.7, t + length * 0.7);
    v.env.linearRampToValueAtTime(0, t + length);
    return t + length;
  }
  function rasp(v, t, length, hz, level) {
    level *= 9; // A narrow band holds little of the noise.
    v.band.setValueAtTime(hz, t);
    v.hiss.setValueAtTime(0, t);
    v.hiss.linearRampToValueAtTime(level, t + Math.min(0.006, length * 0.3));
    v.hiss.linearRampToValueAtTime(0, t + length);
    return t + length;
  }
  function warbler(v, t) {
    // Willow warbler: a soft whistle that slides down the scale and slows at the end.
    const n = Math.round(roll(11, 16)), top = roll(4000, 4500);
    for (let i = 0; i < n; i++) {
      const q = i / n, hz = top * (1 - q * 0.46) * (i % 2 ? 0.95 : 1.04);
      t = note(v, t, 0.075 + q * 0.09, hz * 1.09, hz * 0.93, 0.35 + 0.65 * Math.sin(Math.PI * (0.12 + q * 0.8))) + 0.03 + q * 0.035;
    }
    return t;
  }
  function chaffinch(v, t) {
    // Three speeding trills, each lower, and a flourish.
    let gap = 0.075;
    for (const hz of [4300, 3700, 3000]) {
      const n = Math.round(roll(3, 5));
      for (let i = 0; i < n; i++, gap *= 0.95) t = note(v, t, 0.055, hz * 1.14, hz * 0.84, 0.8) + gap * 0.7;
    }
    t = note(v, t + 0.02, 0.1, 2500, 4300, 1);
    return note(v, t, 0.15, 4300, 2300, 0.9);
  }
  function tit(v, t) {
    // Great tit: the two-note saw.
    const high = roll(4300, 4900), low = high * roll(0.74, 0.82), n = Math.round(roll(3, 6)), pace = roll(0.1, 0.13);
    for (let i = 0; i < n; i++) {
      t = note(v, t, pace, high, high * 0.985, 0.9) + 0.03;
      t = note(v, t, pace * 1.25, low, low * 0.98, 0.75) + 0.06;
    }
    return t;
  }
  function blackbird(v, t) {
    // A slow flute phrase without a fixed tune, then a thin twitter.
    const n = Math.round(roll(4, 7));
    let hz = roll(1700, 2300);
    for (let i = 0; i < n; i++) {
      const to = clamp(hz * roll(0.74, 1.32), 1500, 2900);
      t = note(v, t, roll(0.12, 0.3), hz, to, roll(0.7, 1), 0.03) + roll(0.02, 0.09);
      hz = clamp(to * roll(0.85, 1.2), 1500, 2900);
    }
    for (let i = 0; i < 4; i++) t = note(v, t, 0.04, roll(3800, 5200), roll(3300, 4500), 0.2) + 0.025;
    return t;
  }
  function cuckoo(v, t) {
    const hz = roll(630, 670), n = Math.round(roll(4, 9));
    for (let i = 0; i < n; i++) {
      t = note(v, t, 0.16, hz, hz * 0.985, 0.9, 0.035) + 0.14;
      t = note(v, t, 0.29, hz * 0.795, hz * 0.78, 1, 0.045) + roll(0.55, 0.68);
    }
    return t;
  }
  function skylark(v, t) {
    // High above the field: a long run of short repeated motifs.
    for (let m = Math.round(roll(6, 10)); m > 0; m--) {
      const a = roll(2700, 4700), b = a * roll(0.78, 1.25), n = Math.round(roll(2, 5)), length = roll(0.045, 0.085);
      for (let i = 0; i < n; i++) t = note(v, t, length, a, b, roll(0.5, 0.9)) + 0.022;
    }
    return t;
  }
  function woodpecker(v, t) {
    const n = Math.round(roll(11, 16)), hz = roll(850, 1250);
    for (let i = 0; i < n; i++) t = rasp(v, t, 0.024, hz, 1 - (i / n) * 0.65) + 0.026 - i * 0.0006;
    return t;
  }
  function crow(v, t) {
    voice(v, "sawtooth", 62, 75, 1150, 1.1);
    for (let i = Math.round(roll(2, 4)); i > 0; i--) t = note(v, t, roll(0.24, 0.34), 520, 410, 0.9, 0.05) + roll(0.18, 0.3);
    return t;
  }
  function gull(v, t) {
    voice(v, "sawtooth", 24, 26, 1750, 1.3);
    const n = Math.random() < 0.4 ? 1 : Math.round(roll(3, 7)), hz = roll(760, 950);
    for (let i = 0; i < n; i++) {
      const up = hz * (1 + 0.32 * Math.sin((Math.PI * (i + 1)) / (n + 1)));
      t = cry(v, t, n === 1 ? 0.7 : roll(0.24, 0.32), hz * 0.85, up * 1.18, hz * 0.8, n === 1 ? 0.16 : 0.27, 1) + roll(0.06, 0.13);
    }
    return t;
  }
  function cricket(v, t) {
    // Three wing strokes to a chirp, never evenly spaced.
    const hz = roll(4250, 4650);
    for (let i = Math.round(roll(6, 14)); i > 0; i--) {
      for (let k = 0; k < 3; k++) t = note(v, t, 0.017, hz, hz * 0.985, 0.55 + k * 0.2, 0.006) + 0.016;
      t += roll(0.24, 0.42);
    }
    return t;
  }
  function grasshopper(v, t) {
    const n = Math.round(roll(18, 38)), hz = roll(6200, 7600);
    for (let i = 0; i < n; i++) t = rasp(v, t, 0.032, hz, 0.3 + 0.7 * Math.min(1, (i * 2) / n)) + 0.021;
    return t;
  }
  function corncrake(v, t) {
    for (let i = Math.round(roll(4, 9)); i > 0; i--) {
      for (let k = 0; k < 2; k++) {
        for (let j = 0; j < 9; j++) t = rasp(v, t, 0.012, 3600, 0.9) + 0.004;
        t += 0.11 + k * 0.32;
      }
    }
    return t;
  }
  function owl(v, t) {
    // Tawny owl: one hoot, a long wait and a trembling answer.
    voice(v, "sine", 0, 0, 1500, 0.5);
    const hz = roll(720, 800);
    t = note(v, t, 0.75, hz * 0.97, hz * 0.9, 0.9, 0.12) + roll(1.7, 2.6);
    t = note(v, t, 0.1, hz * 0.9, hz * 0.9, 0.35, 0.03) + 0.13;
    for (let i = 0; i < 7; i++) t = note(v, t, 0.075, hz, hz * 0.98, 0.35 + i * 0.06, 0.03) + 0.008;
    return note(v, t, 0.85, hz * 1.02, hz * 0.86, 0.9, 0.09);
  }
  function dog(v, t) {
    voice(v, "sawtooth", 34, 42, 780, 0.9);
    const hz = roll(330, 460);
    for (let i = Math.round(roll(2, 6)); i > 0; i--) {
      rasp(v, t, 0.1, 1300, 0.07);
      t = cry(v, t, 0.16, hz * 0.8, hz * 1.35, hz * 0.68, 0.22, 1) + roll(0.16, 0.5);
    }
    return t;
  }
  function sheep(v, t) {
    voice(v, "sawtooth", 8.5, 16, 950, 1.1);
    const hz = roll(270, 390), length = roll(0.6, 1.1);
    return note(v, t, length, hz * 1.05, hz * 0.88, 1, 0.09);
  }
  function rooster(v, t) {
    voice(v, "sawtooth", 27, 18, 1500, 0.9);
    t = note(v, t, 0.16, 520, 660, 0.7, 0.03) + 0.05;
    t = note(v, t, 0.13, 760, 800, 0.8, 0.03) + 0.04;
    return cry(v, t, 1.1, 840, 960, 560, 0.28, 1);
  }
  function hammer(v, t) {
    const hz = roll(620, 1100), pace = roll(0.38, 0.55);
    voice(v, "triangle", 0, 0, 1700, 0.5);
    for (let i = Math.round(roll(3, 8)); i > 0; i--) {
      const hit = roll(0.7, 1);
      rasp(v, t, 0.045, hz * 1.6, hit * 0.4);
      note(v, t, 0.06, hz * 0.52, hz * 0.4, hit * 0.5, 0.003);
      t += pace * roll(0.92, 1.1);
    }
    return t;
  }
  // How likely each one is here and now, loudness at the source, distance in metres, seconds between calls, calls from one perch.
  const wildlifeCalls = [
    [warbler, () => 1.5 * E.song * (E.wood + E.open * 0.12), 0.05, 12, 45, 4, 9, 6],
    [chaffinch, () => 1.6 * E.song * (E.wood + E.village * 0.4), 0.05, 12, 45, 5, 11, 6],
    [tit, () => 1.1 * E.song * (E.wood * 0.8 + E.village * 0.7 + 0.08), 0.045, 9, 38, 4, 12, 5],
    [blackbird, () => 1.3 * (E.song * 0.5 + bump(E.hour, 18.5, 20, 22, 23)) * (E.wood * 0.8 + E.village * 0.5), 0.055, 15, 55, 3, 8, 7],
    [cuckoo, () => 0.5 * E.song * (E.wood * 0.7 + E.open * 0.25), 0.075, 70, 130, 9, 25, 3],
    [skylark, () => 1.4 * E.song * (E.field + E.open * 0.18) * (1 - E.sea * 0.7), 0.045, 25, 60, 2, 6, 5],
    [woodpecker, () => 0.45 * E.song * E.wood, 0.14, 25, 80, 8, 24, 4],
    [crow, () => 0.22 * E.day * (E.village + E.field + E.wood * 0.3), 0.12, 40, 110, 6, 20, 3],
    [gull, () => 2.6 * E.day * E.sea * (1 - E.rain * 0.45), 0.09, 14, 75, 2.5, 10, 4, "sea"],
    [cricket, () => 2.2 * E.evening * (E.open * 0.8 + 0.1) * (1 - E.sea * 0.5), 0.06, 3, 16, 0.5, 2.5, 9],
    [grasshopper, () => 1.1 * bump(E.hour, 10, 12, 18, 20) * E.open * (1 - E.wet) * (1 - E.village * 0.5), 0.06, 3, 14, 2, 7, 6],
    [corncrake, () => 0.8 * E.night * (E.field + E.open * 0.08) * (1 - E.rain), 0.075, 45, 95, 5, 14, 5],
    [owl, () => 0.8 * E.night * (E.wood + E.open * 0.12) * (1 - E.rain), 0.085, 35, 95, 14, 34, 3],
    [dog, () => (0.25 + E.night * 0.35) * E.village + 0.09 * E.night, 0.11, 55, 140, 6, 26, 3, "village"],
    [sheep, () => 0.4 * E.day * E.field, 0.1, 30, 85, 3, 13, 5, "field"],
    [rooster, () => 1.3 * bump(E.hour, 3.4, 4.2, 7.5, 9) * E.village, 0.11, 35, 95, 8, 24, 3, "village"],
    [hammer, () => 0.7 * bump(E.hour, 8, 9, 17.5, 19) * E.village * (1 - E.rain), 0.12, 40, 95, 4, 15, 5, "village"],
  ].map(([play, weight, level, near, far, wait, most, times, home]) => ({ play, weight, level, near, far, wait, most, times, home, share: 0 }));
  const perches = Array.from({ length: 6 }, (_, i) => ({ call: null, x: 0, z: 0, left: 0, at: i * 1.1, voice: null }));

  // ---- The graph, made once ----
  function voice(v, type, rate, depth, hz, q) {
    // Timbre of the next call: wave, roughness and the resonance of the throat.
    if (v.tone.type !== type) v.tone.type = type;
    v.rate.value = rate;
    v.depth.value = depth;
    v.throat.frequency.value = hz;
    v.throat.Q.value = q;
  }
  function prepare() {
    try {
      if (!startAudio() || audioCtx.state !== "running") return null;
      if (graph?.ctx === audioCtx) return graph;
      const ctx = audioCtx, rate = ctx.sampleRate;
      const gain = (to, value = 0) => { const n = ctx.createGain(); n.gain.value = value; n.connect(to); return n; };
      const filter = (to, type, hz, q) => {
        const n = ctx.createBiquadFilter();
        n.type = type; n.frequency.value = hz; n.Q.value = q; n.connect(to);
        return n;
      };
      const pan = (to) => { const n = ctx.createStereoPanner(); n.connect(to); return n; };
      const osc = (to, type, hz) => {
        const n = ctx.createOscillator();
        n.type = type; n.frequency.value = hz; n.connect(to); n.start();
        return n;
      };
      const loop = (seconds, fill) => {
        const n = ctx.createBufferSource(), size = Math.floor(rate * seconds);
        n.buffer = ctx.createBuffer(2, size, rate);
        for (let c = 0; c < 2; c++) fill(n.buffer.getChannelData(c), size);
        n.loop = true;
        n.start();
        return n;
      };
      // Pink noise, different on each side, and scattered single drops. Lengths that don't share a rhythm.
      const noise = loop(7.3, (data, size) => {
        let a = 0, b = 0, c = 0;
        const lead = Math.floor(rate * 0.1), first = new Float32Array(lead);
        for (let i = -lead; i < size; i++) {
          const w = Math.random() * 2 - 1;
          a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527;
          const value = (a + b + c + w * 0.1848) * 0.16;
          if (i < 0) first[i + lead] = value; else data[i] = value;
        }
        // Fade the end into what came before the start, so the seam has no click.
        for (let i = 0; i < lead; i++) {
          const q = i / lead;
          data[size - lead + i] = data[size - lead + i] * Math.sqrt(1 - q) + first[i] * Math.sqrt(q);
        }
      });
      const drops = loop(5.9, (data, size) => {
        for (let n = 0; n < 1900; n++) {
          const at = Math.floor(Math.random() * size), loud = 0.12 + 0.4 * Math.random() ** 4, fade = rate * roll(0.0006, 0.003);
          for (let i = 0; i < fade * 5; i++) data[(at + i) % size] += (Math.random() * 2 - 1) * loud * Math.exp(-i / fade);
        }
      });
      // A closed door or a car roof dulls everything outside. The drumming on the roof itself passes by it.
      const nature = gain(audioGroups.nature), effects = gain(audioGroups.effects), muffle = filter(nature, "lowpass", 18000, 0.3), carMuffle = filter(effects, "lowpass", 18000, 0.3);
      const layers = {};
      for (const name of ["wind", "sea", "rain", "life", "village"]) layers[name] = gain(muffle, 1);
      layers.life.gain.value = 0.55;
      layers.roof = gain(nature, 1);
      layers.cars = gain(carMuffle, 0.6);
      layers.steps = gain(effects, 1.9);
      layers.bike = gain(effects, 1);
      const lane = (to, source, type, hz, q) => {
        const g = gain(to), f = filter(g, type, hz, q);
        source.connect(f);
        return { gain: g.gain, frequency: f.frequency };
      };
      const g = { ctx, layers, nature: nature.gain, effects: effects.gain, muffle: muffle.frequency, carMuffle: carMuffle.frequency, awake: false,
        needles: lane(layers.wind, noise, "bandpass", 720, 0.45), leaves: lane(layers.wind, noise, "bandpass", 3300, 0.5), breeze: lane(layers.wind, noise, "lowpass", 300, 0.2),
        hiss: lane(layers.rain, noise, "bandpass", 1900, 0.25), patter: lane(layers.rain, drops, "bandpass", 2300, 0.3), roof: lane(layers.roof, drops, "lowpass", 620, 0.6) };
      const seaPan = pan(layers.sea), seaGain = gain(seaPan);
      g.seaPan = seaPan.pan;
      g.seaLevel = seaGain.gain;
      g.surf = lane(seaGain, noise, "lowpass", 380, 0.2);
      g.waves = [0, 1].map((i) => ({ ...lane(seaGain, noise, "bandpass", 500, 0.35), due: i * 3 }));
      g.voices = perches.map(() => {
        const side = pan(layers.life), place = gain(side), air = filter(place, "lowpass", 9000, 0.2), throat = filter(air, "lowpass", 9000, 0.3);
        const env = gain(throat), hiss = gain(air), band = filter(hiss, "bandpass", 2000, 2.2), tone = osc(env, "sine", 1000), depth = gain(tone.frequency), mod = osc(depth, "sine", 0);
        noise.connect(band);
        return { pan: side.pan, place: place.gain, air: air.frequency, throat, env: env.gain, hiss: hiss.gain, band: band.frequency, tone, pitch: tone.frequency, depth: depth.gain, rate: mod.frequency, free: 0 };
      });
      // Church bell: slow low partials and a bright clang.
      const bellPan = pan(layers.village), bellPlace = gain(bellPan), low = gain(bellPlace), high = gain(bellPlace);
      g.bell = { pan: bellPan.pan, place: bellPlace.gain, low: low.gain, high: high.gain,
        tones: [[0.5, 0.4], [1, 0.5], [1.19, 0.3], [1.5, 0.3], [2, 0.42], [2.76, 0.2]].map(([k, level], i) => [osc(gain(i < 3 ? low : high, level), "sine", 400 * k).frequency, k]) };
      const tractorPan = pan(layers.village), tractor = gain(tractorPan);
      osc(filter(tractor, "lowpass", 210, 1.2), "sawtooth", 26);
      g.tractor = { pan: tractorPan.pan, gain: tractor.gain };
      g.cars = [0, 1].map(() => {
        const side = pan(layers.cars), tyres = lane(side, noise, "lowpass", 600, 0.2), hum = gain(side), motor = osc(filter(hum, "lowpass", 260, 0.7), "sawtooth", 70);
        return { pan: side.pan, tyres, hum: hum.gain, motor: motor.frequency, car: null, d: 0, fresh: true };
      });
      g.steps = [-0.12, 0.12].map((side) => {
        const p = pan(layers.steps), thud = gain(p), out = lane(p, noise, "bandpass", 1500, 0.8), tone = osc(thud, "sine", 100);
        p.pan.value = side;
        return { ...out, thud: thud.gain, pitch: tone.frequency };
      });
      // The edge of a sawtooth is one pawl of the free wheel, so its pitch is the click rate.
      const freewheel = gain(layers.bike), clicks = osc(filter(freewheel, "bandpass", 3300, 1.6), "sawtooth", 20);
      g.bike = { clicks: clicks.frequency, freewheel: freewheel.gain, chain: lane(layers.bike, noise, "bandpass", 2100, 1.4), tyres: lane(layers.bike, noise, "bandpass", 900, 0.6) };
      // Times below belong to this context's clock.
      due = gustDue = tractorDue = bellDue = bellLeft = 0;
      perches.forEach((one, i) => Object.assign(one, { call: null, voice: null, at: i * 1.1 }));
      return graph = g;
    } catch { return null; } // Audio is optional.
  }
  const follow = (param, value, t, lag = 0.25) => param.setTargetAtTime(value, t, lag);

  // ---- What surrounds the player, five times a second ----
  function look() {
    const x = E.x = s.x, z = E.z = s.y, h = E.hour = islandHour(), m = camera.matrixWorld.elements, flat = Math.hypot(m[0], m[2]) || 1;
    right[0] = m[0] / flat; right[1] = m[2] / flat;
    E.wood = 0;
    for (let i = 0; i < 5; i++) E.wood += sample(forest, x + (i === 1 ? 22 : i === 2 ? -22 : 0), z + (i === 3 ? 22 : i === 4 ? -22 : 0)) / 5;
    E.wood = clamp(E.wood * 1.25);
    E.open = 1 - E.wood;
    const shore = sample(shoreGap, x, z), sx = sample(shoreGap, x - 14, z) - sample(shoreGap, x + 14, z), sz = sample(shoreGap, x, z - 14) - sample(shoreGap, x, z + 14), slope = Math.hypot(sx, sz);
    E.sea = 1 - smooth(4, 66, shore);
    // Towards the falling distance is the sea. Out on the water it is on every side.
    const reach = shore > 0 ? Math.max(8, shore + 6) : 0;
    seaAt[0] = x + (slope > 1 ? (sx / slope) * reach : 0);
    seaAt[1] = z + (slope > 1 ? (sz / slope) * reach : 0);
    settlements ??= [...villages.map(([, a, b]) => [a, b]), ...[0, 1, 3, 6, 7].map((i) => places[i])];
    let near = Infinity;
    for (const one of settlements) {
      const d = Math.hypot(one[0] - x, one[1] - z);
      if (d < near) { near = d; villageAt[0] = one[0]; villageAt[1] = one[1]; }
    }
    E.village = 1 - smooth(50, 140, near);
    near = Infinity;
    for (const { at } of fields) {
      const d = Math.hypot(at[0] - x, at[1] - z);
      if (d < near) { near = d; fieldAt[0] = at[0]; fieldAt[1] = at[1]; }
    }
    E.field = 1 - smooth(60, 150, near);
    E.rain = snowNow[0] ? 0 : rainAmount.value; // Snow falls silently.
    E.wet = wetness.value;
    // Morning mist also covers the sky, but it comes without wind.
    const cover = scene.userData.sky?.material.uniforms.overcast.value || 0;
    E.storm = Math.max(E.rain, h > 8.5 || h < 3 ? cover * 0.5 : 0);
    E.day = bump(h, 3.6, 5.2, 20.5, 22.3);
    E.night = 1 - bump(h, 3, 4.4, 21.8, 23.2);
    E.song = E.day * (0.32 + 0.9 * bump(h, 3.6, 4.8, 7, 10) + 0.3 * bump(h, 17, 18.5, 20, 21.5)) * (1 - E.rain * 0.88);
    E.evening = (h > 12 ? smooth(18, 20.5, h) : 1 - smooth(0.5, 2.8, h)) * (1 - E.wet) * (1 - E.storm * 0.5);
    E.inside = inShop() || inSalon() || shop.open || bmwOpen || wardrobeOpen ? 1 : s.car && !craft && !myCar?.userData.kit?.bike ? 1 : craft?.kind === "plane" ? 1 : 0;
  }
  const panTo = (x, z, d = Math.hypot(x - E.x, z - E.z)) => (d < 0.5 ? 0 : clamp((((x - E.x) * right[0] + (z - E.z) * right[1]) / d) * Math.min(1, d / 7) * 0.8, -0.8, 0.8));
  function sing(g, t) {
    let playing = 0;
    for (const v of g.voices) playing += v.free > t;
    for (const one of perches) {
      const { call } = one;
      if (!call) {
        if (one.at > t) continue;
        // Silence takes part in the draw, so a rainy noon stays almost empty.
        let sum = 0.8;
        for (const c of wildlifeCalls) sum += c.share = c.weight();
        let pick = Math.random() * sum;
        one.at = t + roll(2, 8);
        for (const c of wildlifeCalls) {
          if ((pick -= c.share) > 0) continue;
          if (perches.some((p) => p !== one && p.call === c && c.play !== cricket && c.play !== gull)) break; // One singer of a kind at a time.
          const a = Math.random() * Math.PI * 2, d = roll(c.near, c.far), home = c.home === "sea" ? seaAt : c.home === "village" ? villageAt : c.home === "field" ? fieldAt : null;
          const spread = c.home === "sea" ? d * 0.6 : 30;
          one.call = c;
          one.x = home ? home[0] + Math.cos(a) * spread : E.x + Math.cos(a) * d;
          one.z = home ? home[1] + Math.sin(a) * spread : E.z + Math.sin(a) * d;
          one.left = Math.ceil(Math.random() * c.times);
          one.at = t + roll(0, 1.5);
          break;
        }
        continue;
      }
      const d = Math.hypot(one.x - E.x, one.z - E.z), v = one.voice;
      if (v) {
        // Calls keep their place in the world while the player moves and turns.
        follow(v.pan, panTo(one.x, one.z, d), t, 0.12);
        follow(v.place, call.level * fade(d, call), t, 0.12);
        if (v.free < t) one.voice = null;
      }
      if (one.at > t) continue;
      if (!one.left || d > 190) { one.call = null; one.voice = null; one.at = t + roll(1, 8); continue; }
      if (playing > 3) { one.at = t + roll(0.4, 1.6); continue; }
      const free = g.voices.find((q) => q.free < t);
      if (!free) continue;
      free.pan.setValueAtTime(panTo(one.x, one.z, d), t);
      free.place.cancelScheduledValues(t);
      free.place.setValueAtTime(call.level * fade(d, call), t);
      free.air.setValueAtTime(1100 + 12000 * Math.exp(-d / 75), t);
      voice(free, "sine", 0, 0, 9000, 0.3);
      free.free = call.play(free, t + roll(0.03, 0.2)) + 0.05;
      one.voice = free;
      one.left--;
      one.at = free.free + roll(call.wait, call.most);
      playing++;
    }
  }
  // Half as loud at the nearest usual distance times two, not at one metre: levels in the table are what you hear.
  const fade = (d, c) => Math.min(1.25, (c.near * 2) / (c.near + d)) * (1 - smooth(140, 190, d));

  function weather(g, t) {
    if (t > gustDue) { gustGoal = roll(0.15, 1) ** 1.3; gustDue = t + roll(1.5, 6.5); }
    gust += (gustGoal - gust) * 0.09;
    const wind = (0.3 + 0.7 * E.storm) * (0.35 + gust * 0.9) * (1 - E.night * (1 - E.storm) * 0.35);
    follow(g.needles.gain, wind * (0.05 + E.wood * 0.95) * 0.21, t, 0.4);
    follow(g.needles.frequency, 560 + gust * 380 + E.storm * 160, t, 0.6);
    follow(g.leaves.gain, wind * gust * (0.12 + E.wood * 0.88) * 0.1, t, 0.35);
    follow(g.breeze.gain, wind * (0.35 + E.open * 0.65 + E.sea * 0.3) * 0.17, t, 0.5);
    follow(g.breeze.frequency, 210 + gust * 190 + E.storm * 120, t, 0.5);
    follow(g.hiss.gain, E.rain * 0.13, t);
    follow(g.patter.gain, E.rain * 0.24, t);
    follow(g.roof.gain, E.inside * E.rain * 0.3, t);
  }
  function sea(g, t) {
    follow(g.seaLevel, E.sea ** 1.6 * (0.75 + E.storm * 0.55), t, 0.4);
    follow(g.seaPan, panTo(seaAt[0], seaAt[1]) * 0.75, t, 0.4);
    follow(g.surf.gain, 0.08 + gust * 0.025, t, 0.8);
    for (const wave of g.waves) {
      if (t < wave.due) continue;
      const size = roll(0.35, 1) * 0.2, rise = roll(1.2, 2.9), start = roll(260, 420), crest = roll(900, 1500);
      wave.gain.setTargetAtTime(size, t, rise * 0.5);
      wave.gain.setTargetAtTime(size * 0.3, t + rise, 0.55);
      wave.gain.setTargetAtTime(0, t + rise + 1.1, 1.1);
      wave.frequency.setValueAtTime(start, t);
      wave.frequency.linearRampToValueAtTime(crest, t + rise);
      wave.frequency.linearRampToValueAtTime(crest * 1.7, t + rise + 3);
      wave.frequency.linearRampToValueAtTime(start, t + rise + 4.4);
      wave.due = t + rise + 4.5 + roll(0, 5);
    }
  }
  function village(g, t) {
    const b = g.bell, hour = Math.floor(E.hour);
    const kardla = Math.hypot(places[0][0] - E.x, places[0][1] - E.z), kaina = Math.hypot(places[3][0] - E.x, places[3][1] - E.z), home = kardla < kaina ? places[0] : places[3], d = Math.min(kardla, kaina);
    if (hour === (lastHour + 1) % 24 && hour > 6 && hour < 23 && d < 420 && !bellLeft) {
      bellLeft = hour % 12 || 12;
      bellDue = t + 0.3;
      const pitch = kardla < kaina ? 415 : 494;
      for (const [frequency, k] of b.tones) frequency.setValueAtTime(pitch * k, t);
    }
    lastHour = hour;
    if (bellLeft) {
      follow(b.place, 0.12 * (1 - smooth(60, 420, d)) + 0.004, t);
      follow(b.pan, panTo(home[0], home[1], d) * 0.8, t);
    }
    if (bellLeft && bellDue < t + 0.21) {
      const at = Math.max(t, bellDue);
      b.low.setTargetAtTime(0.5, at, 0.006);
      b.low.setTargetAtTime(0, at + 0.035, 1.1);
      b.high.setTargetAtTime(0.45, at, 0.003);
      b.high.setTargetAtTime(0, at + 0.02, 0.38);
      bellDue = at + roll(2.35, 2.5);
      bellLeft--;
    }
    if (t > tractorDue) { tractorOn = !tractorOn && Math.random() < 0.6; tractorDue = t + roll(35, 90); }
    const far = Math.hypot(fieldAt[0] - E.x, fieldAt[1] - E.z), work = tractorOn ? bump(E.hour, 6.5, 8, 19, 20.5) * (1 - E.rain) : 0;
    follow(g.tractor.gain, work * 0.022 * smooth(20, 90, far) * (1 - smooth(120, 380, far)) * (0.7 + gust * 0.4), t, 1.5);
    follow(g.tractor.pan, panTo(fieldAt[0], fieldAt[1], far), t, 0.4);
  }
  const range = (t) => (t.car.visible && t.car !== myCar ? Math.hypot(t.car.position.x - E.x, t.car.position.z - E.z) : Infinity);
  function cars(g, t) {
    let a = null, b = null, da = 130, db = 130;
    for (const one of traffic) {
      const d = range(one);
      if (d < da) { b = a; db = da; a = one; da = d; } else if (d < db) { b = one; db = d; }
    }
    const [p, q] = g.cars;
    if (p.car === b || q.car === a) [a, b] = [b, a]; // Each car stays on its lane.
    for (const lane of g.cars) {
      const one = lane === p ? a : b, fresh = one !== lane.car;
      lane.car = one;
      if (!one || fresh) {
        // Fall silent before the lane jumps to another car.
        follow(lane.tyres.gain, 0, t, 0.04);
        follow(lane.hum, 0, t, 0.04);
        lane.d = one ? range(one) : 0;
        continue;
      }
      const d = range(one), near = (7 / (7 + d)) ** 1.15 * (1 - smooth(90, 130, d)), closing = clamp((lane.d - d) / 0.2, -35, 35), speed = clamp(one.speed / 15);
      lane.d = d;
      follow(lane.pan, panTo(one.car.position.x, one.car.position.z, d), t, 0.1);
      follow(lane.tyres.gain, near * speed * (0.24 + E.wet * 0.12), t, 0.12);
      follow(lane.tyres.frequency, (420 + 2600 * near) * (1 + E.wet * 0.5), t, 0.12);
      follow(lane.hum, near * (0.045 + speed * 0.06), t, 0.12);
      follow(lane.motor, (44 + one.speed * 3.1) * (1 + closing / 340), t, 0.12);
    }
  }
  function bicycle(g, t) {
    const { bike } = g, on = onBicycle() && !craft, speed = on ? (route.length ? routeSpeed() : Math.abs(velocity)) : 0, pedals = !!(route.length || keys.w || keys.arrowup || keys.s || keys.arrowdown);
    const moving = smooth(0.8, 2.5, speed), loose = speed ? getSurfaceAt(s.x, s.y, surface).loose : 0;
    follow(bike.clicks, clamp(speed * 7.2, 6, 90), t, 0.08);
    follow(bike.freewheel, pedals ? 0 : moving * 0.02, t, 0.03);
    follow(bike.chain.gain, pedals ? moving * (0.007 + 0.004 * Math.sin(t * 9)) : 0, t, 0.06);
    follow(bike.tyres.gain, moving * clamp(speed / 12) * (0.02 + loose * 0.07 + E.wet * 0.03), t, 0.1);
    follow(bike.tyres.frequency, 700 + loose * 500 + E.wet * 900, t);
  }

  // ---- Footsteps: resonance, loudness, grains, their spread in seconds, thud ----
  const soles = { asphalt: [1350, 0.1, 2, 0.055, 0.035], gravel: [2000, 0.13, 6, 0.12, 0.018], sand: [1050, 0.07, 4, 0.12, 0.014], grass: [2500, 0.055, 4, 0.13, 0.014], litter: [3100, 0.07, 6, 0.15, 0.014], water: [820, 0.2, 5, 0.26, 0.02] };
  function step(g, strength, t) {
    const v = g.steps[(stepSide = 1 - stepSide)], deep = SEA + 0.02 - ground(s.x, s.y), indoors = inShop() || inSalon();
    let name = indoors || rampHeight(s.x, s.y) > 0.05 ? "asphalt" : deep > 0 ? "water" : getSurfaceAt(s.x, s.y, surface).name;
    if (name === "grass" && E.wood > 0.35) name = "litter";
    const [hz, loud, count, spread, thud] = soles[name], wet = indoors || name === "water" ? 0 : E.wet, grains = count + (wet > 0.3 ? 2 : 0);
    v.gain.cancelScheduledValues(t);
    v.frequency.cancelScheduledValues(t);
    v.gain.setTargetAtTime(0, t, 0.003);
    let at = t + 0.012;
    for (let i = 0; i < grains; i++) {
      const late = i && i >= count;
      v.frequency.setValueAtTime(late ? 3600 : hz * roll(0.75, 1.3), at);
      v.gain.setTargetAtTime(loud * strength * roll(0.55, 1) * (late ? 0.5 * wet : i ? 0.75 : 1), at, 0.0035);
      v.gain.setTargetAtTime(0, at + (name === "water" ? 0.03 : 0.011), name === "water" ? 0.035 : 0.012);
      at += (spread / count) * roll(0.6, 1.3) + 0.012;
    }
    v.thud.cancelScheduledValues(t);
    v.pitch.setValueAtTime(roll(88, 108), t);
    v.thud.setTargetAtTime(thud * strength, t + 0.008, 0.005);
    v.thud.setTargetAtTime(0, t + 0.028, 0.022);
  }
  function walk(g, t) {
    const up = hop > 0.03, afoot = s.foot && !s.car && !s.scooter && !craft && !heroControlsLocked();
    if (up) fall = Math.max(fall, -hopSpeed);
    if (!afoot) { wasUp = false; fall = 0; footDown[0] = footDown[1] = true; stepX = s.x; stepZ = s.y; return; }
    if (wasUp && !up) {
      step(g, 1 + clamp(fall / 6) * 0.9, t);
      step(g, 0.9, t + 0.03);
      fall = 0;
      footDown[0] = footDown[1] = true;
    } else if (!up && gait.active) {
      // The same moment the body plants a foot.
      for (let i = 0; i < 2; i++) {
        const down = gait.feet[i].held;
        if (down && !footDown[i] && gait.speed > 0.5) step(g, 0.38 + clamp(gait.speed / 9) * 0.62, t);
        footDown[i] = down;
      }
    } else if (!up) {
      // Crouched legs have no planted feet; count the distance instead.
      const moved = Math.hypot(s.x - stepX, s.y - stepZ);
      crept = moved > 1.5 ? 0 : crept + moved;
      if (crept > 0.8) { crept = 0; step(g, 0.22, t); }
    }
    wasUp = up; stepX = s.x; stepZ = s.y;
  }

  function quiet() {
    if (!graph?.awake) return;
    graph.awake = false;
    const t = graph.ctx.currentTime;
    follow(graph.nature, 0, t, 0.025);
    follow(graph.effects, 0, t, 0.025);
  }
  function pause() {
    if (!renderer || document.hidden) return;
    const g = prepare();
    if (!g) return;
    const t = g.ctx.currentTime;
    look();
    weather(g, t);
    sea(g, t);
    follow(g.nature, 0.19, t, 0.33);
    follow(g.effects, 0, t, 0.11);
    follow(g.muffle, 720, t, 0.29);
    g.awake = true;
    due = 0;
  }
  function tick() {
    if (paused()) return quiet();
    const g = prepare();
    if (!g) return;
    const t = g.ctx.currentTime;
    walk(g, t);
    if (g.awake && t < due) return;
    due = t + 0.2;
    look();
    // A running engine and the rush of air cover more of the island than the roof does.
    const speed = Math.abs(velocity), high = craft?.alt > 4 ? smooth(4, 60, craft.alt) : 0;
    const level = (E.inside ? 0.6 - 0.25 * smooth(4, 22, speed) : 1 - 0.35 * smooth(6, 24, s.foot ? 0 : speed)) * (1 - high * 0.75);
    follow(g.nature, level, t, g.awake ? 0.3 : 0.5);
    follow(g.effects, 1, t, 0.1);
    follow(g.muffle, E.inside ? 750 : 18000, t, 0.12);
    follow(g.carMuffle, E.inside ? 600 : 18000, t, 0.12);
    g.awake = true;
    weather(g, t);
    sea(g, t);
    sing(g, t);
    village(g, t);
    cars(g, t);
    bicycle(g, t);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) quiet();
    else if (optionsPanel.open) pause();
  });
  return { tick, quiet, pause, around: E, get graph() { return graph; } };
})();
