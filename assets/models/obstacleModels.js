import * as THREE from 'three';

const sharedGeos = {
  coinOuter: new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20),
  coinInner: new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12),
  goldenOuter: new THREE.CylinderGeometry(0.56, 0.56, 0.14, 22),
  coneBase: new THREE.BoxGeometry(0.66, 0.09, 0.66),
  coneBody: new THREE.ConeGeometry(0.27, 0.78, 16),
  coneStripe: new THREE.CylinderGeometry(0.14, 0.19, 0.18, 16),
  crateBox: new THREE.BoxGeometry(0.82, 0.82, 0.82),
  wheel: new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12),
  truckWheel: new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12),
};

const sharedMats = {
  gold: new THREE.MeshStandardMaterial({
    color: 0xffd000,
    emissive: 0x8a6400,
    metalness: 0.78,
    roughness: 0.2,
  }),
  goldBright: new THREE.MeshStandardMaterial({
    color: 0xfff59d,
    emissive: 0xffb300,
    metalness: 0.6,
    roughness: 0.25,
  }),
  coneOrange: new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    emissive: 0x331000,
    roughness: 0.4,
  }),
  whiteStripe: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x222222,
    roughness: 0.35,
  }),
  redBarrier: new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    roughness: 0.4,
  }),
  darkWheel: new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
  }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.8,
    roughness: 0.15,
  }),
  cyanGlow: new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x0099cc,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  }),
  purpleGlow: new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  }),
  blueMat: new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x1d4ed8,
    roughness: 0.3,
  }),
  heartRed: new THREE.MeshStandardMaterial({
    color: 0xff1e42,
    emissive: 0x990020,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  }),
  crateMat: new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.65,
  }),
  potholeDark: new THREE.MeshBasicMaterial({
    color: 0x030712,
  }),
  potholeRing: new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
  }),
};

export function createCoinMesh() {
  const group = new THREE.Group();
  const outer = new THREE.Mesh(sharedGeos.coinOuter, sharedMats.gold);
  outer.rotation.x = Math.PI / 2;
  group.add(outer);

  const inner = new THREE.Mesh(sharedGeos.coinInner, sharedMats.goldBright);
  inner.rotation.x = Math.PI / 2;
  group.add(inner);

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.56, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffd000,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
    })
  );
  group.add(glowRing);
  group.position.y = 0.65;
  return group;
}

export function createGoldenCoinMesh() {
  const group = new THREE.Group();
  const outer = new THREE.Mesh(sharedGeos.goldenOuter, sharedMats.goldBright);
  outer.rotation.x = Math.PI / 2;
  group.add(outer);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.8, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffea00,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  group.add(halo);
  group.position.y = 0.85;
  return group;
}

export function createSurpriseBoxMesh() {
  const group = new THREE.Group();
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.84, 0.84),
    sharedMats.purpleGlow
  );
  group.add(cube);

  const band = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.18, 0.88),
    sharedMats.goldBright
  );
  group.add(band);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.72, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffd000,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.62;
  group.add(ring);

  group.position.y = 0.82;
  return group;
}

export function createPowerUpMesh(type) {
  const group = new THREE.Group();

  if (type === 'nitro') {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.78, 14),
      sharedMats.cyanGlow
    );
    group.add(bottle);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.24, 12),
      sharedMats.goldBright
    );
    cap.position.y = 0.5;
    group.add(cap);
  } else if (type === 'shield') {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      sharedMats.cyanGlow
    );
    group.add(orb);
  } else if (type === 'magnet') {
    const leftPole = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.5, 0.18),
      sharedMats.heartRed
    );
    leftPole.position.x = -0.2;
    group.add(leftPole);
    const rightPole = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.5, 0.18),
      sharedMats.blueMat
    );
    rightPole.position.x = 0.2;
    group.add(rightPole);
    const arch = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.18, 0.18),
      sharedMats.whiteStripe
    );
    arch.position.y = -0.26;
    group.add(arch);
  } else if (type === 'double_coin') {
    const prism = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.18, 6),
      sharedMats.purpleGlow
    );
    prism.rotation.x = Math.PI / 2;
    group.add(prism);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.22, 6),
      sharedMats.goldBright
    );
    core.rotation.x = Math.PI / 2;
    group.add(core);
  } else if (type === 'heart') {
    const left = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), sharedMats.heartRed);
    left.position.set(-0.16, 0.12, 0);
    group.add(left);
    const right = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), sharedMats.heartRed);
    right.position.set(0.16, 0.12, 0);
    group.add(right);
    const bottom = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.48, 12), sharedMats.heartRed);
    bottom.rotation.x = Math.PI;
    bottom.position.set(0, -0.14, 0);
    group.add(bottom);
  }

  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.62, 20),
    new THREE.MeshBasicMaterial({
      color: type === 'heart' ? 0xff1e42 : type === 'double_coin' ? 0xc084fc : 0x00e5ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = -0.6;
  group.add(baseRing);

  group.position.y = 0.85;
  return group;
}

export function createConeMesh() {
  const group = new THREE.Group();
  const base = new THREE.Mesh(sharedGeos.coneBase, sharedMats.coneOrange);
  base.position.y = 0.045;
  group.add(base);

  const body = new THREE.Mesh(sharedGeos.coneBody, sharedMats.coneOrange);
  body.position.y = 0.44;
  group.add(body);

  const stripe = new THREE.Mesh(sharedGeos.coneStripe, sharedMats.whiteStripe);
  stripe.position.y = 0.46;
  group.add(stripe);
  return group;
}

export function createCarMesh() {
  const group = new THREE.Group();
  const palette = [0x1d4ed8, 0xfacc15, 0xe2e8f0, 0x0ea5e9];
  const color = palette[Math.floor(Math.random() * palette.length)];
  const carPaint = new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.25 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 2.55), carPaint);
  body.position.y = 0.42;
  group.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.46, 1.35), sharedMats.glass);
  cabin.position.set(0, 0.85, 0.05);
  group.add(cabin);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
  [-0.5, 0.5].forEach((x) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.06), tailMat);
    tl.position.set(x, 0.48, 1.29);
    group.add(tl);
  });

  [
    [-0.68, 0.24, -0.78],
    [0.68, 0.24, -0.78],
    [-0.68, 0.24, 0.78],
    [0.68, 0.24, 0.78],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(sharedGeos.wheel, sharedMats.darkWheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    group.add(w);
  });

  return group;
}

export function createTruckMesh() {
  const group = new THREE.Group();
  const cargo = new THREE.Mesh(
    new THREE.BoxGeometry(1.74, 1.48, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
  );
  cargo.position.set(0, 1.08, 0.25);
  group.add(cargo);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.24, 3.62),
    sharedMats.redBarrier
  );
  stripe.position.set(0, 1.12, 0.25);
  group.add(stripe);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 1.05, 1.05),
    sharedMats.blueMat
  );
  cab.position.set(0, 0.85, -1.95);
  group.add(cab);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
  [-0.64, 0.64].forEach((x) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), tailMat);
    tl.position.set(x, 0.55, 2.07);
    group.add(tl);
  });

  [
    [-0.84, 0.32, -1.85],
    [0.84, 0.32, -1.85],
    [-0.84, 0.32, 0.2],
    [0.84, 0.32, 0.2],
    [-0.84, 0.32, 1.45],
    [0.84, 0.32, 1.45],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(sharedGeos.truckWheel, sharedMats.darkWheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    group.add(w);
  });

  return group;
}

export function createPotholeMesh() {
  const group = new THREE.Group();
  const pit = new THREE.Mesh(new THREE.CircleGeometry(0.72, 18), sharedMats.potholeDark);
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = 0.025;
  group.add(pit);

  const rim = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.86, 18), sharedMats.potholeRing);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.03;
  group.add(rim);
  return group;
}

export function createBarrierMesh() {
  const group = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.46, 0.22), sharedMats.redBarrier);
  board.position.y = 0.56;
  group.add(board);

  [-0.45, 0, 0.45].forEach((x) => {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.48, 0.24), sharedMats.whiteStripe);
    stripe.position.set(x, 0.56, 0);
    group.add(stripe);
  });

  [-0.62, 0.62].forEach((x) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.34), sharedMats.darkWheel);
    leg.position.set(x, 0.31, 0);
    group.add(leg);
  });
  return group;
}

export function createFallingCrateMesh() {
  const group = new THREE.Group();
  const crate = new THREE.Mesh(sharedGeos.crateBox, sharedMats.crateMat);
  crate.position.y = 0.41;
  group.add(crate);

  const cross = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.14, 0.86),
    sharedMats.redBarrier
  );
  cross.position.y = 0.41;
  group.add(cross);
  return group;
}

const FACTORIES = {
  coin: createCoinMesh,
  golden_coin: createGoldenCoinMesh,
  surprise_box: createSurpriseBoxMesh,
  nitro: () => createPowerUpMesh('nitro'),
  shield: () => createPowerUpMesh('shield'),
  magnet: () => createPowerUpMesh('magnet'),
  double_coin: () => createPowerUpMesh('double_coin'),
  heart: () => createPowerUpMesh('heart'),
  cone: createConeMesh,
  car: createCarMesh,
  truck: createTruckMesh,
  pothole: createPotholeMesh,
  barrier: createBarrierMesh,
  falling: createFallingCrateMesh,
};

/**
 * ObjectPool สำหรับนำ Mesh กลับมาใช้ซ้ำ ลดการสร้างและทำลายวัตถุใน Three.js
 */
export class EntityPool {
  constructor(scene) {
    this.scene = scene;
    this.pools = new Map();
  }

  acquire(poolKey) {
    const bucket = this.pools.get(poolKey);
    if (bucket && bucket.length > 0) {
      const mesh = bucket.pop();
      mesh.visible = true;
      mesh.rotation.set(0, 0, 0);
      return mesh;
    }
    const factory = FACTORIES[poolKey] || createConeMesh;
    const mesh = factory();
    this.scene.add(mesh);
    return mesh;
  }

  release(poolKey, mesh) {
    if (!mesh) return;
    mesh.visible = false;
    mesh.position.set(0, -50, 0);
    if (!this.pools.has(poolKey)) {
      this.pools.set(poolKey, []);
    }
    const bucket = this.pools.get(poolKey);
    if (bucket.length < 24) {
      bucket.push(mesh);
    } else {
      this.scene.remove(mesh);
    }
  }
}
