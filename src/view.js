// Free look changes the lens, not the character or the steering. The third-
// person walking axes follow the visible camera.
let firstPerson = false, crouchAmount = 0;
const eyeLook = { id: null, azimuth: 0, pitch: 0 };
const orbitLook = { azimuth: 0, pitch: 0, toAzimuth: 0, toPitch: 0 };
let mouseLookRequest = null, mouseLookOwned = false, mouseLookLeaving = false, mouseLookFallback = false;
function isCrouching() {
  return !!(renderer && !craft && (keys.u || kneeling()) && s.foot && !s.car && !s.scooter &&
    !mapOpen && !s.jail && !intro && !shopping && !shop.open && !aid.open && !book.open && !hop);
}
function useEyeView() {
  return firstPerson && !craft && !mapOpen && !intro && !shopping && !wardrobeOpen && !bmwOpen;
}
function stopLookDrag() {
  const pointer = eyeLook.id;
  eyeLook.id = null;
  if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
}
function toggleFirstPerson() {
  if (!renderer || mapOpen || intro || shopping || book.open) return;
  firstPerson = !firstPerson;
  gait.yaw = null;
  gait.turn = 0;
  stopLookDrag();
  eyeLook.azimuth = eyeLook.pitch = 0;
  orbitLook.azimuth = orbitLook.pitch = orbitLook.toAzimuth = orbitLook.toPitch = 0;
  cameraHeight = null;
  const mode = firstPerson ? "1. isik" : "3. isik";
  say(craft ? mode : mode + (isMouseLookLocked() ? " • Liiguta hiirt" : " • Klõpsa keskele või vajuta F2"));
}

function useOrbitView() {
  return !firstPerson && !craft && !intro && !s.jail && !shopping && !wardrobeOpen && !bmwOpen;
}
function lookInputMode() {
  if (!renderer || openingActive || menuOpen() || mapOpen || book.open || phone || keysOpen || shop.open || aid.open ||
      optionsPanel.open || workPanel || community.panel.open || sagaPage.open || s.jail || heroControlsLocked()) return null;
  return useEyeView() ? "eyes" : useOrbitView() ? "orbit" : null;
}
function isMouseLookLocked() {
  return document.pointerLockElement === canvas;
}
function releaseMouseLook() {
  stopLookDrag();
  if (mouseLookRequest) mouseLookRequest.cancelled = true;
  if (isMouseLookLocked() && !mouseLookLeaving) {
    mouseLookLeaving = true;
    keys = {};
    document.exitPointerLock?.();
  }
}
function mouseLookDenied(request) {
  if (!request || mouseLookRequest !== request) return;
  mouseLookRequest = null;
  if (!request.cancelled && lookInputMode()) {
    mouseLookFallback = true;
    say("Hiir jäi vabaks. Vaatamiseks hoia paremat hiirenuppu ja lohista.");
  }
}
function captureMouseLook() {
  if (!lookInputMode()) return false;
  if (isMouseLookLocked() || mouseLookRequest) return true;
  stopLookDrag();
  const request = mouseLookRequest = { cancelled: false };
  try {
    if (typeof canvas.requestPointerLock !== "function") mouseLookDenied(request);
    else canvas.requestPointerLock()?.catch?.(() => mouseLookDenied(request));
  } catch {
    // Embedded previews may forbid pointer lock, but normal RMB still works.
    mouseLookDenied(request);
  }
  return true;
}
function syncMouseLook() {
  if ((isMouseLookLocked() || mouseLookRequest || eyeLook.id !== null) && !lookInputMode())
    releaseMouseLook();
}
function mouseLookKey(e) {
  if (!(isMouseLookLocked() || (mouseLookRequest && !mouseLookRequest.cancelled))) {
    if (e.key !== "F2" || !lookInputMode()) return false;
    e.preventDefault();
    if (!e.repeat) captureMouseLook();
    return true;
  }
  if (e.key !== "Escape" && e.key !== "F2") return false;
  e.preventDefault();
  if (!e.repeat) releaseMouseLook();
  return true;
}
document.addEventListener("pointerlockchange", () => {
  if (isMouseLookLocked()) {
    const request = mouseLookRequest;
    mouseLookRequest = null;
    // Ignore a grant that arrived just after the user opened an overlay.
    if (!request || request.cancelled || !lookInputMode()) return releaseMouseLook();
    mouseLookOwned = true;
    mouseLookFallback = false;
    say("Vaba hiirevaade • Esc vabastab hiire");
  } else {
    mouseLookLeaving = false;
    if (mouseLookOwned) {
      mouseLookOwned = false;
      keys = {};
    }
  }
});
document.addEventListener("pointerlockerror", () => mouseLookDenied(mouseLookRequest));
document.addEventListener("visibilitychange", () => { if (document.hidden) releaseMouseLook(); });

// Keep the game's animated lens and apply the chosen base angle as zoom.
// The startup and menu use separate cameras, while binoculars own their lens.
function applyCameraPrefs() {
  const ordinary = !intro && !craft?.scope;
  const far = ordinary ? prefs.viewDistance : 620;
  const nativeFov = camera.fov, radians = Math.PI / 360;
  const target = Math.max(55, Math.min(100, Math.max(57, nativeFov) + prefs.fov - 57));
  const zoom = ordinary && prefs.fov !== 57 && target !== nativeFov ? Math.tan(nativeFov * radians) / Math.tan(target * radians) : 1;
  if (camera.far === far && camera.zoom === zoom) return;
  camera.far = far;
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
}
function updateCameraOrbit(dt) {
  applyCameraPrefs();
  if (eyeLook.id !== null && lookInputMode() !== eyeLook.mode) stopLookDrag();
  const blend = 1 - Math.exp(-dt * (isMouseLookLocked() ? 30 : 19));
  orbitLook.azimuth += (orbitLook.toAzimuth - orbitLook.azimuth) * blend;
  orbitLook.pitch += (orbitLook.toPitch - orbitLook.pitch) * blend;
  // Wrap both values together only after settling so fast drags keep their direction.
  if (Math.abs(orbitLook.toAzimuth - orbitLook.azimuth) < 0.001) {
    orbitLook.toAzimuth = Math.atan2(sin(orbitLook.toAzimuth), cos(orbitLook.toAzimuth));
    orbitLook.azimuth = orbitLook.toAzimuth;
  }
  if (Math.abs(orbitLook.toPitch - orbitLook.pitch) < 0.001) orbitLook.pitch = orbitLook.toPitch;
}
function moveLook(mode, dx, dy, locked) {
  const sensitivity = prefs.mouseLook ?? 1;
  dx *= sensitivity;
  dy *= sensitivity * (prefs.invertY ? -1 : 1);
  if (mode === "orbit") {
    orbitLook.toAzimuth += dx * .006;
    orbitLook.toPitch = T.MathUtils.clamp(orbitLook.toPitch + dy * .0045, -.28, .64);
    // Relative mouse input should be reflected in the next movement step, not
    // caught up to by the old dragged-camera easing.
    if (locked) orbitLook.azimuth = orbitLook.toAzimuth;
  } else {
    const next = eyeLook.azimuth + dx * .006;
    eyeLook.azimuth = locked ? Math.atan2(sin(next), cos(next)) : T.MathUtils.clamp(next, -2.6, 2.6);
    eyeLook.pitch = T.MathUtils.clamp(eyeLook.pitch - dy * .005, -.76, .77);
  }
}
document.addEventListener("mousemove", (e) => {
  if (!mouseLookOwned || mouseLookLeaving || !isMouseLookLocked()) return;
  const mode = lookInputMode();
  if (mode) moveLook(mode, e.movementX || 0, e.movementY || 0, true);
  else releaseMouseLook();
});
canvas.addEventListener("contextmenu", (e) => {
  if (lookInputMode()) e.preventDefault();
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 2 || isMouseLookLocked()) return;
  const mode = lookInputMode();
  if (!mode) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  stopLookDrag();
  Object.assign(eyeLook, { id: e.pointerId, mode, x: e.clientX, y: e.clientY });
  canvas.setPointerCapture(e.pointerId);
}, true);
canvas.addEventListener("pointermove", (e) => {
  if (eyeLook.id !== e.pointerId) return;
  if (!(e.buttons & 2) || lookInputMode() !== eyeLook.mode) return stopLookDrag();
  moveLook(eyeLook.mode, e.clientX - eyeLook.x, e.clientY - eyeLook.y, false);
  eyeLook.x = e.clientX;
  eyeLook.y = e.clientY;
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(type, (e) => {
    if (e.pointerId === eyeLook.id && (type !== "pointerup" || !(e.buttons & 2))) stopLookDrag();
  });
window.addEventListener("blur", releaseMouseLook);

// The parked cars have opaque windows. Use a lightweight interior while
// driving and restore the exterior model after drawing the frame.
let cockpit;
function buildCockpit() {
  const panel = new T.Group(), steering = new T.Group();
  panel.visible = false;
  scene.add(panel);
  const dark = 0x141b20, trim = 0x40525c;
  model(panel, cube, dark, .24, -.55, -.79, 1.94, .36, .44);
  model(panel, cube, trim, .24, -.432, -.56, 1.9, .019, .025);
  model(panel, rounded(.46, .22, .08, .054), dark, 0, -.346, -.635);
  const dial = new T.TorusGeometry(.074, .005, 6, 24);
  for (const x of [-.098, .098]) model(panel, dial, trim, x, -.345, -.578);
  const needle = new T.Group();
  needle.position.set(.098, -.345, -.572);
  model(needle, cube, new T.MeshBasicMaterial({ color: 0xf55c35 }), 0, .029, 0, .007, .063, .004);
  model(panel, cube, 0xc80013, -.09, -.314, -.576, .007, .057, .005).rotation.z = -.37;
  model(steering, new T.TorusGeometry(.181, .016, 9, 36), dark, 0, 0, 0);
  model(steering, rounded(.135, .089, .045, .031), trim, 0, 0, 0);
  for (let i=0; i<3; i++) {
    const angle = i * 2 * pi / 3 + pi / 2;
    rod(steering, dark, [0,0,0], [.18*cos(angle),-.18*sin(angle),0], .015);
  }
  compact(steering);
  compact(panel);
  steering.position.set(0, -.379, -.408);
  steering.rotation.x = -.35;
  panel.add(needle, steering);
  const sleeves = [-1, 1].map((f) => {
    // A forearm from the lap to the rim. Its far end follows the wheel.
    const arm = new T.Group(), cloth = new T.MeshStandardMaterial({ roughness: .9 });
    model(arm, new T.CylinderGeometry(.034, .05, .3, 14).rotateX(pi/2), cloth, 0, 0, -.2);
    model(arm, round, heroLook.tone, 0, 0, -.375, .04, .036, .052);
    model(arm, new T.CylinderGeometry(.027, .032, .06, 12).rotateX(pi/2), heroLook.tone, 0, 0, -.335);
    panel.add(arm);
    return { f, arm, cloth };
  });
  return { panel, steering, needle, sleeves };
}
function holdWheel({ steering, sleeves }) {
  const { coat, top } = samaaria[s.outfit || 0].look, turn = Math.max(-1.1, Math.min(1.1, steering.rotation.z));
  for (const { f, arm, cloth } of sleeves) {
    cloth.color.setHex(top === "jacket" ? coat : heroLook.tone);
    const a = (f > 0 ? .7 : pi - .7) + turn, up = .185 * sin(a);
    const dx = .185 * cos(a) - f * .27, dy = steering.position.y + up * .94 + .56, dz = steering.position.z + .03 - up * .34 + .06;
    const long = Math.hypot(dx, dy, dz);
    arm.scale.set(1, 1, long / .375);
    arm.position.set(f * .27, -.56, -.06);
    arm.rotation.set(Math.asin(dy / long), Math.atan2(-dx, -dz), 0, "YXZ");
  }
}

function positionEyes(dt) {
  const car = s.car && !myCar.userData.kit?.bike;
  if (eyeLook.id === null && !isMouseLookLocked()) {
    eyeLook.azimuth *= Math.exp(-dt*9);
    eyeLook.pitch *= Math.exp(-dt*9);
  }
  const heading = s.car ? yaw : camYaw;
  if (car) {
    camera.position.set(s.x, myCar.position.y + (myCar.userData.kit?.roof || 1.4) - .22, s.y);
    cockpit ??= buildCockpit();
    cockpit.panel.position.copy(camera.position);
    cockpit.panel.rotation.set(myCar.rotation.x, -heading, myCar.rotation.z, "YXZ");
    cockpit.steering.rotation.z = wheelTurn();
    holdWheel(cockpit);
    cockpit.needle.rotation.z = 2.1 - Math.min(1, Math.abs(velocity)/52) * 4.2;
  } else {
    heroHead.getWorldPosition(camera.position);
    camera.position.y += .035;
    // Keep the eye on this side of shelves, doors and walls, even when
    // the rider leans far forward over the handlebars.
    const dx = camera.position.x - s.x, dz = camera.position.z - s.y;
    for (let f = .25; f <= 1; f += .25) {
      if (!blocked(s.x + dx*f, s.y + dz*f)) continue;
      camera.position.x = s.x + dx*(f-.25);
      camera.position.z = s.y + dz*(f-.25);
      break;
    }
  }
  const h = heading + eyeLook.azimuth;
  const slope = car ? myCar.rotation.x : Math.atan2(
    ground(s.x+3*sin(h),s.y-3*cos(h))-ground(s.x,s.y),3
  );
  // The lens follows the raised rider; keep the road above the handlebars visible.
  const pitch = (car ? -.077 : s.foot ? -.115 : -.24 + wheelie.angle * .27) + eyeLook.pitch + T.MathUtils.clamp(slope,-.36,.36);
  camera.rotation.set(pitch, -h, 0, "YXZ");
}

// Suppress only the meshes which would surround the lens. Arms, handlebars
// and the horse's neck remain in the scene. The map and cutscenes share the
// same player models, so never leak visibility changes across frames.
function presentView() {
  applyCameraPrefs();
  if (!useEyeView()) return present();
  const car = s.car && !myCar.userData.kit?.bike;
  const hidden = car ? myCar : heroHead;
  const previous = hidden.visible, body = avatar.visible;
  hidden.visible = false;
  if (car) avatar.visible = false;
  if (car && cockpit) cockpit.panel.visible = true;
  try {
    present();
  } finally {
    hidden.visible = previous;
    avatar.visible = body;
    if (cockpit) cockpit.panel.visible = false;
  }
}
