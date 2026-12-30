// Look direction is independent from steering. Releasing the right mouse
// button centres the camera without changing the player's course.
let firstPerson = false, crouchAmount = 0;
const eyeLook = { id: null, azimuth: 0, pitch: 0 };
function isCrouching() {
  return !!(renderer && !craft && keys.u && s.foot && !s.car && !s.scooter &&
    !mapOpen && !s.jail && !intro && !shopping && !shop.open && !book.open && !hop);
}
function useEyeView() {
  return firstPerson && !craft && !mapOpen && !intro && !shopping && !wardrobeOpen && !bmwOpen;
}
function toggleFirstPerson() {
  if (!renderer || mapOpen || intro || shopping || book.open) return;
  firstPerson = !firstPerson;
  gait.yaw = null;
  gait.turn = 0;
  eyeLook.id = null;
  eyeLook.azimuth = eyeLook.pitch = 0;
  cameraHeight = null;
  say(firstPerson ? craft ? "1. isik" : "1. isik • Lohista hiire parema nupuga" : "Vaade selja tagant");
}

function allowLook() {
  return useEyeView() && !book.open && !phone && !shop.open;
}
canvas.addEventListener("contextmenu", (e) => {
  if (allowLook()) e.preventDefault();
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 2 || !allowLook()) return;
  e.stopImmediatePropagation();
  eyeLook.id = e.pointerId;
  eyeLook.x = e.clientX;
  eyeLook.y = e.clientY;
  canvas.setPointerCapture(e.pointerId);
}, true);
canvas.addEventListener("pointermove", (e) => {
  if (eyeLook.id !== e.pointerId || !allowLook()) return;
  eyeLook.azimuth = T.MathUtils.clamp(eyeLook.azimuth + (e.clientX - eyeLook.x) * .006, -2.6, 2.6);
  eyeLook.pitch = T.MathUtils.clamp(eyeLook.pitch - (e.clientY - eyeLook.y) * .005, -.76, .77);
  eyeLook.x = e.clientX;
  eyeLook.y = e.clientY;
});
canvas.addEventListener("lostpointercapture", (e) => {
  if (e.pointerId === eyeLook.id) eyeLook.id = null;
});
window.addEventListener("blur", () => { eyeLook.id = null; });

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
  return { panel, steering, needle };
}

function positionEyes(dt) {
  const car = s.car && !myCar.userData.kit?.bike;
  if (!allowLook()) eyeLook.id = null;
  if (eyeLook.id === null) {
    eyeLook.azimuth *= Math.exp(-dt*9);
    eyeLook.pitch *= Math.exp(-dt*9);
  }
  const heading = s.car ? yaw : camYaw;
  if (car) {
    camera.position.set(s.x, myCar.position.y + (myCar.userData.kit?.roof || 1.4) - .22, s.y);
    cockpit ??= buildCockpit();
    cockpit.panel.position.copy(camera.position);
    cockpit.panel.rotation.set(myCar.rotation.x, -heading, myCar.rotation.z, "YXZ");
    cockpit.steering.rotation.z = -steerNow * 1.4;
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
  const pitch = (car ? -.077 : s.foot ? -.115 : -.24) + eyeLook.pitch + T.MathUtils.clamp(slope,-.36,.36);
  camera.rotation.set(pitch, -h, 0, "YXZ");
}

// Suppress only the meshes which would surround the lens. Arms, handlebars
// and the horse's neck remain in the scene. The map and cutscenes share the
// same player models, so never leak visibility changes across frames.
function presentView() {
  if (!useEyeView()) return present();
  const car = s.car && !myCar.userData.kit?.bike;
  const hidden = car ? myCar : heroHead;
  const previous = hidden.visible;
  hidden.visible = false;
  if (car && cockpit) cockpit.panel.visible = true;
  try {
    present();
  } finally {
    hidden.visible = previous;
    if (cockpit) cockpit.panel.visible = false;
  }
}
