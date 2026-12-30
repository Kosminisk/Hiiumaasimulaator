// Each board is deterministic for the supplied seed. Puzzle actions never use
// the 3D scenery's random stream or attach listeners outside their own panel.
function puzzleGame({ kind, root, round, level, rand, win, help, report }) {
  const difficulty = Math.min(3, Math.floor((level + round * 3) / 5));
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const el = (parent, tag, cls = "", text = "") => {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
  };
  const panel = el(root, "div", "hiiupuzzle");
  el(
    panel,
    "style",
    "",
    `
 .hiiupuzzle{width:100%;max-width:720px;container-type:inline-size;margin:auto;color:#f8eed5;font:600 15px/1.26 system-ui;user-select:none;text-align:center}
 .hiiupuzzle .layout{display:flex;align-items:center;justify-content:center;gap:3cqw}
 .hiiupuzzle .board{display:grid;background:#12343f;padding:6px;border-radius:12px;box-shadow:0 4px 0 #092833;gap:2px;box-sizing:border-box}
 .hiiupuzzle .tools{display:grid;width:160px;gap:9px;justify-items:stretch}
 .hiiupuzzle .readout{padding:10px;background:#1f4a51;border-radius:10px;font-size:14px}
 .hiiupuzzle button{all:unset;display:grid;place-items:center;box-sizing:border-box;cursor:pointer;font:inherit;line-height:1;text-align:center;background:#2c5361;border-radius:5px;color:inherit;touch-action:manipulation;min-width:0;min-height:0}
 .hiiupuzzle button:hover:not(:disabled){filter:brightness(1.23)}
 .hiiupuzzle button:focus-visible{outline:2px solid white;outline-offset:-3px}
 .hiiupuzzle .tools button{background:#ffcf5a;color:#153942;min-height:35px;padding:4px 8px;border-radius:9px;font-weight:800;font-size:14px}
 .hiiupuzzle .tools button+button{background:#c4e6d9}
 .hiiupuzzle button:disabled{cursor:default}
 .hiiupuzzle button.chosen{box-shadow:inset 0 0 0 4px #ffcf5a;filter:brightness(1.15)}
 .hiiupuzzle .wire{width:100%;height:100%;display:block;overflow:visible}
 .hiiupuzzle .lane{display:grid;grid-template-rows:repeat(5,1fr);gap:3px;padding:5px}
 .hiiupuzzle .lane span{border-radius:5px;display:grid;place-items:center;width:100%;height:100%;font-size:clamp(10px,2.1cqw,14px);line-height:1}
 .hiiupuzzle .lane .crate{color:#193739;box-shadow:inset 0 -4px 0 #0002,inset 0 2px 0 #fff4}
 .hiiupuzzle .clue{display:grid;place-items:center;font-size:clamp(10px,2cqw,14px);white-space:pre;line-height:1.04;letter-spacing:1px}
 .hiiupuzzle .checked{color:#66e8ad;background:#1e504f;border-radius:4px}
 .hiiupuzzle .patch{border-radius:2px;background:#f4e3ba;color:#835d3c}
 .hiiupuzzle .patch.filled{background:repeating-linear-gradient(45deg,#c7443b 0 3px,#da5343 4px 5px)}
 .hiiupuzzle .reference{display:block;width:100%;border-radius:7px}
 .hiiupuzzle button.piece{border-radius:2px}
 .hiiupuzzle button.piece:disabled{box-shadow:inset 0 0 0 2px #87ffe1}
 @container (max-width:545px){
 .hiiupuzzle .layout{flex-direction:column;gap:9px}
 .hiiupuzzle .tools{display:flex;align-items:center;justify-content:center;width:100%;gap:4px}
 .hiiupuzzle .tools button,.hiiupuzzle .readout{font-size:12px;min-height:31px;padding:4px}
 .hiiupuzzle .reference{width:70px}
 }
 `,
  );
  const wrap = el(panel, "div", "layout"),
    board = el(wrap, "div", "board"),
    tools = el(wrap, "div", "tools");
  const info = el(tools, "div", "readout");
  function button(parent, label, fn, cls = "") {
    const node = el(parent, "button", cls, label);
    node.type = "button";
    node.onclick = fn;
    return node;
  }
  function tool(name, fn) {
    return button(tools, name, fn);
  }
  function grid(w, h, width) {
    board.style.gridTemplateColumns = "repeat(" + w + ",minmax(0,1fr))";
    board.style.gridTemplateRows = "repeat(" + h + ",minmax(0,1fr))";
    board.style.width = "min(" + width + "px,100%)";
    board.style.aspectRatio = w + "/" + h;
  }
  let turns = 0;
  function count() {
    info.textContent = "Käike " + ++turns;
  }
  function net() {
    help(
      "Pööra juhtmeid, kuni kollase toitepunktiga on ühendatud kogu võrk. Paremklõps pöörab tagasi.",
    );
    const n = [5, 6, 6, 7][difficulty],
      total = n * n,
      source = Math.floor(n / 2) * n + Math.floor(n / 2);
    grid(n, n, 304);
    const dirs = [0, 1, 2, 3],
      bits = [1, 2, 4, 8],
      reverse = [4, 8, 1, 2];
    const neighbor = (i, d) => {
      if ((d === 1 && i % n === n - 1) || (d === 3 && i % n === 0)) return -1;
      return i + [-n, 1, n, -1][d];
    };
    const rotate = (x) => ((x << 1) & 15) | (x >> 3);
    // Random spanning tree rooted in the middle; every piece is necessary.
    const goal = Array(total).fill(0),
      tree = [source],
      edges = [];
    function visit(i) {
      for (const d of shuffle(dirs.slice())) {
        const j = neighbor(i, d);
        if (j >= 0 && j < total && !tree.includes(j)) edges.push([i, d, j]);
      }
    }
    visit(source);
    while (edges.length) {
      const [i, d, j] = edges.splice(Math.floor(rand() * edges.length), 1)[0];
      if (tree.includes(j)) continue;
      tree.push(j);
      goal[i] |= bits[d];
      goal[j] |= reverse[d];
      visit(j);
    }
    const wires = goal.map((mask) => {
      for (let k = Math.floor(rand() * 4); k > 0; k--) mask = rotate(mask);
      return mask;
    });
    const cells = list(total, (i) => {
      const node = button(board, "", () => turn(i, 1));
      node.setAttribute("aria-label", "Juhe " + (i + 1));
      node.oncontextmenu = (e) => {
        e.preventDefault();
        turn(i, 3);
      };
      return node;
    });
    function turn(i, steps) {
      while (steps--) wires[i] = rotate(wires[i]);
      count();
      paint();
    }
    function paint() {
      const live = new Set([source]);
      for (const i of live)
        for (const d of dirs) {
          const j = neighbor(i, d);
          if (wires[i] & bits[d] && wires[j] & reverse[d]) live.add(j);
        }
      cells.forEach((node, i) => {
        const color = live.has(i) ? "#7df0bf" : "#8baebb";
        const paths = ["M20 20V-2", "M20 20H42", "M20 20V42", "M20 20H-2"];
        const path = paths.filter((_, d) => wires[i] & bits[d]).join("");
        node.innerHTML =
          '<svg class="wire" viewBox="0 0 40 40"><path d="' +
          path +
          '" stroke="' +
          color +
          '" stroke-width="6"/><circle cx="20" cy="20" r="' +
          (i === source ? 9 : 5) +
          '" fill="' +
          (i === source ? "#ffd35a" : color) +
          '"/></svg>';
      });
      report("Vool jõuab " + live.size + " / " + total + " ühenduseni");
      if (live.size === total) win();
    }
    tool("Ühenda juhe", () => {
      const i = tree.find((i) => goal[i] !== wires[i]);
      if (i !== undefined) {
        wires[i] = goal[i];
        paint();
      }
    });
    info.textContent = "Vooluvõrk";
    paint();
  }
  function ferry() {
    help(
      "Vali virn ja sihtkoht, et tõsta ülemist kasti. Sorteeri kaup siltide järgi. Jäta varukohad tühjaks.",
    );
    const n = 4 + difficulty;
    const cargo = {
      1: ["Klaas", "Puit", "Vill", "Kivi", "Kruvi", "Värv", "Raam"],
      5: ["Poi", "Köis", "Mast", "Vest", "Laud", "Aer", "Kiil"],
      8: ["Foto", "Silt", "Kaart", "Kiri", "Paat", "Vaip", "Pilt"],
    };
    const goods = level === 7
      ? ["Meri", "Päike", "Koit", "Mets", "Öö", "Lumi", "Õis"]
      : shuffle(cargo[level] || ["Kala", "Mesi", "Leib", "Vill", "Õun", "Piim", "Moos"]);
    const colors = [
      "#73d3de",
      "#f9bf5b",
      "#f1947f",
      "#bef296",
      "#c7b1ee",
      "#fcf1d8",
      "#edaed9",
    ];
    const crates = shuffle(list(n * 4, (i) => i % n));
    const loads = list(n + 2, (i) => crates.slice(i * 4, i * 4 + 4));
    let selected = -1;
    const history = [];
    grid(n + 2, 1, 490);
    board.style.aspectRatio = "2 / 1";
    const lanes = list(n + 2, (i) =>
      button(board, "", () => select(i), "lane"),
    );
    function select(i) {
      if (selected === i) selected = -1;
      else if (selected < 0 || loads[i].length === 4)
        selected = loads[i].length ? i : -1;
      else move(selected, i);
      paint();
    }
    function move(a, b) {
      history.push([a, b]);
      loads[b].push(loads[a].pop());
      selected = -1;
    }
    function solved(i) {
      return loads[i].length === 4 && loads[i].every((v) => v === i);
    }
    function paint() {
      let done = 0;
      lanes.forEach((node, i) => {
        node.replaceChildren();
        node.classList.toggle("chosen", selected === i);
        for (let j = 3; j >= 0; j--) {
          const v = loads[i][j],
            cell = el(node, "span", v === undefined ? "" : "crate", goods[v]);
          cell.style.background = colors[v] || "#173944";
        }
        const label = el(node, "span", "", i < n ? goods[i] : "Varu");
        label.style.color = i < n ? colors[i] : "#fcf1d8";
        if (solved(i)) {
          done++;
          node.style.background = "#006253";
        } else node.style.background = "";
      });
      report("Last valmis " + done + " / " + n);
      info.textContent = "Tõsteid " + history.length;
      if (done === n) win();
    }
    // Clear the first unfinished berth, then uncover its nearest matching crate.
    // Two spare stacks leave room for every blocker even if both stacks are partial.
    tool("Aita tõsta", () => {
      const t = loads.findIndex((a, i) => i < n && !solved(i));
      const spare = (a, b) =>
        loads.findIndex((v, i) => i !== a && i !== b && v.length < 4);
      if (loads[t].some((v) => v !== t)) move(t, spare(t, t));
      else {
        const a = loads.findIndex((v, i) => i !== t && v.includes(t));
        move(a, loads[a].at(-1) === t ? t : spare(a, t));
      }
      paint();
    });
    tool("Võta tagasi", () => {
      if (history.length) {
        const [a, b] = history.pop();
        loads[a].push(loads[b].pop());
      }
      selected = -1;
      paint();
    });
    paint();
  }
  function knit() {
    help(
      "Koo Hiiu mustrit. Arvud näitavad järjestikuste punaste silmuste rühmi. Rühmade vahele jäta vähemalt üks tühi ruut.",
    );
    const n = 6 + difficulty,
      indices = list(n, (i) => i);
    const lines = [
      ...indices.map((y) => indices.map((x) => y * n + x)),
      ...indices.map((x) => indices.map((y) => y * n + x)),
    ];
    function clue(row) {
      const groups = row.join("").match(/1+/g);
      return groups ? groups.map((g) => g.length).join(" ") : "0";
    }
    const variants = new Map();
    for (let i = 0; i < 2 ** n; i++) {
      const row = indices.map((k) => (i >> k) & 1);
      const key = clue(row);
      if (!variants.has(key)) variants.set(key, []);
      variants.get(key).push(row);
    }
    // Accept only patterns solved by forced cells, so no guessing is required.
    function deductions(clues) {
      const known = Array(n * n).fill(-1),
        order = [];
      let prev = -1;
      while (prev !== order.length) {
        prev = order.length;
        lines.forEach((ids, i) => {
          const fits = variants
            .get(clues[i])
            .filter((row) =>
              ids.every((id, k) => known[id] < 0 || known[id] === row[k]),
            );
          ids.forEach((id, k) => {
            if (known[id] < 0 && fits.every((row) => row[k] === fits[0][k])) {
              known[id] = fits[0][k];
              order.push(id);
            }
          });
        });
      }
      return order;
    }
    let pattern, clues, order;
    for (let attempt = 0; attempt <= 40; attempt++) {
      pattern = [];
      for (let y = 0; y < n; y++) {
        const half = list(Math.ceil(n / 2), () => Number(rand() < 0.53));
        if (!half.includes(1)) half[y % half.length] = 1;
        for (let x = 0; x < n; x++)
          pattern.push(
            attempt === 40 ? Number(x <= y) : half[Math.min(x, n - 1 - x)],
          );
      }
      clues = lines.map((ids) => clue(ids.map((id) => pattern[id])));
      order = deductions(clues);
      if (order.length === n * n) break;
    }
    const states = Array(n * n).fill(0),
      labels = [],
      cells = [];
    let crossing = false;
    grid(n + 1, n + 1, 316);
    board.style.gridTemplateColumns = "72px repeat(" + n + ",1fr)";
    board.style.gridTemplateRows = "76px repeat(" + n + ",1fr)";
    el(board, "span", "clue", "✳");
    for (const x of indices)
      labels[n + x] = el(
        board,
        "span",
        "clue",
        clues[n + x].replaceAll(" ", "\n"),
      );
    for (const y of indices) {
      labels[y] = el(board, "span", "clue", clues[y]);
      for (const x of indices) {
        const i = y * n + x,
          node = button(board, "", () => toggle(i, crossing ? -1 : 1), "patch");
        node.setAttribute(
          "aria-label",
          "Rida " + (y + 1) + ", veerg " + (x + 1),
        );
        node.oncontextmenu = (e) => {
          e.preventDefault();
          toggle(i, -1);
        };
        cells.push(node);
      }
    }
    function toggle(i, value) {
      states[i] = states[i] === value ? 0 : value;
      paint();
    }
    function paint() {
      let ready = 0;
      for (const [i, node] of cells.entries()) {
        node.classList.toggle("filled", states[i] === 1);
        node.textContent = states[i] < 0 ? "×" : "";
      }
      lines.forEach((ids, i) => {
        const ok = clue(ids.map((j) => Number(states[j] === 1))) === clues[i];
        if (ok) ready++;
        labels[i].classList.toggle("checked", ok);
      });
      report("Valmis ridu ja veerge " + ready + " / " + lines.length);
      info.textContent = crossing ? "× Märgi tühjaks" : "■ Punane lõng";
      if (ready === lines.length) win();
    }
    const toolMode = tool("Märgi ristiga", () => {
      crossing = !crossing;
      toolMode.textContent = crossing ? "Koo punasega" : "Märgi ristiga";
      paint();
    });
    tool("Aita kududa", () => {
      const needed = (i) => (pattern[i] ? 1 : -1);
      const id =
        order.find((i) => states[i] && states[i] !== needed(i)) ??
        order.find((i) => !states[i]);
      if (id !== undefined) states[id] = needed(id);
      paint();
    });
    paint();
  }
  function mosaic() {
    help(
      "Taasta Hiiumaa kaart näidise järgi. Vaheta kaks tükki klõpsudega. Õiges kohas tükid lukustuvad.",
    );
    const cols = 5 + Math.ceil(difficulty / 2),
      rows = 4 + Math.floor(difficulty / 2);
    grid(cols, rows, Math.min(460, Math.floor((300 * cols) / rows)));
    const scale = 172,
      img = document.createElement("canvas");
    img.width = cols * scale;
    img.height = rows * scale;
    const c = img.getContext("2d");
    const [label, x, y, w, h] = [
      ["Hiiumaa", 0, 0, 1100, 940],
      ["Kõpu poolsaar", 20, 207, 595, 440],
      ["Kärdla ja Tahkuna", 385, 36, 710, 551],
      ["Käina ja Sõru", 375, 370, 695, 560],
    ][(level + round) % 4];
    c.drawImage(bg, x * 2, y * 2, w * 2, h * 2, 0, 0, img.width, img.height);
    // Sailboats and rhumb lines give the open-sea pieces distinct landmarks.
    c.strokeStyle = "#fffdba80";
    c.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      c.beginPath();
      c.moveTo(img.width * 0.17, img.height * 0.19);
      c.lineTo(
        img.width * 0.17 + 2000 * Math.cos(i * 0.175),
        img.height * 0.19 + 2000 * Math.sin(i * 0.175),
      );
      c.stroke();
    }
    for (let i = 0; i < cols * rows; i++) {
      const sx = ((i % cols) + 0.32 + rand() * 0.36) * scale,
        sy = (Math.floor(i / cols) + 0.32 + rand() * 0.36) * scale;
      const [r, g, b] = c.getImageData(sx, sy, 1, 1).data;
      if (b <= g - 18 || r > 162) continue;
      c.save();
      c.translate(sx, sy);
      c.scale(rand() < 0.5 ? 1 : -1, 1);
      c.fillStyle = "#153942";
      c.beginPath();
      c.moveTo(-26, 12);
      c.lineTo(26, 12);
      c.lineTo(14, 24);
      c.lineTo(-18, 24);
      c.fill();
      c.fillStyle = pick(["#fff9e3", "#ffc84b", "#ff9478"]);
      c.beginPath();
      c.moveTo(-4, -26);
      c.lineTo(-4, 8);
      c.lineTo(22, 8);
      c.fill();
      c.restore();
    }
    const url = img.toDataURL();
    const sample = el(tools, "img", "reference");
    sample.src = url;
    sample.alt = label;
    info.textContent = label;
    let order = shuffle(list(cols * rows, (i) => i)),
      selected = -1;
    const cells = order.map((_, i) =>
      button(board, "", () => choose(i), "piece"),
    );
    for (const cell of cells) {
      cell.style.backgroundImage = 'url("' + url + '")';
      cell.style.backgroundSize = cols * 100 + "% " + rows * 100 + "%";
    }
    function choose(i) {
      if (selected < 0) selected = i;
      else {
        swap(selected, i);
        selected = -1;
      }
      paint();
    }
    function swap(a, b) {
      [order[a], order[b]] = [order[b], order[a]];
    }
    function paint() {
      let fixed = 0;
      cells.forEach((node, i) => {
        const v = order[i];
        node.style.backgroundPosition =
          ((v % cols) * 100) / (cols - 1) +
          "% " +
          (Math.floor(v / cols) * 100) / (rows - 1) +
          "%";
        node.classList.toggle("chosen", i === selected);
        node.disabled = v === i;
        node.setAttribute("aria-label", "Kaarditükk " + (i + 1));
        if (v === i) fixed++;
      });
      report("Kaart taastatud " + fixed + " / " + cells.length);
      if (fixed === cells.length) win();
    }
    tool("Paiguta tükk", () => {
      const i = selected < 0 ? order.findIndex((v, i) => v !== i) : selected;
      swap(i, order[i]);
      selected = -1;
      paint();
    });
    paint();
  }
  ({ net, ferry, knit, mosaic })[kind]();
  return () => panel.remove();
}
