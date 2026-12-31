// Mix the existing sound envelopes through one shared set of gain nodes.
// Settings can change before the player makes the first sound.
const audioLevels = { master: 1, engine: 1, effects: 1, speech: 1, nature: 0.7 };
let audioGroups = null, audioEnabled = false;
function applyVolume(master, engineVolume, effects, speech, nature = audioLevels.nature) {
  Object.assign(audioLevels, { master, engine: engineVolume, effects, speech, nature });
  if (audioGroups)
    for (const group in audioLevels) audioGroups[group].gain.value = audioLevels[group];
}
function enableGameAudio(e) {
  if (!e.isTrusted) return;
  audioEnabled = true;
  if (audioCtx?.state === "suspended") audioCtx.resume().catch(() => {});
}
addEventListener("keydown", enableGameAudio, true);
addEventListener("pointerdown", enableGameAudio, true);
function startAudio() {
  if (audioGroups) return true;
  if (!audioEnabled && !navigator.userActivation?.hasBeenActive) return false;
  audioCtx ??= new AudioContext();
  const master = audioCtx.createGain();
  master.gain.value = audioLevels.master;
  master.connect(audioCtx.destination);
  audioGroups = { master };
  for (const group of ["engine", "effects", "speech", "nature"]) {
    const node = audioCtx.createGain();
    node.gain.value = audioLevels[group];
    node.connect(master);
    audioGroups[group] = node;
  }
  return true;
}

// Character voices. The clips come from voices.js, which make_voices.py generates.
// A line without a clip simply stays silent.
let voiceOff = false, voiceNow = null, voiceTurn = 0;
// Whose mouth moves with the current line, and a meter for how loud it is right now.
let voiceWho = null, voiceMeter = null;
const voiceWave = new Float32Array(512);
function voiceLevel() {
  if (!voiceNow || !voiceMeter) return 0;
  voiceMeter.getFloatTimeDomainData(voiceWave);
  let sum = 0;
  for (const v of voiceWave) sum += v * v;
  return Math.min(1, Math.sqrt(sum / voiceWave.length) * 6);
}
const voiceReady = {}, voiceHeard = {};
try {
  voiceOff = localStorage.hiiu1voice === "0";
} catch {}
function hushVoice() {
  voiceTurn++;
  try {
    voiceNow?.stop();
  } catch {}
  voiceNow = null;
}
function toggleVoice() {
  voiceOff = !voiceOff;
  if (voiceOff) hushVoice();
  try {
    localStorage.hiiu1voice = voiceOff ? "0" : "1";
  } catch {}
  return !voiceOff;
}
// aside: true is for speech bubbles, which ask for the same text every frame.
// It never interrupts another line and repeats itself at most every 25 seconds.
async function speak(text, aside = false, who = null, shout = false) {
  try {
    if (voiceOff || !text || typeof voiceClips === "undefined") return;
    const key = text in voiceClips ? text : text.replace(/^[^•]* • /, "");
    // Browsers allow sound only after the player has pressed something.
    if (!Object.hasOwn(voiceClips, key) || navigator.userActivation?.hasBeenActive === false) return;
    const now = performance.now();
    if (aside && (voiceNow || now - (voiceHeard[key] ?? -1e9) < 25000)) return;
    if (!startAudio()) return;
    hushVoice();
    voiceHeard[key] = now;
    voiceWho = who;
    const turn = voiceTurn, source = (voiceNow = audioCtx.createBufferSource());
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    try {
      const raw = () => Uint8Array.from(atob(voiceClips[key]), (c) => c.charCodeAt(0)).buffer;
      source.buffer = voiceReady[key] ??= await audioCtx.decodeAudioData(raw());
    } catch {
      if (voiceNow === source) voiceNow = null;
      return;
    }
    if (turn !== voiceTurn) return;
    const volume = audioCtx.createGain();
    volume.gain.value = shout ? 0.72 : aside ? 0.35 : 0.6;
    source.connect(volume).connect(audioGroups.speech);
    if (!voiceMeter) {
      voiceMeter = audioCtx.createAnalyser();
      voiceMeter.fftSize = 512;
    }
    source.connect(voiceMeter);
    source.onended = () => {
      if (voiceNow === source) voiceNow = null;
    };
    source.start();
  } catch {}
}
