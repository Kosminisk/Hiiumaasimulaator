// Character voices. The clips come from voices.js, which make_voices.py generates.
// A line without a clip simply stays silent.
let voiceOff = false, voiceNow = null, voiceTurn = 0;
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
async function speak(text, aside = false) {
  try {
    if (voiceOff || !text || typeof voiceClips === "undefined") return;
    const key = text in voiceClips ? text : text.replace(/^[^•]* • /, "");
    // Browsers allow sound only after the player has pressed something.
    if (!Object.hasOwn(voiceClips, key) || navigator.userActivation?.hasBeenActive === false) return;
    const now = performance.now();
    if (aside && (voiceNow || now - (voiceHeard[key] ?? -1e9) < 25000)) return;
    hushVoice();
    voiceHeard[key] = now;
    const turn = voiceTurn, source = (voiceNow = (audioCtx ??= new AudioContext()).createBufferSource());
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
    volume.gain.value = aside ? 0.35 : 0.6;
    source.connect(volume).connect(audioCtx.destination);
    source.onended = () => {
      if (voiceNow === source) voiceNow = null;
    };
    source.start();
  } catch {}
}
