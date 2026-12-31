const islandVehicles = {}; // Liis's surf car and its headlight.
const surfPlate = "001 HII",
  surfAt = widen([78, 356, pi / 2]);
storyDrives.push({
  title: "Läänetuule järel",
  at: 8,
  offer: "Liis • Viid mu surfilaua Kõppu remonti? Võta mu auto!",
  pay: 65,
  steps: [
    {
      text: "Võta Ristnas surfilauaga auto",
      take: surfPlate,
      from: surfAt,
      say: "Liis • Ära siis lauda katusele unusta!",
    },
    {
      text: "Peatu Kõpu tuletorni juures",
      to: 4,
      car: true,
      stop: true,
      time: 100,
      say: "Majakavaht • Uus uim on küljes. Näita nüüd Liisile!",
    },
    {
      text: "Vii surfilaud Ristnasse",
      to: 8,
      car: true,
      stop: true,
      time: 90,
      say: "Liis • Vaata neid laineid! Täpselt õigeks ajaks.",
    },
  ],
});

function setupVehicles() {
  const v = islandVehicles;
  v.car = blenderCar(0x008e87, surfPlate, "surf");
  const shell = v.car.userData.shell;
  // A single, broad headlamp beam keeps the light count constant while driving.
  v.light = new T.SpotLight(0xffedb5, 0, 25, 0.45, 0.65, 1.45);
  v.light.position.set(0, 0.82, -1.87);
  v.light.target.position.set(0, 0, -9);
  shell.add(v.light, v.light.target);
  const ownSurf = s.carLook?.[1] === surfPlate;
  myCar = ownSurf ? v.car : vehicle(s.carLook || [0x8c0b14, "036 HIU"]);
  // Restore Joonas's car as well after loading a save with a borrowed car.
  if (s.carLook && s.carLook[1] !== "036 HIU")
    parkCar(blenderCar(0x8c0b14, "036 HIU", "e36"), ...carStart);
  if (!ownSurf) parkCar(v.car, ...surfAt);
}

function vehicleTick(dt) {
  const v = islandVehicles;
  const driving = myCar === v.car && s.car;
  const speed = driving ? Math.abs(velocity) : 0;
  v.light.intensity = driving ? 45 + Math.min(150, speed * 5) : 0;
}
