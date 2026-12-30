// One modal per visit. Pausing keeps the player, traffic and mission clock together.
let workPanel = null;
function openBench(step, solved) {
  if (workPanel) return;
  const panel = document.createElement("dialog");
  panel.id = "job-panel";
  panel.setAttribute("aria-labelledby","job-title");
  panel.innerHTML = `<style>
    #job-panel {padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;background:transparent;color:#fff}
    #job-panel::backdrop {background:#08191ec2;backdrop-filter:blur(4px)}
    #job-panel .workwrap {position:relative;display:grid;place-items:center;min-height:100%;z-index:1}
    #job-panel .workcard {width:min(640px,95vw);background:#102731;border:1px solid #ffffff44;box-shadow:0 20px 70px #0008;border-radius:20px;overflow:hidden}
    #job-panel header {display:flex;align-items:center;justify-content:space-between;padding:14px 18px;font:700 17px system-ui;gap:12px}
    #job-panel small {display:block;color:#81dfc9;font:700 11px system-ui;letter-spacing:2px;margin-bottom:4px}
    #job-panel .exitjob {background:#29434c;color:white;border:1px solid #ffffff44;border-radius:9px;padding:9px;cursor:pointer;white-space:nowrap}
  </style><div class="workwrap"><div class="workcard"><header><div><small></small><div id="job-title"></div></div>
    <button class="exitjob">Sulge · Esc</button></header></div></div>`;
  if (step.shop) panel.prepend(shopRoom());
  panel.querySelector("small").textContent = step.shop ? "KÄRDLA SELVER   /   KASSA 02" : (step.service ? "TEEABI" : drive.title.toUpperCase());
  panel.querySelector("#job-title").textContent = step.text;
  const start = performance.now();
  function leave(success) {
    if (workPanel !== panel) return;
    pausedMillis += performance.now() - start;
    workPanel = null;
    panel.close();
    panel.remove();
    keys = {};
    if (success) solved();
  }
  panel.oncancel = e => { e.preventDefault(); leave(false); };
  panel.querySelector(".exitjob").onclick = () => leave(false);
  const task = makeBenchTask(step, () => leave(true));
  panel.querySelector(".workcard").append(task);
  document.body.append(panel);
  workPanel = panel;
  keys = {};
  releaseMouseLook();
  quiet();
  panel.showModal();
  task.focus({preventScroll:true});
}
function startWork() {
  const job = drive, step = job.steps[job.step];
  if (craft || phone || !inMissionVehicle(step) || job.work || route.length || Math.abs(velocity)>=1 ||
      (step.full && job.charge<100)) return;
  openBench(step, () => {
    if (drive !== job || job.steps[job.step] !== step) return;
    // Show the catch being reeled onto the 3D quay after a successful strike.
    if (step.fish) { yaw = pi/2; job.work = step.work*.68; return; }
    if (step.say) say(step.say);
    nextStep();
  });
}
