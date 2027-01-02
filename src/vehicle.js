const islandVehicles = {}; // Liis's surf car.
const surfPlate = "001 HII",
  surfAt = widen([78, 356, pi / 2]);
storyDrives.push({
  title: "Läänetuule järel",
  at: 8,
  offer: "Liis • Raivo ostis ära kuuri, kus mu lauda parandati. Vii laud Kõppu remonti. Võta mu auto!",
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
  const ownSurf = s.carLook?.[1] === surfPlate;
  myCar = ownSurf ? v.car : vehicle(s.carLook || [0x8c0b14, "036 HIU"]);
  // Restore Joonas's car as well after loading a save with a borrowed car.
  if (s.carLook && s.carLook[1] !== "036 HIU")
    parkCar(blenderCar(0x8c0b14, "036 HIU", "e36"), ...carStart);
  if (!ownSurf) parkCar(v.car, ...surfAt);
}
