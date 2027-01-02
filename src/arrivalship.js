function makeArrivalShip() {
  const g = new T.Group();
  model(g, cube, 0xe8e4da, 0, 2, 0, 9, 3, 30);
  g.userData = { deck: 3.5, stand: [0, -13], length: 30, width: 9, setRamp() {} };
  return g;
}
