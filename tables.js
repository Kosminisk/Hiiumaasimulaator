function tableGame({ kind, root, round, level, rand, win, help, report }) {
  const pick = (a) => a[Math.floor(rand() * a.length)];
  function mix(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  function grid(cols) {
    const board = document.createElement("div");
    board.className = "deck";
    board.style.gridTemplateColumns = "repeat(" + cols + ",1fr)";
    root.append(board);
    return board;
  }
  const hard = level >= 5,
    timers = new Set();
  function later(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  }
  if (kind === "pairs") {
    help("Ava korraga kaks kaarti. Leia kõik ühesugused pildid.");
    const icons = mix(
      Array.from("⚓⛵🐟🐴🐚🦢🐦🌲☕🛟🚲⛺🌊🦭🪶🍄🫐🦉🐝🐬🐞🌻"),
    );
    const count = [8, 10, 12, 12][round] + (hard ? 2 : 0),
      deck = grid(Math.ceil(count / 2));
    let first,
      locked = false,
      found = 0,
      tries = 0;
    function score() {
      report("Paare " + found + " / " + count + "  ·  Katseid " + tries);
    }
    score();
    const cards = icons.slice(0, count);
    for (const icon of mix(cards.concat(cards))) {
      const b = action("✦", () => {
        if (locked || first === b) return;
        b.classList.add("up");
        b.textContent = icon;
        if (!first) {
          first = b;
          return;
        }
        tries++;
        if (first.textContent === icon) {
          first.disabled = b.disabled = true;
          first = null;
          found++;
          score();
          if (found === count) win();
        } else {
          locked = true;
          score();
          later(() => {
            for (const t of [b, first]) {
              t.classList.remove("up");
              t.textContent = "✦";
            }
            first = null;
            locked = false;
          }, 620);
        }
      });
      b.classList.add("tile");
      deck.append(b);
    }
  } else if (kind === "signal") {
    help(
      "Jälgi tulesid ja korda sähvatusi samas järjekorras. Eksides saad sama jada uuesti proovida.",
    );
    const board = grid(4),
      keys = [],
      goal = 5 + (hard ? 1 : 0);
    let seq = [],
      index = 0,
      completed = 0,
      showing = false;
    const prompt = document.createElement("b");
    root.prepend(prompt);
    const again = action("Näita uuesti", () => show());
    root.append(again);
    function light(b, ms) {
      b.classList.add("lit");
      later(() => b.classList.remove("lit"), ms);
    }
    function show() {
      index = 0;
      showing = true;
      again.disabled = true;
      prompt.textContent = "Vaata tulesid";
      keys.forEach((b) => (b.disabled = true));
      const delay = 700 - round * 40;
      seq.forEach((v, i) =>
        later(() => light(keys[v], delay * 0.66), 500 + i * delay),
      );
      later(
        () => {
          showing = false;
          again.disabled = false;
          keys.forEach((b) => (b.disabled = false));
          prompt.textContent = "Sinu kord";
        },
        500 + seq.length * delay,
      );
    }
    function next() {
      report("Jadasid " + completed + " / " + goal);
      seq = Array.from(
        { length: 3 + Math.floor((completed + round) / 2) },
        () => Math.floor(rand() * 4),
      );
      show();
    }
    ["▲", "●", "◆", "★"].forEach((shape, i) => {
      const b = action(shape, () => {
        if (showing) return;
        light(b, 160);
        if (i !== seq[index]) {
          showing = true;
          again.disabled = true;
          prompt.textContent = "Proovi sama jada uuesti";
          later(show, 850);
          return;
        }
        index++;
        prompt.textContent = "Õige • " + index + " / " + seq.length;
        if (index === seq.length) {
          if (++completed === goal) return win();
          showing = true;
          again.disabled = true;
          later(next, 550);
        }
      });
      b.classList.add("tile");
      keys.push(b);
      board.append(b);
    });
    next();
  } else {
    help(
      "Koosta tellimus vasakult paremale. Klõpsa igal tootel nii mitu korda, kui sedel näitab.",
    );
    const food = [
      "☕ Kohv",
      "🍞 Leib",
      "🐟 Kala",
      "🍰 Kook",
      "🍦 Jäätis",
      "🫐 Marjad",
      "🍯 Mesi",
      "🥛 Piim",
      "🍎 Õun",
    ];
    const menu = mix(food).slice(0, 6 + (hard ? 3 : 0));
    const bill = document.createElement("div");
    bill.className = "receipt";
    root.append(bill);
    const board = grid(3),
      goal = 9 + round;
    let queue = [],
      served = 0,
      miss = 0;
    function order() {
      const items = mix(menu.slice()).slice(0, 3 + (round > 1 ? 1 : 0));
      queue = items.map((label) => ({ label, n: 1 + Math.floor(rand() * 3) }));
    }
    function draw() {
      report("Tellimusi " + served + " / " + goal);
      bill.textContent = queue.map((q) => q.n + " × " + q.label).join("　");
    }
    menu.forEach((label) =>
      board.append(
        action(label, () => {
          if (queue[0].label !== label) {
            report("Esmalt " + queue[0].label + "  ·  Vigu " + ++miss);
            return;
          }
          if (!--queue[0].n) queue.shift();
          if (!queue.length) {
            if (++served === goal) return win();
            order();
          }
          draw();
        }),
      ),
    );
    order();
    draw();
  }
  return () => timers.forEach((id) => clearTimeout(id));
}
