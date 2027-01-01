// Device preferences are separate from save files and journal backups.
// Actions map device preferences to the existing held-input slots. Fixed
// shortcuts and the alternate arrow controls are not claimed by a binding.
const keyProfiles = [
  ["walk", "Jalgsi", [
    ["forward","Edasi","w"], ["left","Vasakule","a"], ["back","Tagasi","s"],
    ["right","Paremale","d"], ["sprint","Jookse","shift"], ["jump","Hüppa"," "],
    ["crouch","Kükita","u"],
  ]],
  ["car", "Autoga", [
    ["accelerate","Gaas","w"], ["left","Pööra vasakule","a"], ["reverse","Pidur / tagurda","s"],
    ["right","Pööra paremale","d"], ["handbrake","Käsipidur"," "],
  ]],
];
const keyActions = Object.fromEntries(keyProfiles.map(([mode,,actions]) => [mode,actions]));
const takenKeys = new Set("bcefghijklmnopqrtvxyz0123456789,ä");
function assignableKey(key, mode) {
  if (mode === "car" && key === "shift") return false;
  return typeof key === "string" && !takenKeys.has(key) &&
    (key === "shift" || /^[a-zõöü ;./\[\]\\=\-]$/.test(key));
}
function loadBindings(saved) {
  return Object.fromEntries(keyProfiles.map(([mode,,actions]) => {
    const read = actions.map(([name,,slot]) => [name, assignableKey(saved?.[mode]?.[name], mode) ? saved[mode][name] : slot]);
    return [mode, Object.fromEntries(new Set(read.map(([,key]) => key)).size === actions.length
      ? read : actions.map(([name,,slot]) => [name,slot]))];
  }));
}
function boundGameKey(mode, physical) {
  if (!mode) return physical;
  if (mode === "car" && physical === "shift") return physical; // Held, it makes the car drift.
  const actions = keyActions[mode], bindings = prefs.bindings[mode];
  const active = actions.find(([name]) => bindings[name] === physical);
  if (active) return active[2];
  return actions.some(([, ,slot]) => slot === physical) ? null : physical;
}
function bindingLabel(key) {
  return key === " " ? "Tühik" : key === "shift" ? "Shift" : key.toUpperCase();
}
function drivingLabel(action) {
  if (myCar?.userData.kit?.bike) return action === "accelerate" ? "W" : "S";
  return bindingLabel(prefs.bindings.car[action]);
}
function shortBinding(k) { return k === "shift" ? "⇧" : k === " " ? "␣" : bindingLabel(k); }
function movementLabel(mode) {
  if (!mode) return "W A S D";
  const b = prefs.bindings[mode];
  return shortBinding(b.forward ?? b.accelerate) + " " + shortBinding(b.left) + " " + shortBinding(b.back ?? b.reverse) + " " + shortBinding(b.right);
}
const optionsPanel = document.getElementById("options");
let pausedMillis = 0;
const { prefs, savePrefs, openOptions, setupOptions, optionsKey, setQualityChoice } = (() => {
  const panel = optionsPanel, list = panel.querySelector(".choices"),
    note = panel.querySelector(".note"), nav = panel.querySelector("nav");
  // A new setting is one row: [id, title, default, help, then nothing for a switch,
  // a list of choices, or the lowest and highest value]. Read it as prefs.id.
  // A new group also needs a name and an icon in `sections`.
  const sections = [
    ["Graafika", '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v4M7 21h10"/>'],
    ["Heli", '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14"/>'],
    ["Juhtimine", '<path d="M8 6h8c4 0 5 4 6 11q0 5-6-1H8q-6 6-6 1C3 10 4 6 8 6Z M6 11h4m-2-2v4m7-2h.3m2-2h.3"/>'],
    ["Liides", '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M5 8h6M5 11h4M13 16h6v-4h-6z"/>'],
  ];
  sections.push(["Klahvid", '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 13h.1m4 0h.1m4 0h.1m4 0h.1M8 16h8"/>']);
  const tabs = sections.map(([name, icon]) => {
    const button = document.createElement("button");
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icon + "</svg>" + name;
    nav.append(button);
    return button;
  });
  const groups = [
    [
      ["quality", "Pildi kvaliteet", 0, "Madal vähendab varje ja rohtu. Keskmine, kõrge ja ultra kasutavad kuni 1280, 1680 või 1920 pikslit laiuses.", ["Automaatne","Kõrge","Madal","Keskmine","Ultra"]],
      ["brightness", "Heledus", 1, "Muuda mängupildi heledust. Menüüd ja tekstid jäävad sama heledaks.", .7, 1.3],
      ["weather", "Ilm", 0, "Vaheta ilma kohe või lase sellel saare kella järgi muutuda. Mängus teeb sama klahv Y.", ["Automaatne","Vihm","Selge"]],
      ["season", "Aastaaeg", 0, "Talvel katab saart lumi.", ["Suvi","Talv"]],
      ["dev", "Arendaja režiim", false, "Mängu testimiseks: raha ei saa otsa. Välja lülitades tuleb sinu päris rahakott tagasi."],
      ["reflections", "Merepeegeldused", true, "Ranniku lähedal peegelduvad vees laevad, kivid ja puud."],
      ["fog", "Ruumiline udu", true, "Puude vahelt läbi udu paistvad päikesekiired muudavad maastiku sügavamaks."],
      ["bloom", "Valguskuma", true, "Esituled, tänavalaternad ja päike heidavad pehmet kuma."],
      ["blur", "Liikumishägu", true, "Kiirel sõidul muutub teeäär kergelt uduseks. Lülita välja, kui eelistad teravat pilti."],
      ["gpuLook", "WebGPU pilditöötlus", false, "Katsetus, mis teravdab pilti ja muudab toonid kontrastsemaks. Kui WebGPU pole saadaval, kuvatakse tavaline pilt."],
      ["opening", "Näita introt", true, "Mängi avamisel Hiiumaa avafilm. Säästlikus või 2D-vaates kuvatakse ainult pealkiri."],
      ["menu", "Näita avamenüüd", true, "Mängu avamisel Jätka, Uus mäng ja Seaded. Välja lülitatuna algab mäng kohe."],
    ], [
      ["master", "Üldhelitugevus", 1, "Muuda kõigi mänguhelide tugevust korraga.", 0, 1],
      ["engine", "Mootor", 1, "Reguleeri mootori häält sõidu ajal.", 0, 1],
      ["effects", "Heliefektid", 1, "Kell, sireen, sammud, mööduvad autod ja muud tegevuste helid.", 0, 1],
      ["nature", "Loodus", .7, "Muuda tuule, mere, vihma, lindude ja külahelide tugevust.", 0, 1],
      ["speech", "Kõne tugevus", 1, "Muuda tegelaste kõne helitugevust. Subtiitrid jäävad nähtavale.", 0, 1],
      ["voices", "Tegelaste hääled", true, "Lülita tegelaste kõne sisse või välja. Mängus teeb sama klahv K."],
    ], [
      ["steering", "Rooli tundlikkus", 1, "Suurem väärtus muudab sõidukiga pööramise kiiremaks. Jalgsi liikumine ei muutu.", .7, 1.3],
      ["invert", "Vaheta vasak ja parem", false, "Vaheta roolimis- ja nooleklahvide suunad."],
      ["distance", "Kaamera kaugus", 1, "Muuda selja tagant vaate kaugust. Seina ees liigub kaamera ise lähemale. F1 vahetab vaadet.", .8, 1.35],
      ["follow", "Kaamera jälgimiskiirus", 1, "Suurem väärtus pöörab kaamera kiiremini liikumise suunda.", .65, 1.5],
      ["mouseLook", "Hiire tundlikkus", 1, "Muuda hiirega ringivaatamise kiirust nii esimese kui kolmanda isiku vaates.", .5, 1.8],
      ["invertY", "Pööra hiire Y-telg ümber", false, "Hiire alla liigutamine pöörab vaate üles, nii lohistades kui ka lukustatud hiirega."],
      ["fov", "Vaateväli", 57, "Muuda 3D-kaamera vaatevälja. Kiirus ja esimese isiku vaade võivad seda laiendada (kuni 100°).", 55, 100],
      ["viewDistance", "Vaatekaugus", 620, "Määra, kui kaugele 3D-kaamera joonistab. See ei muuda kaamera kaugust tegelasest.", 160, 1000],
    ], [
      ["hud", "Ekraanitekstide suurus", 1, "Tee eesmärk, vihjed, telefon ja minikaart suuremaks või väiksemaks.", .8, 1.25],
      ["mapFog", "Avastamata alade udu", false, "Hämarda saarekaardil ja satelliidivaates alad, kus sa pole veel käinud."],
      ["map", "Minikaart", 0, "Vali minikaardi suurus või peida see. Saarekaardi avab ikka klahv M.", ["Tavaline","Suur","Peidus"]],
      ["mapAuto", "Minikaart jalgsi peidus", true, "Minikaart ja kompass ilmuvad sõites, teekonna, töö või tagaotsimise ajal."],
      ["compass", "Kompass", true, "Näita ekraani ülaservas ilmakaari ja politsei suunda."],
      ["tips", "Klahvide meeldetuletus", 0, "Vali lühike või täielik klahvirida ekraani ülaservas.", ["Lühike","Täielik","Peidus"]],
      ["counters", "Kogumise loendur", true, "Näita minikaardi kõrval leitud kristalle ja külastatud paiku."],
    ],
  ];
  const bindRows = Object.fromEntries(keyProfiles.flatMap(([mode, group, actions]) => actions.map(([name, title]) =>
    [mode + "." + name, {mode, name, title: group + ": " + title}])));
  const bindingTab = groups.length;
  groups.push(Object.entries(bindRows).map(([id,{title}]) => [id, title, null,
    "Vali klahv, seejärel vajuta uut klahvi. Esc katkestab muutmise. Nooleklahvid töötavad edasi."]));
  const prefs = {}, all = groups.slice(0, bindingTab).flat();
  // Keep the existing stored values: 0 = auto, 1 = detail, 2 = lite.
  const qualitySteps = [0, 2, 3, 1, 4];
  const rangeSteps = {fov: 1, viewDistance: 1};
  const rangeLabels = {fov: n => n + "°", viewDistance: n => n + " m"};
  const controlScales = new Set(["steering", "distance", "follow", "mouseLook"]);
  const toControl = (n, min, max) => Math.round((n - min) / (max - min) * 100);
  const fromControl = (n, min, max) => min + (max - min) * (n / 100);
  let stored;
  try { stored = JSON.parse(localStorage.hiiuSettings); } catch {}
  for (const [id,,initial,,min,max] of all) {
    const value = stored?.[id];
    if (typeof initial === "boolean") prefs[id] = typeof value === "boolean" ? value : initial;
    else if (Array.isArray(min)) prefs[id] = Number.isInteger(value) && min[value] ? value : initial;
    else prefs[id] = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : initial;
  }
  prefs.bindings = loadBindings(stored?.bindings);
  let tab = 0, selected = 0, began = 0, autoLite = false, confirming = false, capturing = null;
  let afterResume = null;
  function savePrefs() {
    try {
      localStorage.hiiuSettings = JSON.stringify(prefs);
      note.textContent = "✓  Salvestatud";
    } catch { note.textContent = "Kehtib kuni mängu sulgemiseni"; }
  }
  function setQualityChoice(n) {
    if (n && slowFrames >= 0) autoLite = lite;
    prefs.quality = n;
    if (!renderer) return;
    slowFrames = n || autoLite ? -1 : 0;
    const low = n ? n === 2 : autoLite;
    if (low !== lite) quality(low);
    else resize();
    applyQualityResolution();
  }
  function applyQualityResolution() {
    if (!renderer) return;
    const widthLimit = prefs.quality === 3 ? 1280 : prefs.quality === 4 ? 1920 : 0;
    if (!widthLimit) return;
    const scale = Math.min(1.5, devicePixelRatio, widthLimit / innerWidth);
    renderer.setSize(innerWidth * scale, innerHeight * scale, false);
    resizePost(renderer.domElement.width, renderer.domElement.height);
  }
  function layout() {
    [mini.w, mini.h] = prefs.map === 1 ? [366, 228] : [282, 176];
    if (renderer) {
      resize();
      applyQualityResolution();
    }
  }
  function mixSound() {
    applyVolume(prefs.master, prefs.engine, prefs.effects, prefs.speech, prefs.nature);
  }
  function setupOptions() {
    prefs.voices = !voiceOff;
    autoLite = lite;
    // setupWorld installs its resize handler before this one.
    addEventListener("resize", () => {
      applyQualityResolution();
      if (panel.open) preview("resize");
    });
    setQualityChoice(prefs.quality);
    mixSound();
    layout();
    if (renderer) applyCameraPrefs();
  }
  function preview(id) {
    if (!renderer) return;
    if (id === "quality" || id === "weather" || id === "season" || !id) {
      setWeatherMode(prefs.weather);
      atmosphereTick(0);
    }
    // A craft uses its own eye point and altitude. Leave its frozen pose
    // intact while changing the on-foot camera in the pause menu.
    if (!craft && (id === "distance" || !id)) {
      animatePlayer(0);
      scene.userData.sky?.position.copy(camera.position);
    }
    applyCameraPrefs();
    updateLook();
    reflectSea();
    presentView();
  }
  function enabled(id) {
    if (tab === 1 || tab === bindingTab || id === "opening" || id === "menu") return true;
    if (id === "gpuLook") return !!renderer && !lite && !!navigator.gpu;
    return !!renderer && (!lite || !["reflections","fog","bloom","blur"].includes(id));
  }
  function select(index, scroll = false) {
    selected = index;
    Array.from(list.children).forEach((row,i) => row.classList.toggle("selected", i === index));
    const [id,title,,text] = groups[tab][index];
    panel.querySelector("aside strong").textContent = title;
    panel.querySelector("aside div").textContent = enabled(id) ? text : id === "gpuLook" && !navigator.gpu ?
      "See brauser või seade ei paku WebGPU tuge." : renderer ?
      "Vali vähemalt keskmine pildikvaliteet, et seda efekti kasutada." : "Selle seade jaoks on vaja 3D-vaadet.";
    if (scroll) list.children[index].scrollIntoView({ block:"nearest" });
  }
  const reset = panel.querySelector(".reset");
  function cancelReset() {
    confirming = false;
    reset.textContent = "↺  Taasta vaikeseaded";
  }
  function endCapture(text) {
    if (!capturing) return;
    capturing = null;
    note.textContent = text;
    refresh();
  }
  function startCapture(id) {
    const row = list.querySelector('[data-option="' + id + '"]');
    cancelReset();
    capturing = id;
    note.textContent = "Vajuta uut klahvi…";
    refresh();
    row.querySelector("button").focus({preventScroll:true});
  }
  function captureKey(e) {
    e.preventDefault();
    if (e.repeat) return;
    if (e.key === "Escape") return endCapture("Klahvi muutmine katkestatud");
    const {mode, name} = bindRows[capturing], key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey || !assignableKey(key, mode)) {
      note.textContent = mode === "car" && key === "shift" ? "Shift on autos drift. Vali teine klahv." :
        "See klahv on mängu või süsteemi jaoks varutud.";
      return;
    }
    const bindings = prefs.bindings[mode];
    const used = keyActions[mode].find(([action]) => action !== name && bindings[action] === key);
    if (used) {
      note.textContent = bindingLabel(key) + " on juba kasutusel: " + used[1] + ".";
      return;
    }
    bindings[name] = key;
    endCapture("");
    savePrefs();
  }
  function change(index, direction, value) {
    const [id,,,,min,max] = groups[tab][index];
    if (!enabled(id)) return;
    if (bindRows[id]) return startCapture(id);
    cancelReset();
    if (id === "quality") {
      const step = qualitySteps.indexOf(prefs.quality);
      setQualityChoice(qualitySteps[(step + direction + qualitySteps.length) % qualitySteps.length]);
    } else if (Array.isArray(min)) prefs[id] = (prefs[id] + direction + min.length) % min.length;
    else if (typeof prefs[id] === "boolean") prefs[id] = !prefs[id];
    else if (controlScales.has(id)) prefs[id] = fromControl(
      value ?? Math.max(0, Math.min(100, toControl(prefs[id], min, max) + direction)), min, max);
    else prefs[id] = value ?? Math.min(max, Math.max(min,
      Math.round((prefs[id] + direction * (rangeSteps[id] || .05)) * 100) / 100));
    if (id === "voices" && prefs.voices === voiceOff) toggleVoice();
    if (tab === 1) mixSound();
    else if (tab === 3) layout();
    else if (tab === 0 || ["distance","fov","viewDistance"].includes(id)) preview(id);
    savePrefs();
    refresh();
  }
  function refresh() {
    groups[tab].forEach(([id,,,,min,max], i) => {
      const row = list.children[i], value = prefs[id], disabled = !enabled(id);
      row.classList.toggle("locked",disabled);
      row.querySelectorAll("input,button").forEach(el => el.disabled = disabled);
      if (bindRows[id]) {
        const {mode, name, title} = bindRows[id], button = row.querySelector(".binding");
        const label = capturing === id ? "Vajuta uut klahvi…" : bindingLabel(prefs.bindings[mode][name]);
        button.textContent = label;
        button.setAttribute("aria-label", title + ", " + label);
      } else if (Array.isArray(min)) {
        const button = row.querySelector(".value");
        button.textContent = min[value];
        button.setAttribute("aria-label", groups[tab][i][1] + ", " + min[value]);
      } else if (typeof value === "boolean") row.querySelector(".switch").setAttribute("aria-checked", String(value && !disabled));
      else {
        const input = row.querySelector("input"), scaled = controlScales.has(id);
        input.value = scaled ? toControl(value, min, max) : value;
        input.style.setProperty("--fill", (input.valueAsNumber - input.min) / (input.max - input.min) * 100 + "%");
        row.querySelector("output").textContent = scaled ? input.value : rangeLabels[id]?.(value) ?? Math.round(value * 100) + "%";
      }
    });
    select(selected);
  }
  function showTab(i) {
    endCapture("");
    tab = i;
    if (!renderer) note.textContent = i === 1 || i === bindingTab ? "" : "Vajab 3D-vaadet";
    selected = 0;
    cancelReset();
    tabs.forEach((button,j) => button.setAttribute("aria-pressed", String(j === tab)));
    list.replaceChildren();
    groups[i].forEach(([id,title,initial,,min,max], index) => {
      const row = document.createElement("div");
      row.className = "row";
      row.dataset.option = id;
      const label = document.createElement("span"), controls = document.createElement("div");
      label.textContent = title;
      controls.className = "adjust";
      row.append(label,controls);
      const button = (text, name, type, step) => {
        const b = document.createElement("button");
        b.className = type;
        b.setAttribute("aria-label",name);
        b.textContent = text;
        b.onclick = () => change(index,step);
        controls.append(b);
        return b;
      };
      if (bindRows[id]) {
        button("",title,"binding",1);
      } else if (Array.isArray(min)) {
        button("‹",title + ", eelmine","prev",-1);
        button("",title,"value",1);
        button("›",title + ", järgmine","next",1);
      } else if (typeof initial === "boolean") {
        button("",title,"switch",1).setAttribute("role","switch");
      } else {
        const range = document.createElement("input");
        if (controlScales.has(id)) {
          Object.assign(range, {type:"range", min:0, max:100, step:1});
        } else Object.assign(range,{type:"range",min,max,step:rangeSteps[id] || .05});
        range.setAttribute("aria-label",title);
        range.oninput = () => change(index,0,range.valueAsNumber);
        controls.append(range,document.createElement("output"));
      }
      row.onpointerenter = () => select(index);
      row.addEventListener("focusin", () => select(index));
      row.onclick = e => {
        select(index);
        if (!e.target.closest("button,input") && typeof min !== "number") change(index,1);
      };
      list.append(row);
    });
    list.scrollTop = 0;
    refresh();
  }
  function openOptions(onResume = null) {
    if (panel.open) return;
    afterResume = onResume;
    began = performance.now();
    releaseMouseLook();
    keys = {};
    quiet();
    note.textContent = "";
    prefs.voices = !voiceOff;
    if (!prefs.quality) autoLite = lite;
    canvas.style.visibility = renderer ? "hidden" : "";
    vehicleSounds.quiet();
    panel.showModal();
    ambience.pause();
    showTab(renderer ? 0 : 1);
    panel.focus({preventScroll:true});
  }
  function resume() {
    if (!panel.open) return;
    endCapture("");
    const delta = performance.now() - began;
    pausedMillis += delta;
    if (race) race.start += delta;
    panel.close();
    canvas.style.visibility = "";
    keys = {};
    // Restore the opener before another key can arrive; the dialog's close event runs later.
    const restore = afterResume;
    afterResume = null;
    restore?.();
  }
  function optionsKey(e) {
    if (panel.open) {
      if (capturing) { captureKey(e); return true; }
      const k = e.key;
      if (k === "Tab") return true;
      if (k === "Enter" && e.target === panel) {
        e.preventDefault();
        if (!e.repeat) change(selected,1);
        return true;
      }
      if (k === "Escape" || k === ",") { e.preventDefault(); if (!e.repeat) resume(); }
      else if (k === "ArrowDown" || k === "ArrowUp") {
        e.preventDefault();
        select((selected + (k === "ArrowDown" ? 1 : -1) + list.children.length) % list.children.length,true);
        list.children[selected].querySelector("input,button:not(.prev)")?.focus({preventScroll:true});
      } else if (k === "ArrowLeft" || k === "ArrowRight") {
        e.preventDefault();
        if (tab !== bindingTab) change(selected,k === "ArrowLeft" ? -1 : 1);
      } else if (tabs[k - 1]) showTab(k - 1);
      return true;
    }
    // A held movement key must be pressed again after closing the menu.
    if (!bmwOpen && !wardrobeOpen && e.repeat && !keys[e.key.toLowerCase()] && /^(w|a|s|d|e|shift| |arrow(up|down|left|right))$/i.test(e.key) && !mapOpen) return true;
    if (intro || shop.open || aid.open || shopping || bmwOpen || wardrobeOpen || (mapOpen && renderer)) return false;
    if (e.key !== "Escape" && e.key !== ",") return false;
    e.preventDefault();
    if (!e.repeat) {
      if (keysOpen || phone) keysOpen = phone = false;
      else openOptions();
    }
    return true;
  }
  tabs.forEach((button,i) => button.onclick = () => showTab(i));
  panel.oncancel = e => { e.preventDefault(); if (capturing) endCapture("Klahvi muutmine katkestatud"); else resume(); };
  panel.addEventListener("pointerdown", e => {
    if (e.target === panel) panel.focus({preventScroll:true});
  });
  panel.querySelector(".resume").onclick = resume;
  reset.onclick = () => {
    endCapture("");
    if (!confirming) {
      confirming = true;
      reset.textContent = "Taasta kõik seaded?";
      return;
    }
    for (const [id,,initial] of all) prefs[id] = initial;
    prefs.bindings = loadBindings();
    if (voiceOff) toggleVoice();
    setQualityChoice(0);
    mixSound();
    layout();
    preview();
    cancelReset();
    refresh();
    savePrefs();
  };
  return { prefs,savePrefs,openOptions,setupOptions,optionsKey,setQualityChoice };
})();
