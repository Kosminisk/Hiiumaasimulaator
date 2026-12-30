// The dialog owns focus and Escape. All other controls live on this one node.
// CSS moves the float so closing the dialog also stops the animation.
function makeBenchTask(step, finish) {
  const root = document.createElement("section");
  root.className = "hiiu-bench";
  root.tabIndex = 0;
  const kind = step.fish ? "fish" : step.dog && !step.prop ? "dog" : step.prop;
  const pick = (n) => Math.floor(Math.random() * n);
  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  root.innerHTML = `<style>
 .hiiu-bench{--teal:#70eed1;--sun:#ffda77;--ink:#10293b;box-sizing:border-box;font:600 clamp(13px,2.4vw,16px)/1.32 system-ui;color:#f7fdff;background:linear-gradient(145deg,#193c4b,#102338);padding:clamp(9px,2.5vw,18px);border-radius:16px;max-height:calc(96vh - 112px);overflow:auto;text-align:center;outline-offset:-3px}
 .hiiu-bench *{box-sizing:border-box}
 .hiiu-bench .bench-title{letter-spacing:.13em;text-transform:uppercase;font-size:.81em;color:var(--teal);margin-bottom:5px}
 .hiiu-bench .bench-hint{margin-bottom:12px}
 .hiiu-bench .bench-report{color:var(--sun);min-height:1.4em;font-size:.91em;margin-top:10px}
 .hiiu-bench button{font:inherit;position:relative;cursor:pointer;background:#2e5062;color:white;border:1px solid #618393;border-radius:10px;padding:8px 4px;box-shadow:0 3px #0b1c28;min-height:38px;min-width:0;touch-action:manipulation;transition:background .12s}
 .hiiu-bench button:hover:not(:disabled),.hiiu-bench button:focus-visible{background:#386981;outline:2px solid white;outline-offset:1px}
 .hiiu-bench button:active{transform:translateY(2px)}
 .hiiu-bench button[aria-pressed=true],.hiiu-bench button[data-check]{background:var(--sun);color:var(--ink);border-color:#ffebaf}
 .hiiu-bench button:disabled{background:var(--teal);color:var(--ink);cursor:default;border-color:transparent;opacity:1}
 .hiiu-bench .bench-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
 .hiiu-bench .loom{display:grid;grid-template-columns:1fr 30% 1fr;gap:7px 0}
 .hiiu-bench .loom svg{grid-column:2;grid-row:1/5;height:100%;width:100%;min-height:0;align-self:stretch}
 .hiiu-bench .wire{font-size:1.1em}
 .hiiu-bench .dial{color:var(--teal);font:bold 2em monospace;background:#091c28;border-radius:12px;padding:14px;letter-spacing:.05em}
 .hiiu-bench input[type=range]{width:100%;accent-color:var(--teal);height:34px;margin:12px 0}
 .hiiu-bench .drum{position:relative;margin:0 auto;width:min(51vw,205px);aspect-ratio:1;border:8px solid #456474;border-radius:50%;background:radial-gradient(circle,#91baaf 7%,#0d202f 8% 19%,#284b59 20% 27%,#152c40 28% 58%,#0c2131 59%)}
 .hiiu-bench .drum button{position:absolute;width:24%;aspect-ratio:1;border-radius:50%;min-height:0;padding:0;translate:-50% -50%}
 .hiiu-bench .track{height:74px;border-radius:12px;overflow:hidden;position:relative;margin:15px 0;background:repeating-linear-gradient(90deg,#0c2838 0 9%,#1d4357 9% 10%)}
 .hiiu-bench .zone{position:absolute;width:28%;height:100%;background:#359779;border-inline:3px solid var(--teal);display:grid;place-items:center}
 .hiiu-bench .needle{width:6px;position:absolute;top:3%;height:94%;border-radius:5px;background:#ffe291;box-shadow:0 0 8px #fca932;animation:benchSweep 1.65s ease-in-out infinite alternate}
 @keyframes benchSweep{from{left:1%}to{left:96%}}
 .hiiu-bench [data-check]{padding-inline:19px}
 .hiiu-bench .parcel{background:linear-gradient(90deg,#805535 44%,#a97545 44% 56%,#805535 56%);border-color:#d6a46a}
 .hiiu-bench .parcel span{display:inline-block;background:#ffedc9;color:#3e281b;font:bold 1em monospace;padding:4px 5px;border-radius:3px}
 </style><div class="bench-title"></div><div class="bench-hint"></div><div class="bench-area"></div><div class="bench-report" role="status"></div>`;
  const area = root.querySelector(".bench-area"),
    report = root.querySelector(".bench-report");
  const say = (text) => (report.textContent = text);
  function title(name, hint) {
    root.querySelector(".bench-title").textContent = name;
    root.querySelector(".bench-hint").textContent = hint;
  }
  let done = false,
    key = () => false;
  function solve() {
    if (done) return;
    done = true;
    say("Valmis!");
    finish();
  }
  function button(label, act, parent = area) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = () => {
      if (!done) act(b);
    };
    parent.append(b);
    return b;
  }
  function check(label, act) {
    const b = button(label, act);
    b.dataset.check = "";
    key = (k) => {
      if (k !== " " && k !== "Enter") return false;
      b.click();
      return true;
    };
    return b;
  }
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "Tab") return;
    e.stopPropagation();
    if (e.repeat && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      return;
    }
    if (!done && key(e.key)) e.preventDefault();
  });
  if (step.payment) {
    const price = 45 + pick(50);
    const money = n => "0," + n + " €";
    title("Proovimakse  /  Kohuke", "Kontrolli hinda ja sisesta kassasse " + money(price));
    area.className += " bench-grid";
    let typed = "";
    for (const digit of "123456789←0✓") button(digit, () => key(digit));
    key = k => {
      if (k === "Backspace" || k === "←") typed = typed.slice(0,-1);
      else if (k === "Enter" || k === "✓") {
        if (typed === String(price)) solve();
        else { typed = ""; say("Hind ei klapi. Proovi uuesti."); }
        return true;
      } else if (/^[0-9]$/.test(k)) typed = (typed+k).slice(-2);
      else return false;
      say(money(typed.padStart(2,"0")) + "   •   ✓ Kinnita");
      return true;
    };
    say("Sisesta summa sentides.");
  } else if (kind === "terminal" || kind === "battery") {
    title(
      kind === "terminal" ? (step.shop ? "Kassa  /  Võrgusõlm" : "Keskväljak  /  Võrgusõlm") : "Varutoide  /  Aku",
      "Ühenda sama märgiga pesad. Vali üks pesa kummaltki poolt.",
    );
    area.className += " loom";
    area.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>';
    const svg = area.firstChild,
      pins = ["▲", "✚", "◆", "●"],
      left = shuffle(pins),
      right = shuffle(pins);
    if (left.join("") === right.join("")) right.push(right.shift());
    let first = null,
      count = 0;
    [left, right].forEach((list, col) =>
      list.forEach((pin, row) => {
        const b = button(pin, () => {
          if (first) {
            const a = first;
            first = null;
            a.setAttribute("aria-pressed", "false");
            if (a.dataset.side !== b.dataset.side) {
              if (a.dataset.pin !== pin) return say("Märgid ei ühti. Vali uus paar.");
              a.disabled = b.disabled = true;
              const y1 = 12.5 + 25 * left.indexOf(pin),
                y2 = 12.5 + 25 * right.indexOf(pin);
              svg.insertAdjacentHTML(
                "beforeend",
                `<path d="M0 ${y1} C52 ${y1} 48 ${y2} 100 ${y2}" fill="none" stroke="${["#ffcd68", "#66ecd0", "#e7a5fe", "#8dbfff"][pins.indexOf(pin)]}" stroke-width="4" vector-effect="non-scaling-stroke"/>`,
              );
              say(++count + " / 4 ühendust");
              if (count === 4) solve();
              return;
            }
          }
          first = b;
          b.setAttribute("aria-pressed", "true");
          say("Leia teiselt poolt " + pin);
        });
        b.className = "wire";
        b.dataset.pin = pin;
        b.dataset.side = col;
        b.style.gridColumn = 1 + 2 * col;
        b.style.gridRow = row + 1;
      }),
    );
    say("0 / 4 ühendust");
  } else if (kind === "radio" || kind === "lamp") {
    const radio = kind === "radio",
      goal = 20 + pick(64),
      unit = radio ? " MHz" : "°";
    const label = (n) => (radio ? ((900 + n) / 10).toFixed(1).replace(".", ",") + unit : n + unit);
    title(
      radio ? "Hiiumaa  /  Rannaraadio" : "Tuletorn  /  Valgusvihk",
      (radio ? "Leia sagedus " : "Suuna valgus märgile ") + label(goal),
    );
    area.innerHTML = '<div class="dial"></div><input type="range" min="0" max="100" step="1" value="5">';
    const slider = area.querySelector("input");
    slider.dataset.goal = goal;
    slider.setAttribute("aria-label", radio ? "Sagedus" : "Suund");
    function tune() {
      const n = Number(slider.value);
      area.firstChild.textContent = label(n);
      slider.setAttribute("aria-valuetext", label(n));
      say(n === goal ? "Märk leitud! Vajuta Enter." : "←  →  Täppishäälestus");
    }
    slider.oninput = tune;
    tune();
    check(radio ? "Kinnita sagedus" : "Süüta tuli", () =>
      Number(slider.value) === goal ? solve() : say("Siht on " + label(goal) + ". Täpsusta nooltega."),
    );
    const confirm = key;
    key = (k) => {
      if (k !== "ArrowLeft" && k !== "ArrowRight") return confirm(k);
      slider.value = Number(slider.value) + (k === "ArrowLeft" ? -1 : 1);
      tune();
      return true;
    };
  } else if (kind === "wheel" || kind === "sign") {
    title(
      step.service ? "Mootor  /  Kinnitused" : kind === "wheel" ? "Rattatöökoda  /  Rumm" : "Teeviit  /  Kinnitused",
      "Keera poldid kinni numbrite järjekorras 1–5.",
    );
    area.className += " drum";
    const offset = pick(5);
    let next = 1;
    for (let n = 1; n <= 5; n++) {
      const a = ((offset + 2 * (n - 1)) * Math.PI * 2) / 5;
      const b = button(n, () => {
        if (n !== next) return say("Järgmisena keera polti " + next + ".");
        b.disabled = true;
        if (++next === 6) solve();
        else say("Järgmine polt on " + next);
      });
      b.style.left = 50 + 34 * Math.sin(a) + "%";
      b.style.top = 50 - 34 * Math.cos(a) + "%";
    }
    say("Alusta poldist 1.");
  } else if (["fish", "cafe", "flag"].includes(kind)) {
    const [name, act] =
      kind === "fish"
        ? ["Lehtma  /  Ahvenapüük", "Haagi kala"]
        : kind === "flag"
          ? ["Heltermaa  /  Lipumast", "Tõmba köit"]
          : ["Keskväljak  /  Kohvik", "Peata vool"];
    title(name, "Vajuta nuppu või tühikut, kui kollane joon jõuab rohelisse alasse.");
    area.innerHTML = '<div class="track"><div class="zone">✓</div><div class="needle"></div></div>';
    const zone = area.querySelector(".zone"),
      needle = area.querySelector(".needle");
    let hits = 0;
    zone.style.left = 16 + pick(40) + "%";
    check(act, () => {
      const p = needle.getBoundingClientRect(),
        r = zone.getBoundingClientRect();
      const x = p.left + p.width / 2;
      if (!r.width || x < r.left || x > r.right) return say("Proovi uuesti! Tabamusi " + hits + " / 2");
      if (++hits === 2) return solve();
      zone.style.left = parseInt(zone.style.left) > 35 ? "10%" : "62%";
      say("1 / 2  •  Veel üks tabamus!");
    });
    say("0 / 2 tabamust");
  } else if (kind === "ball" || kind === "dog") {
    const dog = kind === "dog",
      target = pick(9);
    title("Kärdla  /  Pitsu", dog ? "Leia Pitsule maius." : "Leia põõsast Pitsu pall.");
    area.className += " bench-grid";
    for (let i = 0; i < 9; i++) {
      const b = button("🌿", () => {
        if (i === target) {
          b.textContent = dog ? "🦴" : "⚽";
          solve();
          return;
        }
        b.textContent = "·";
        b.disabled = true;
        const dx = (target % 3) - (i % 3),
          dy = Math.floor(target / 3) - Math.floor(i / 3);
        say(
          "Pitsu juhatab " +
            (dy < 0 ? "üles " : dy > 0 ? "alla " : "") +
            (dx < 0 ? "vasakule" : dx > 0 ? "paremale" : ""),
        );
      });
      b.setAttribute("aria-label", "Põõsas " + (i + 1));
    }
    say("Vali põõsas ja jälgi vihjeid.");
  } else {
    const noun = kind === "bag" ? "kott" : kind === "buoy" ? "poi" : "pakk";
    const prefix = shuffle(["KÕP", "KÄR", "SÕR", "KAL", "HEL"])[0],
      base = 11 + pick(78);
    const codes = shuffle(Array.from({ length: 9 }, (_, i) => prefix + "-" + (base + i)));
    const target = codes[pick(9)];
    title("Hiiumaa  /  Tähised", "Leia " + noun + " tähisega " + target);
    area.className += " bench-grid";
    for (const code of codes) {
      const b = button("", () => {
        if (code === target) return solve();
        b.disabled = true;
        say("Vale tähis. Leia " + target + ".");
      });
      b.className = "parcel";
      const tag = document.createElement("span");
      tag.textContent = code;
      b.append(tag);
    }
    say("Kontrolli numbrit hoolikalt.");
  }
  return root;
}
