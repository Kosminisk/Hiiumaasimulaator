// Fixed design coordinates, independent of the display resolution and main camera.
function arcadeGame({ kind, root, round, level, rand, win, help, report }) {
  const field = document.createElement("canvas");
  const W = 760,
    H = 360,
    ink = "#102f42",
    ivory = "#fff7d9",
    sun = "#ffcf4b",
    coral = "#ed5d42",
    mint = "#92ffc9";
  field.width = W * 2;
  field.height = H * 2;
  field.style.cssText =
    "position:relative;display:block;width:min(100%,760px);max-width:100%;height:auto;max-height:360px;aspect-ratio:19/9;touch-action:none;cursor:crosshair;border-radius:16px";
  root.append(field);
  const g = field.getContext("2d");
  g.scale(2, 2);
  const { sin, cos, PI } = Math,
    clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const difficulty = level / 18 + round / 6;
  const instructions = {
    boat: "Juhi purjekas punase ja rohelise poi vahelt läbi. Kasuta hiirt või nooli ← →.",
    horse:
      "Hüppa üle lattide klõpsu, tühiku või noolega ↑. Hüpet saad alustada kollaselt rajalt.",
    fish: "Vali koht hiire või nooltega ← →. Klõpsa või vajuta tühikut, et õng vette lasta.",
    photo:
      "Hoia lind teravustamiseks kaadri keskel. Liiguta sihikut hiire või nooltega.",
  };
  help(instructions[kind]);
  field.setAttribute("aria-label", instructions[kind]);
  const goal =
    { boat: 17, horse: 17, fish: 20, photo: 14 }[kind] +
    Math.round(difficulty * 4);
  const units = {
    boat: "Väravaid",
    horse: "Hüppeid",
    photo: "Fotosid",
    fish: "Kalu",
  };
  let score = 0,
    streak = 0,
    flash = 0,
    notice = "",
    time = 0,
    last,
    frameID,
    stopped = false;
  function status() {
    report(
      units[kind] +
        " " +
        score +
        " / " +
        goal +
        (streak > 1 ? "   ·   Järjest " + streak : ""),
    );
  }
  function result(hit, text) {
    notice = text;
    flash = 0.72;
    if (hit) {
      score++;
      streak++;
    } else streak = 0;
    status();
  }
  function local(x, y, scale, fn) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    fn();
    g.restore();
  }
  function rect(x, y, w, h, color, r = 0) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  }
  function oval(x, y, a, b, color) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, PI * 2);
    g.fill();
  }
  function path(pts, color, width = 0) {
    g.beginPath();
    for (const p of pts) g.lineTo(...p);
    if (width) {
      g.lineJoin = g.lineCap = "round";
      g.lineWidth = width;
      g.strokeStyle = color;
      g.stroke();
    } else {
      g.fillStyle = color;
      g.fill();
    }
  }
  function gradient(y, end, startColor, endColor) {
    const fill = g.createLinearGradient(0, y, 0, end);
    fill.addColorStop(0, startColor);
    fill.addColorStop(1, endColor);
    return fill;
  }
  function label(t, x, y, size, color) {
    g.font = "bold " + size + "px Arial";
    g.fillStyle = color;
    g.textAlign = "center";
    g.fillText(t, x, y);
  }
  const [high, low, seaTop, seaBase, sunX, sunY] = [
    ["#62c6db", "#ffebae", "#4bb7bc", "#136b90", 144, 64],
    ["#409cdb", "#cdfff3", "#30adaf", "#115680", 274, 35],
    ["#a788bc", "#ffc380", "#5298af", "#224d81", 456, 76],
    ["#314c7d", "#f0adc7", "#50829a", "#163254", 344, 52],
  ][round];
  const sky = gradient(0, 218, high, low),
    water = gradient(96, 360, seaTop, seaBase),
    deep = gradient(90, 360, seaTop, "#0b3751");
  function pine(x, y, s) {
    local(x, y, s, () => {
      rect(-2, -24, 4, 24, "#65492d");
      path(
        [
          [-12, -5],
          [0, -45],
          [12, -5],
        ],
        "#226957",
      );
      path(
        [
          [0, -45],
          [0, -5],
          [12, -5],
        ],
        "#144b43",
      );
    });
  }
  function coast(horizon) {
    rect(0, 0, W, H, sky);
    oval(sunX, sunY, 33, 33, round === 3 ? ivory : "#ffeda1");
    if (round === 3)
      for (let i = 0; i < 36; i++)
        oval((i * 121 + 29) % W, (i * 71) % 56, 1, 1, "#ffffedaa");
    for (let j = 0; j < 5; j++) {
      const x = ((j * 186 + time * 5) % 940) - 92,
        y = 25 + (j % 3) * 17;
      for (let k = 0; k < 4; k++)
        oval(
          x + k * 18,
          y - Math.sin(k) * 9,
          21,
          k === 1 ? 14 : 7,
          "#fffae5bb",
        );
    }
    local(0, horizon, 1, () => {
      oval(648, 8, 194, 25, "#367b65");
      oval(14, 7, 130, 16, "#528e6c");
      for (let i = 0; i < 30; i++)
        pine(522 + i * 9, -4, 0.3 + (0.37 * (1 + sin(i * 18))) / 2);
      path(
        [
          [608, -14],
          [636, -14],
          [629, -68],
          [615, -68],
        ],
        ivory,
      );
      path(
        [
          [610, -32],
          [634, -32],
          [632, -48],
          [612, -48],
        ],
        coral,
      );
      rect(611, -76, 22, 10, ink, 2);
      rect(615, -75, 14, 7, sun);
      path(
        [
          [607, -76],
          [622, -87],
          [637, -76],
        ],
        coral,
      );
      rect(621, -93, 2, 9, ink);
    });
    rect(0, horizon, W, H - horizon, kind === "fish" ? deep : water);
    rect(0, horizon, W, 2, "#b8f1db");
    for (let i = 0; i < 90; i++) {
      const y =
        horizon +
        ((i * 137 + (kind === "boat" ? time * 62 : 0)) % (H - horizon));
      const x = ((i * 89) % W) + sin(time + i) * 4;
      rect(x, y, 6 + (i % 17), 1.8, "#ddf8f437", 1);
    }
  }
  let X = 380,
    Y = 198,
    mouse = null,
    keys = new Set();
  const axis = (positive, negative) =>
    Number(keys.has(positive)) - Number(keys.has(negative));
  function move(dt, speed) {
    if (mouse) {
      const dx = mouse.x - X,
        dy = kind === "photo" ? mouse.y - Y : 0;
      const f = Math.min(1, (dt * speed) / Math.max(0.01, Math.hypot(dx, dy)));
      X += dx * f;
      Y += dy * f;
    } else {
      X += axis("arrowright", "arrowleft") * speed * dt;
      Y += axis("arrowdown", "arrowup") * speed * dt;
    }
    X = clamp(X, 17, W - 17);
    Y = clamp(Y, 15, H - 15);
  }
  // Buoy positions are generated with sufficient crossing time even at the sharpest turn.
  let gateX = 280 + rand() * 200,
    gateY = 94,
    nextX = gateX > 380 ? 194 : 566;
  const half = 76 - 25 * difficulty;
  function boat(dt) {
    coast(98);
    const before = X;
    move(dt, 300);
    gateY += dt * (88 + 21 * difficulty);
    if (gateY >= 282) {
      const pass = Math.abs(X - gateX) < half;
      result(pass, pass ? "Puhas läbimine!" : "Sihi poide vahele");
      gateY -= 190;
      gateX = nextX;
      const delta = 155 + rand() * 174;
      nextX = clamp(gateX + (gateX > 380 ? -delta : delta), 90, W - 90);
    }
    rect(nextX - 43, 103, 86, 22, ink, 10);
    label("Järgmine", nextX, 118, 13, ivory);
    path(
      [
        [nextX - 5, 125],
        [nextX, 130],
        [nextX + 5, 125],
      ],
      ivory,
    );
    if (gateY >= 95) {
      const x = gateX,
        y = gateY;
      g.setLineDash([6, 7]);
      path(
        [
          [x - half, y],
          [x + half, y],
        ],
        ivory,
        2,
      );
      g.setLineDash([]);
      for (let f of [-1, 1]) {
        const bx = x + half * f;
        oval(bx, y + 3, 17, 5, "#0f395866");
        local(bx, y + sin(5 * time + f) * 2, 1, () => {
          path(
            [
              [-12, 0],
              [-6, -21],
              [6, -21],
              [12, 0],
            ],
            f < 0 ? coral : "#14d788",
          );
          rect(-10, -11, 20, 5, ivory);
          rect(-12, -1, 24, 5, ink, 2);
        });
      }
    }
    local(X, 282, 1, () => {
      g.rotate(clamp((X - before) / Math.max(dt, 0.001) / 1100, -0.3, 0.3));
      for (let i of [-1, 1])
        path(
          [
            [0, 0],
            [i * 16, 21],
            [i * 33, 56 + sin(time * 8) * 3],
          ],
          "#ffffff99",
          4,
        );
      path(
        [
          [0, -30],
          [-16, 4],
          [-11, 25],
          [11, 25],
          [16, 4],
        ],
        ink,
      );
      path(
        [
          [0, -24],
          [-12, 4],
          [-8, 20],
          [8, 20],
          [12, 4],
        ],
        "#efb76d",
      );
      path(
        [
          [0, -41],
          [0, 9],
          [26, 14],
        ],
        ivory,
      );
      path(
        [
          [-3, -35],
          [-5, 7],
          [-24, 9],
        ],
        coral,
      );
      rect(-1, -44, 3, 56, ink);
    });
  }
  let jump = -1,
    bar = 704,
    nextBar = 477;
  const speed = 227 + 53 * difficulty;
  function horse(dt) {
    coast(160);
    rect(0, 186, W, 174, "#9fca68");
    for (let j = 0; j < 10; j++)
      pine(
        ((((j * 109 - time * speed * 0.21) % 1090) + 1090) % 1090) - 50,
        210 + 12 * sin(j),
        1.2 + sin(j) * 0.41,
      );
    rect(0, 246, W, 77, "#d49658");
    rect(0, 254, W, 58, "#efbe79");
    for (let i = 0; i < 35; i++)
      rect(
        ((i * 71 + 1000 - ((time * speed) % 1000)) % 1000) - 40,
        260 + ((i * 13) % 48),
        14,
        3,
        "#9f5a3440",
        2,
      );
    if (jump >= 0) {
      jump += dt;
      if (jump >= 0.92) jump = -1;
    }
    const rise = jump < 0 ? 0 : 105 * sin((jump / 0.92) * PI);
    bar -= dt * speed;
    if (bar <= 145) {
      const clean = rise > 42;
      result(clean, clean ? "Tubli hüpe!" : "Latt kukkus");
      bar += nextBar;
      nextBar = speed * (1.75 + rand() * 0.65);
    }
    for (let x of [bar, bar + nextBar]) {
      rect(x - speed * 0.73, 288, speed * 0.54, 7, sun, 2);
      for (let y of [270, 302]) rect(x - 5, y - 50, 10, 51, ink, 2);
      path(
        [
          [x, 222],
          [x, 254],
        ],
        ivory,
        12,
      );
      for (let y of [225, 240, 254]) rect(x - 6, y, 12, 6, coral);
    }
    oval(145, 292, 49 - rise * 0.12, 7, "#71371750");
    local(145, 289 - rise, 1, () => {
      let trot = jump < 0 ? sin(time * 15) : 0.9;
      const chestnut = "#9e462b";
      for (let f of [-1, 1])
        for (let dir of [-1, 1]) {
          let a = f * 24,
            b = a + f * dir * trot * 19;
          path(
            [
              [a, -35],
              [b, -19],
              [b + dir * 6, -5],
            ],
            dir === 1 ? chestnut : "#683026",
            9,
          );
          rect(b + dir * 6 - 4, -9, 12, 7, ink, 2);
        }
      path(
        [
          [-30, -50],
          [-50, -52],
          [-69, -26 + sin(time * 12) * 6],
        ],
        ink,
        9,
      );
      oval(0, -42, 40, 19, chestnut);
      path(
        [
          [15, -47],
          [27, -78],
          [40, -84],
          [48, -71],
          [36, -40],
        ],
        chestnut,
      );
      path(
        [
          [21, -57],
          [26, -75],
          [35, -86],
        ],
        ink,
        7,
      );
      oval(47, -75, 19, 11, chestnut);
      oval(59, -73, 8, 8, "#753124");
      path(
        [
          [32, -78],
          [39, -95],
          [46, -82],
        ],
        chestnut,
      );
      oval(48, -79, 2, 2, ink);
      rect(-15, -64, 30, 22, ink, 4);
      path(
        [
          [2, -55],
          [13, -44],
          [6, -28],
        ],
        ink,
        10,
      );
      path(
        [
          [1, -61],
          [6, -83],
        ],
        "#17788b",
        18,
      );
      oval(9, -101, 12, 13, "#ffb681");
      oval(7, -109, 14, 8, sun);
      rect(-6, -109, 34, 4, sun);
      path(
        [
          [3, -80],
          [14, -66],
          [29, -73],
        ],
        ivory,
        6,
      );
    });
  }
  let depth = 0,
    casting = 0,
    caught = null;
  const names = ["Ahven", "Lest", "Räim", "Tuulehaug"];
  function spawnFish(i) {
    let dir = rand() > 0.5 ? 1 : -1;
    return {
      x: rand() * W,
      y: 145 + i * 46,
      dir,
      v: (60 + rand() * 52) * (1 + difficulty * 0.45),
      species: i,
    };
  }
  const shoal = Array.from({ length: 5 }, (_, i) => spawnFish(i));
  function swimmer(f, x, y) {
    local(x, y, 1, () => {
      g.scale(f.dir, 1);
      const id = f.species % 4,
        color = ["#f8b742", "#c79e71", "#addfe2", "#8be6ac"][id];
      path(
        [
          [-12, 0],
          [-30, -10],
          [-25, 0],
          [-30, 10],
        ],
        color,
      );
      oval(0, 0, id === 3 ? 26 : 19, id === 1 ? 13 : id === 3 ? 5 : 9, color);
      if (id === 0)
        for (let k = -10; k < 8; k += 6)
          path(
            [
              [k, -7],
              [k + 1, 1],
            ],
            "#995a27",
            3,
          );
      if (id === 3) rect(17, -1, 22, 2, color);
      oval(11, -2, 2.4, 2.4, ink);
    });
  }
  function fish(dt) {
    coast(98);
    if (!casting) move(dt, 365);
    const y0 = 95;
    depth += casting * dt * (casting === 1 ? 180 : 162);
    for (let f of shoal) {
      if (f === caught) continue;
      f.x += f.dir * f.v * dt;
      if (f.x > 740 || f.x < 20) {
        f.dir = f.x > 740 ? -1 : 1;
        f.x = clamp(f.x, 20, 740);
      }
      const y = f.y + sin(time * 2.7 + f.species) * 7;
      swimmer(f, f.x, y);
      if (
        casting === 1 &&
        Math.abs(f.x - X) < 25 &&
        Math.abs(y - y0 - depth) < 13
      ) {
        caught = f;
        casting = -1;
      }
    }
    if (depth >= 252) casting = -1;
    if (casting === -1 && depth <= 0) {
      result(
        !!caught,
        caught ? names[caught.species % 4] + "!" : "Proovi uuesti",
      );
      if (caught) Object.assign(caught, spawnFish(caught.species));
      casting = 0;
      depth = 0;
      caught = null;
    }
    path(
      [
        [X, 76],
        [X, y0 + depth],
      ],
      casting ? ivory : "#ffffff44",
      2,
    );
    if (!casting) {
      g.setLineDash([4, 7]);
      path(
        [
          [X, 100],
          [X, 346],
        ],
        "#ffffff88",
        1.5,
      );
      g.setLineDash([]);
    }
    local(X, 95 + sin(time * 3) * 2, 1, () => {
      path(
        [
          [-31, -8],
          [-22, 6],
          [24, 6],
          [35, -8],
        ],
        coral,
      );
      rect(-31, -12, 65, 5, ivory);
      rect(-17, -25, 27, 13, ivory);
      rect(-14, -22, 19, 7, ink);
      rect(-5, -33, 3, 9, ink);
    });
    if (caught) swimmer(caught, X, y0 + depth);
    else oval(X, y0 + depth, 5, 5, sun);
  }
  function newBird() {
    const dir = rand() > 0.5 ? 1 : -1;
    return {
      x: dir === 1 ? 52 : 708,
      y: 56 + rand() * 124,
      v: dir * (60 + rand() * 36 + difficulty * 39),
      phase: rand() * PI * 2,
    };
  }
  let bird = newBird(),
    focus = 0;
  const species = ["Hõbekajakas", "Merikotkas", "Kalatiir", "Kormoran"];
  function photo(dt) {
    coast(245);
    move(dt, 355);
    bird.x += bird.v * dt;
    if (bird.x > 718 || bird.x < 42) {
      bird.v *= -1;
      bird.x = clamp(bird.x, 42, 718);
    }
    const y = bird.y + sin(time * 2.7 + bird.phase) * 25;
    const i = score % 4;
    rect(18, 290, 146, 34, ink, 16);
    label(species[i], 91, 313, 16, ivory);
    local(bird.x, y, 1, () => {
      g.scale(Math.sign(bird.v), 1);
      const flap = sin(time * (i === 1 ? 4 : 8)) * 20;
      const body = [ivory, "#704128", ivory, ink][i];
      const wing = ["#607c91", "#432a21", "#8bb2c2", "#223748"][i];
      path(
        [
          [0, -2],
          [-8, -10],
          [-33, flap],
          [-6, 3],
        ],
        wing,
      );
      path(
        [
          [-7, 1],
          [-28, -1],
          [-24, 7],
        ],
        body,
      );
      oval(0, 0, 18, 6, body);
      if (i === 3)
        path(
          [
            [8, 0],
            [22, -10],
          ],
          body,
          5,
        );
      const dx = i === 3 ? 23 : 14,
        dy = i === 3 ? -11 : -5;
      oval(dx, dy, 7, 6, body);
      path(
        [
          [dx + 5, dy - 1],
          [dx + 17, dy + 1],
          [dx + 5, dy + 2],
        ],
        i === 2 ? coral : sun,
      );
      oval(dx + 1, dy - 1, 1.5, 1.5, i === 3 ? ivory : ink);
      path(
        [
          [7, 1],
          [-6, 8],
          [-29, flap - 11],
          [0, -4],
        ],
        wing,
      );
    });
    const locked = Math.hypot(X - bird.x, Y - y) < 42 - difficulty * 9;
    focus = clamp(focus + dt * (locked ? 1 : -1.45), 0, 1.65);
    for (let f of [-1, 1])
      for (let q of [-1, 1])
        path(
          [
            [X + f * 35, Y + q * 48],
            [X + f * 60, Y + q * 48],
            [X + f * 60, Y + q * 26],
          ],
          locked ? mint : ink,
          4,
        );
    oval(X, Y, 3, 3, coral);
    rect(X - 58, Y + 54, 116, 7, ink, 3);
    if (focus > 0) rect(X - 58, Y + 54, (116 * focus) / 1.65, 7, mint, 3);
    for (let k = 0; k < 51; k++) {
      let x = k * 17 - 35,
        h = 25 + sin(k * 101) * 18;
      path(
        [
          [x, 365],
          [x + sin(k + time) * 8, 360 - h],
        ],
        "#405e3e",
        3,
      );
    }
    if (focus >= 1.65) {
      result(true, species[i]);
      focus = 0;
      bird = newBird();
      rect(0, 0, W, H, "#ffffffaa");
    }
  }
  function trigger() {
    if (kind === "horse" && jump < 0) jump = 0;
    if (kind === "fish" && !casting) casting = 1;
  }
  function keyEvent(e) {
    const key = e.key.toLowerCase();
    if (!["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key))
      return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "keyup") {
      keys.delete(key);
      return;
    }
    mouse = null;
    keys.add(key);
    if (!e.repeat && (key === " " || key === "arrowup")) trigger();
  }
  function pointer(e) {
    const r = field.getBoundingClientRect();
    mouse = {
      x: ((e.clientX - r.left) * W) / r.width,
      y: ((e.clientY - r.top) * H) / r.height,
    };
    if (e.type === "pointerdown") {
      if (kind === "fish" && !casting) X = clamp(mouse.x, 17, W - 17);
      trigger();
    }
  }
  const listeners = new AbortController();
  const opts = { signal: listeners.signal, capture: true };
  window.addEventListener("keydown", keyEvent, opts);
  window.addEventListener("keyup", keyEvent, opts);
  window.addEventListener(
    "blur",
    () => {
      keys.clear();
      last = undefined;
    },
    opts,
  );
  field.addEventListener("pointermove", pointer, opts);
  field.addEventListener("pointerdown", pointer, opts);
  const game = { boat, horse, photo, fish }[kind];
  function cleanup() {
    stopped = true;
    cancelAnimationFrame(frameID);
    listeners.abort();
    field.remove();
  }
  function tick(stamp) {
    if (stopped) return;
    const dt = last === undefined ? 0 : Math.min(0.08, (stamp - last) / 1000);
    last = stamp;
    time += dt;
    game(dt);
    if (flash > 0) {
      flash -= dt;
      local(W / 2, kind === "photo" ? 310 : 40, 1, () => {
        rect(-105, -18, 210, 35, ink, 16);
        label(notice, 0, 6, 16, streak ? mint : sun);
      });
    }
    if (score >= goal) {
      cleanup();
      win();
      return;
    }
    frameID = requestAnimationFrame(tick);
  }
  status();
  frameID = requestAnimationFrame(tick);
  return cleanup;
}
