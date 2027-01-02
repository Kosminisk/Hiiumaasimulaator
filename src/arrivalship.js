// The car ferry of the opening scene. Model: shipmesh.js. Bow towards -z, y = 0 is the waterline.
function makeArrivalShip() {
  const ship = new T.Group(), hull = new T.Group(), ramp = new T.Group(), trim = new T.Group();
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const solid = (parent, list, y, z) => {
    const position = [], color = [], c = new T.Color();
    for (const [hex, text] of list) {
      const cm = new Int16Array(Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0)).buffer);
      c.setHex(hex);
      for (let i = 0; i < cm.length; i += 3) {
        position.push(cm[i] / 100, cm[i + 1] / 100 - y, cm[i + 2] / 100 - z);
        color.push(c.r, c.g, c.b);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    geo.computeVertexNormals();
    const mesh = model(parent, geo, paint, 0, 0, 0);
    mesh.castShadow = mesh.receiveShadow = true;
  };
  solid(hull, shipMesh.hull, 0, 0);
  // The ramp turns about its lower end on the car deck.
  const hingeY = 0.35, hingeZ = -23.62;
  ramp.position.set(0, hingeY, hingeZ);
  solid(ramp, shipMesh.ramp, hingeY, hingeZ);

  // Railings along the raised walkways at the bow, with lifebuoys on them.
  const deck = 4.07, ring = new T.TorusGeometry(0.34, 0.09, 8, 16);
  for (const side of [-1, 1]) {
    for (const x of [4.25, 5.64]) {
      for (let z = -32.4; z <= -20; z += 1.55) model(trim, cube, 0xf4f4f0, side * x, deck + 0.55, z, 0.07, 1.1, 0.07);
      for (const h of [0.6, 1.1]) model(trim, cube, 0xf4f4f0, side * x, deck + h, -26.2, 0.07, 0.07, 12.47);
    }
    for (const z of [-32.4, -20]) for (const h of [0.6, 1.1]) model(trim, cube, 0xf4f4f0, side * 4.945, deck + h, z, 1.46, 0.07, 0.07);
    for (const z of [-30.85, -23.1]) model(trim, ring, 0xe4552b, side * 5.74, deck + 0.65, z).rotation.y = pi / 2;
    model(trim, ring, 0xe4552b, side * 5.76, 2.2, -12).rotation.y = pi / 2;
  }
  compact(trim);

  const map = canvasTexture(1024, 128, (g) => {
    g.fillStyle = "#173a5e";
    g.font = "bold 96px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("HIIU TUULED", 512, 68);
  });
  const lettering = new T.MeshStandardMaterial({ map, roughness: 0.75, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const side of [-1, 1]) model(ship, new T.PlaneGeometry(7.2, 0.9), lettering, side * 5.73, 2.2, -17).rotation.y = side * pi / 2;

  ship.add(hull, ramp, trim);
  Object.assign(ship.userData, {
    deck,
    stand: [4.95, -31.7],
    length: 65.6,
    width: 11.4,
    // 0: raised for the crossing, 1: the tip about 1 m above the water, at quay level.
    setRamp: (t) => { ramp.rotation.x = -0.27 * Math.max(0, Math.min(1, t)); },
  });
  return ship;
}
