// Solve through the same buttons as a player. No simulation frames needed.
window.solveBench = function solveBench() {
  const panel = document.querySelector(".hiiu-bench");
  if (!panel) throw Error("No workbench mounted");
  const find = (selector) => panel.querySelector(selector);
  const buttons = [...panel.querySelectorAll("button")];
  const slider = find("input[type=range]");
  const needle = find(".needle");
  if (find("[data-island-task]")) {
    const { islandTask } = find("[data-island-task]").dataset;
    const face = find(".island-face");
    const options = [...panel.querySelectorAll(".island-option")];
    const click = label => buttons.find(b => b.firstChild.textContent === label).click();
    const reject = () => {
      if (!panel.isConnected || find(".bench-report").textContent === "Valmis!")
        throw Error("Island task accepted an invalid choice: " + islandTask);
    };
    const baskets = {
      vaemla: ["Kraasimisse", "Kudujale", "Pesusse"],
      kala: ["Jääle", "Riiulile", "Parandusse"],
      mesi: ["Letile", "Korduskasutusse", "Kontrolli"],
    };
    const deliveries = {
      heli: ["Väike varuaku", "Tööriistad", "Sõru post"],
      laat: ["Kokkupandav iste", "Purgikast", "Hinnatahvel"],
      talv: ["Väike kuiv põhupakk", "Söödakott", "Hobuse tekk"],
    };
    const plans = {
      soru: ["Too võti", "Too fotokast", "Sea sildid", "Ava värav"],
      tuul: ["Kirjuta lipunäit üles", "Tõsta laud kuuri", "Saada Kärdlasse teade", "Lahku rannast"],
      sula: ["Pane hoiatus välja", "Tee kontrollkäik", "Pildista teelõik", "Saada aruanne"],
    };
    if (baskets[islandTask]) {
      const bucket = label => {
        if (islandTask === "vaemla") return label.includes("lõng") ? 1 : label.startsWith("Pesemata") ? 2 : 0;
        if (islandTask === "kala") return label.startsWith("Värske") ? 0 : /Rebenenud|Katkise/.test(label) ? 2 : 1;
        return /lahti/.test(label) ? 2 : label.startsWith("Täis") ? 0 : 1;
      };
      const labels = baskets[islandTask];
      const first = face.textContent;
      click(labels[(bucket(first) + 1) % labels.length]);
      reject();
      if (face.textContent !== first) throw Error("Wrong basket discarded a card");
      for (let n = 0; n < 6; n++) click(labels[bucket(face.textContent)]);
    } else if (deliveries[islandTask]) {
      click("Kinnita veos");
      reject();
      options.forEach(b => b.click());
      click("Kinnita veos");
      reject();
      if (!face.classList.contains("overload")) throw Error("Missing overload indicator");
      options.forEach(b => b.click());
      deliveries[islandTask].forEach(click);
      click("Kinnita veos");
    } else if (plans[islandTask]) {
      click("Kinnita plaan");
      reject();
      [...plans[islandTask]].reverse().forEach(click);
      click("Kinnita plaan");
      reject();
      click("Võta viimane tagasi");
      if (options.filter(b => !b.disabled).length !== 1) throw Error("Undo did not release a ticket");
      click("Alusta uuesti");
      plans[islandTask].forEach(click);
      click("Kinnita plaan");
    } else throw Error("Unknown island task: " + islandTask);
  } else if (buttons.length === 12) {
    const amount = find(".bench-hint").textContent.match(/0,(\d{2})/)[1];
    for (const digit of amount+"✓") buttons.find(b => b.textContent === digit).click();
  } else if (find(".wire")) {
    for (const left of panel.querySelectorAll('.wire[data-side="0"]')) {
      left.click();
      find(`.wire[data-side="1"][data-pin="${left.dataset.pin}"]`).click();
    }
  } else if (slider) {
    slider.value = slider.dataset.goal;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    find("[data-check]").click();
  } else if (find(".drum")) {
    buttons.sort((a,b) => Number(a.textContent)-Number(b.textContent)).forEach(b=>b.click());
  } else if (needle) {
    // Scrub one sweep until the visible float reaches each green band.
    const anim = needle.getAnimations()[0];
    anim.pause();
    for (let hit = 0; hit < 2; hit++) {
      const band = find(".zone").getBoundingClientRect();
      let aligned = false;
      for(let ms = 0; ms <= anim.effect.getTiming().duration; ms += 25){
        anim.currentTime = ms;
        const p = needle.getBoundingClientRect();
        if (p.left >= band.left && p.right <= band.right) {
          aligned = true;
          find("[data-check]").click();
          break;
        }
      }
      if (!aligned) throw Error("Could not reach green band");
    }
  } else if (find(".parcel")) {
    const hint = find(".bench-hint").textContent;
    buttons.find(b => hint.endsWith(b.textContent)).click();
  } else {
    for (const b of buttons) {
      b.click();
      if (!b.disabled) break;
    }
  }
  if (find(".bench-report").textContent !== "Valmis!") throw Error("Unsolved bench task");
}
