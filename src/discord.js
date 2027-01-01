// The native host alone talks to Discord. Send fixed codes, never save data.
function setupDiscord(host = location.protocol === "file:" && window.chrome?.webview) {
  if (!host || window.top !== window) return;
  const control = document.createElement("label");
  control.className = "discord";
  control.title = "Näita Discordis mänguaega ja tegevust. Valik jääb selles arvutis meelde.";
  const box = document.createElement("input"), status = document.createElement("span");
  box.type = "checkbox";
  box.setAttribute("aria-label", "Jaga Discordis tegevust ja mänguaega");
  status.setAttribute("role", "status");
  control.append(box, "Discordi olek", status);
  optionsPanel.querySelector(".resume").before(control);

  let timer, last = "";
  function activity() {
    if (openingActive || menuOpen()) return "menu";
    if (mapOpen) return "map";
    if (race) return "race";
    if (workPanel) return "work";
    if (craft) return craft.kind === "plane" ? "plane" : craft.kind === "boat" ? "boat" : "chute";
    if (s.foot) return "walk";
    if (s.ride) return "ride";
    if (s.scooter) return "scooter";
    return s.car ? "car" : "cycle";
  }
  function tick() {
    const code = box.checked ? activity() : "off";
    if (code !== last) {
      host.postMessage("hiiumaa.discord." + code);
      last = code;
    }
    if (box.checked && optionsPanel.open) host.postMessage("hiiumaa.discord.status");
  }
  function apply() {
    clearInterval(timer);
    status.textContent = box.checked ? "Ootan Discordi" : "Väljas";
    tick();
    if (box.checked) timer = setInterval(tick, 2000);
  }
  host.addEventListener("message", ({data}) => {
    if (!box.checked) return;
    if (data === "discord.ready") status.textContent = "Ühendatud";
    if (data === "discord.waiting") status.textContent = "Ootan Discordi";
  });
  box.onchange = () => {
    try { localStorage.setItem("hiiumaaDiscord", box.checked ? "on" : "off"); } catch {}
    apply();
  };
  try { box.checked = localStorage.getItem("hiiumaaDiscord") === "on"; } catch {}
  apply();
}
