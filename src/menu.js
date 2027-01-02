// Main menu, shown after the startup film. Game time stands still while it is open.
const startPanel = document.getElementById("start");
const { beginMenu, menuFrame, menuOpen } = (() => {
  const item = (name) => startPanel.querySelector(`[data-do="${name}"]`);
  let waiting = false, camera, sure = false, nextSceneFrame = 0;
  // The Windows program has a window of its own to close, a browser tab does not.
  const ownWindow = !!window.chrome?.webview;
  const started = () => s.stage > 0 || s.story > 0 || s.seen.length > 1 || s.gems?.length > 0 || s.journal?.task > 0;
  function beginMenu() {
    waiting = prefs.menu;
  }
  function open() {
    waiting = false;
    nextSceneFrame = 0;
    const old = started(), play = item("play");
    play.textContent = old ? "Jätka mängu" : "Alusta mängu";
    if (old) {
      const line = document.createElement("small");
      line.textContent = `Lood ${s.story}/${storyDrives.length}  ·  ${s.money} €  ·  Kristallid ${s.gems?.length || 0}/${tokens.length}`;
      play.append(line);
    }
    item("fresh").hidden = !old;
    item("real").hidden = !renderer;
    item("quit").hidden = !ownWindow;
    startPanel.classList.toggle("flat", !renderer);
    startPanel.showModal();
    play.focus();
  }
  function close() {
    startPanel.close();
    // The game clock starts here, as it does right after the film.
    pausedMillis = openingFade = performance.now();
    keys = {};
    startArrival();
  }
  function calm() {
    sure = false;
    item("fresh").textContent = "Uus mäng";
  }
  startPanel.onclick = (e) => {
    const what = e.target.closest("button")?.dataset.do;
    if (what !== "fresh") calm();
    if (what === "play") close();
    else if (what === "real" && renderer) {
      const wasOpen = mapOpen;
      startPanel.close();
      mapOpen = true;
      realIsland.enter(() => {
        mapOpen = wasOpen;
        open();
        item("real").focus();
      });
    }
    else if (what === "settings") {
      labels("AVAMENÜÜ", "Tagasi ");
      openOptions(() => {
        labels("MÄNG PAUSIL", "Jätka mängu ");
        startPanel.classList.remove("behind");
        if (startPanel.open) item("settings").focus();
      });
      startPanel.classList.add("behind");
    }
    else if (what === "quit") { save(); window.close(); }
    else if (what === "fresh") {
      if (sure) { calm(); newGame(); close(); }
      else {
        sure = true;
        item("fresh").textContent = "Kustutan vana mängu. Kindel?";
      }
    }
  };
  function labels(where, back) {
    optionsPanel.querySelector(".brand span").textContent = where;
    optionsPanel.querySelector(".resume").firstChild.data = back;
  }
  startPanel.oncancel = (e) => e.preventDefault();
  addEventListener("keydown", (e) => {
    if (!startPanel.open || optionsPanel.open) return;
    // The game must not hear these keys. A key still held from the film must not choose either.
    e.stopImmediatePropagation();
    if (e.repeat && e.key !== "Tab" && !e.key.startsWith("Arrow")) e.preventDefault();
    const key = e.key.toLowerCase(), walk = prefs.bindings.walk;
    if (key === " " || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = key === "arrowdown" || key === walk.back ? 1 :
      key === "arrowup" || key === walk.forward ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const list = [...startPanel.querySelectorAll("button:not([hidden])")];
    list[(list.indexOf(document.activeElement) + step + list.length) % list.length].focus();
  }, true);
  function menuFrame(ms) {
    if (waiting) open();
    if (!startPanel.open) return false;
    if (optionsPanel.open) return true; // The picture behind the settings stands still, as during play.
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (renderer && ms >= nextSceneFrame) {
      // A slow evening circle around Kõpu lighthouse.
      camera ??= new T.PerspectiveCamera(50, 1, 0.12, 1550);
      camera.aspect = innerWidth / Math.max(1, innerHeight);
      const turn = 2.75 + ms / 90000, x = tower.x + sin(turn) * 74, z = tower.z + cos(turn) * 74;
      camera.position.set(x, Math.max(tower.base + 13, ground(x, z) + 7), z);
      camera.lookAt(tower.x, tower.base + 9, tower.z);
      // The tower stands to the right of the menu.
      camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.17, 0, innerWidth, innerHeight);
      camera.updateProjectionMatrix();
      renderOpeningWorld(camera, true, false, ms / 1000);
      // Leave time for the dialog's input even when WebGL is running in software.
      nextSceneFrame = performance.now() + (lite ? 200 : 33);
    }
    if (renderer) drawOpeningFade(ms);
    return true;
  }
  return { beginMenu, menuFrame, menuOpen: () => waiting || startPanel.open };
})();
