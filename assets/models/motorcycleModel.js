import * as THREE from 'three';

const BIKE_THEMES = {
  starter: {
    bodyColor: 0xef4444,
    accentColor: 0xffffff,
    neonColor: 0x00b4ff,
    flameColor: 0x38bdf8,
    helmetColor: 0xf8fafc,
    visorColor: 0x1e293b,
    jacketColor: 0x1e293b,
    hasWinglets: false,
    hasAura: false,
    twinExhaust: false,
  },
  street: {
    bodyColor: 0x0284c7,
    accentColor: 0xffd000,
    neonColor: 0x00e5ff,
    flameColor: 0x00b4ff,
    helmetColor: 0x0ea5e9,
    visorColor: 0xffd000,
    jacketColor: 0x0f172a,
    hasWinglets: false,
    hasAura: false,
    twinExhaust: true,
  },
  sport: {
    bodyColor: 0xff1e42,
    accentColor: 0xffd000,
    neonColor: 0x00b4ff,
    flameColor: 0x00d4ff,
    helmetColor: 0xffffff,
    visorColor: 0x00b4ff,
    jacketColor: 0x0f172a,
    hasWinglets: true,
    hasAura: false,
    twinExhaust: true,
  },
  super: {
    bodyColor: 0x111827,
    accentColor: 0xffd000,
    neonColor: 0xff1e42,
    flameColor: 0xff5a1f,
    helmetColor: 0x0b0f17,
    visorColor: 0xff1e42,
    jacketColor: 0x111827,
    hasWinglets: true,
    hasAura: false,
    twinExhaust: true,
  },
  legend: {
    bodyColor: 0xffd000,
    accentColor: 0xff1e42,
    neonColor: 0xffd000,
    flameColor: 0xffea00,
    helmetColor: 0xffd000,
    visorColor: 0x00e5ff,
    jacketColor: 0x7f1d1d,
    hasWinglets: true,
    hasAura: true,
    twinExhaust: true,
  },
};

/**
 * สร้างโมเดลรถจักรยานยนต์ 3 มิติ 5 รุ่นที่มีรูปลักษณ์แตกต่างกันตามรถที่ผู้เล่นเลือก
 */
export function createMotorcycleModel(vehicleId = 'starter') {
  const theme = BIKE_THEMES[vehicleId] || BIKE_THEMES.starter;

  const root = new THREE.Group();
  const leanPivot = new THREE.Group();
  root.add(leanPivot);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: theme.bodyColor,
    metalness: vehicleId === 'legend' ? 0.72 : 0.48,
    roughness: vehicleId === 'super' ? 0.35 : 0.24,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.7,
    roughness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.2,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: theme.accentColor,
    emissive: theme.accentColor === 0xffd000 ? 0x554000 : 0x000000,
    roughness: 0.3,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: theme.neonColor,
    emissive: theme.neonColor,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.85,
  });

  function buildWheel(radius = 0.34, width = 0.18) {
    const wheelGroup = new THREE.Group();

    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.74, radius * 0.28, 12, 24),
      tireMat
    );
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.65, 16),
      chromeMat
    );
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(rim);

    const neonRim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.56, 0.022, 8, 24),
      neonMat
    );
    neonRim.rotation.y = Math.PI / 2;
    wheelGroup.add(neonRim);

    return wheelGroup;
  }

  const rearWidth = vehicleId === 'super' || vehicleId === 'legend' ? 0.28 : 0.22;
  const rearWheel = buildWheel(0.35, rearWidth);
  rearWheel.position.set(0, 0.35, 0.68);
  leanPivot.add(rearWheel);

  const frontWheel = buildWheel(0.33, 0.18);
  frontWheel.position.set(0, 0.33, -0.78);
  leanPivot.add(frontWheel);

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.62), darkMetal);
  engineBlock.position.set(0, 0.44, 0.02);
  leanPivot.add(engineBlock);

  // ตัวถังหลัก
  const fairingWidth = vehicleId === 'starter' ? 0.36 : 0.44;
  const bodyMain = new THREE.Mesh(new THREE.BoxGeometry(fairingWidth, 0.28, 0.98), bodyMat);
  bodyMain.position.set(0, 0.64, -0.04);
  leanPivot.add(bodyMain);

  // ส่วนหัวรถ
  const nose = new THREE.Mesh(new THREE.BoxGeometry(fairingWidth * 0.86, 0.24, 0.54), bodyMat);
  nose.position.set(0, 0.72, -0.58);
  nose.rotation.x = 0.36;
  leanPivot.add(nose);

  // แถบแต่งกลางตัวถัง
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 1.06), accentMat);
  stripe.position.set(0, 0.79, -0.1);
  leanPivot.add(stripe);

  // ปีกแอโรไดนามิกสำหรับ Sport / Super / Legend
  if (theme.hasWinglets) {
    [-0.28, 0.28].forEach((xOffset) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.34), accentMat);
      wing.position.set(xOffset, 0.66, -0.45);
      wing.rotation.z = xOffset > 0 ? -0.25 : 0.25;
      leanPivot.add(wing);
    });
  }

  // ชิลด์หน้า (ยกเว้น starter ที่เป็นทรง Naked Bike)
  if (vehicleId !== 'starter') {
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.25, 0.06),
      new THREE.MeshStandardMaterial({
        color: theme.neonColor,
        transparent: true,
        opacity: 0.74,
        metalness: 0.3,
        roughness: 0.1,
      })
    );
    windshield.position.set(0, 0.92, -0.63);
    windshield.rotation.x = -0.55;
    leanPivot.add(windshield);
  }

  // ไฟหน้า
  const headlight = new THREE.Mesh(
    new THREE.BoxGeometry(vehicleId === 'street' ? 0.3 : 0.24, 0.09, 0.08),
    new THREE.MeshBasicMaterial({ color: vehicleId === 'legend' ? 0xffffff : 0xfff3a1 })
  );
  headlight.position.set(0, 0.71, -0.84);
  leanPivot.add(headlight);

  // แฮนด์และโช้คหน้า
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 10), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.87, -0.46);
  leanPivot.add(handlebar);

  [-0.12, 0.12].forEach((xOffset) => {
    const fork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.024, 0.56, 8),
      vehicleId === 'super' || vehicleId === 'legend' ? accentMat : chromeMat
    );
    fork.position.set(xOffset, 0.59, -0.64);
    fork.rotation.x = -0.42;
    leanPivot.add(fork);
  });

  // เบาะและท้ายรถ
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.52), darkMetal);
  seat.position.set(0, 0.79, 0.28);
  leanPivot.add(seat);

  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.44), bodyMat);
  tailCowl.position.set(0, 0.78, 0.64);
  tailCowl.rotation.x = -0.2;
  leanPivot.add(tailCowl);

  const taillight = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.07, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xff2a4b })
  );
  taillight.position.set(0, 0.78, 0.87);
  leanPivot.add(taillight);

  // ท่อไอเสียและเปลวไฟ
  const exhaustOffsets = theme.twinExhaust ? [-0.18, 0.18] : [0.18];
  const exhaustFlames = [];
  exhaustOffsets.forEach((xOffset) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.5, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.12;
    pipe.position.set(xOffset, 0.44, 0.68);
    leanPivot.add(pipe);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(vehicleId === 'legend' ? 0.075 : 0.055, 0.38, 8),
      new THREE.MeshBasicMaterial({
        color: theme.flameColor,
        transparent: true,
        opacity: 0.88,
      })
    );
    flame.rotation.x = Math.PI / 2;
    flame.position.set(xOffset, 0.42, 1.07);
    leanPivot.add(flame);
    exhaustFlames.push(flame);
  });

  // ผู้ขับขี่
  const riderGroup = new THREE.Group();
  const jacketMat = new THREE.MeshStandardMaterial({ color: theme.jacketColor, roughness: 0.5 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.28), jacketMat);
  torso.position.set(0, 1.05, 0.12);
  torso.rotation.x = 0.48;
  riderGroup.add(torso);

  const jacketStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.3), bodyMat);
  jacketStripe.position.set(0, 1.05, 0.12);
  jacketStripe.rotation.x = 0.48;
  riderGroup.add(jacketStripe);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 18, 16),
    new THREE.MeshStandardMaterial({
      color: theme.helmetColor,
      metalness: vehicleId === 'legend' ? 0.65 : 0.25,
      roughness: 0.2,
    })
  );
  helmet.position.set(0, 1.32, -0.05);
  riderGroup.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.11, 0.16),
    new THREE.MeshStandardMaterial({
      color: theme.visorColor,
      emissive: theme.visorColor,
      emissiveIntensity: 0.35,
      metalness: 0.8,
    })
  );
  visor.position.set(0, 1.31, -0.17);
  riderGroup.add(visor);

  const helmetCrest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.28), accentMat);
  helmetCrest.position.set(0, 1.49, -0.02);
  riderGroup.add(helmetCrest);

  [-0.2, 0.2].forEach((xOffset) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.46, 8), jacketMat);
    arm.position.set(xOffset, 0.99, -0.18);
    arm.rotation.x = 1.15;
    arm.rotation.z = xOffset > 0 ? 0.2 : -0.2;
    riderGroup.add(arm);
  });

  leanPivot.add(riderGroup);

  // ไฟใต้ท้องรถ
  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 2.05),
    new THREE.MeshBasicMaterial({
      color: theme.neonColor,
      transparent: true,
      opacity: theme.hasAura ? 0.55 : 0.38,
      side: THREE.DoubleSide,
    })
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.set(0, 0.02, 0);
  root.add(underglow);

  // วงแหวนออร่ารอบรถสำหรับ Legend Bike
  if (theme.hasAura) {
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.02, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffd000,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.set(0, 0.03, 0);
    root.add(auraRing);
  }

  // เกราะพลังงาน 3 มิติ (แสดงเมื่อเก็บไอเทม SHIELD)
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.24,
      wireframe: false,
      side: THREE.DoubleSide,
    })
  );
  shieldBubble.position.set(0, 0.78, 0);
  shieldBubble.visible = false;
  root.add(shieldBubble);

  const shieldWire = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
      wireframe: true,
    })
  );
  shieldBubble.add(shieldWire);

  // วงแหวนแม่เหล็ก 3 มิติ (แสดงเมื่อเก็บไอเทม MAGNET)
  const magnetRing = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.24, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff1e42,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  magnetRing.rotation.x = -Math.PI / 2;
  magnetRing.position.set(0, 0.06, 0);
  magnetRing.visible = false;
  root.add(magnetRing);

  return {
    vehicleId,
    group: root,
    leanPivot,
    frontWheel,
    rearWheel,
    exhaustFlames,
    underglow,
    shieldBubble,
    magnetRing,
  };
}
