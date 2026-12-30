if (window.top === window) window.addEventListener("DOMContentLoaded", () => {
    const footer = document.querySelector("#options footer");
    if (!footer) return;
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.disabled = !canUseDiscord;
    label.append(box, " Discordi olek");
    if (!canUseDiscord) label.title = "Discordi rakenduse ID ei ole määratud.";
    footer.prepend(label);
    if (!canUseDiscord) return;
    const set = () => window.chrome.webview.postMessage(box.checked ? "hiiumaa.discord.on" : "hiiumaa.discord.off");
    box.addEventListener("keydown", event => { if (event.code === "Space") event.stopPropagation(); });
    box.addEventListener("change", set);
    set();
}, { once: true });
