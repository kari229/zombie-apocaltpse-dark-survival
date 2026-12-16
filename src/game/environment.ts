import * as THREE from 'three';
import { createBuildingFacadeTexture, createGroundTexture } from './textures';
import { LevelConfig } from './types';

export interface ObstacleCollider {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface ToxicPool {
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Mesh;
}

export interface BuiltEnvironment {
  group: THREE.Group;
  obstacles: ObstacleCollider[];
  toxicPools: ToxicPool[];
  flickerLights: Array<{ light: THREE.PointLight; base: number; phase: number }>;
  disposables: Array<{ dispose: () => void }>;
}

function mat(
  color: number,
  roughness = 0.78,
  metalness = 0.08,
  emissive = 0x000000,
  emissiveIntensity = 0,
) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

export function buildLevelEnvironment(
  level: LevelConfig,
  maxAnisotropy: number,
  enableShadows: boolean,
): BuiltEnvironment {
  const group = new THREE.Group();
  const obstacles: ObstacleCollider[] = [];
  const toxicPools: ToxicPool[] = [];
  const flickerLights: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Extended terrain beyond playable arena so horizon fades cleanly into fog
  const groundTex = createGroundTexture(level.theme, maxAnisotropy);
  disposables.push(groundTex);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.9,
    metalness: 0.05,
  });
  const groundGeo = new THREE.PlaneGeometry(220, 220);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = enableShadows;
  group.add(ground);
  disposables.push(groundGeo, groundMat);

  // Subtle arena boundary ring / hazard edge
  const R = level.arenaRadius;
  const accentHex = `#${level.accentLightColor.toString(16).padStart(6, '0')}`;
  const facadeTex = createBuildingFacadeTexture(accentHex);
  disposables.push(facadeTex);

  const buildingMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.82,
    metalness: 0.1,
  });
  const concreteMat = mat(0x2d333f, 0.88, 0.06);
  const darkMetalMat = mat(0x1f242d, 0.4, 0.78);
  const woodMat = mat(0x4a3222, 0.86, 0.04);
  const crimsonGlowMat = mat(0xef4444, 0.25, 0.1, 0xef4444, 1.8);
  const bioGlowMat = mat(0x10b981, 0.2, 0.1, 0x10b981, 1.6);
  const amberGlowMat = mat(0xf59e0b, 0.25, 0.1, 0xf59e0b, 1.6);
  disposables.push(
    buildingMat,
    concreteMat,
    darkMetalMat,
    woodMat,
    crimsonGlowMat,
    bioGlowMat,
    amberGlowMat,
  );

  // Helper to place a police cruiser prop (3-part composite)
  const addPoliceCar = (x: number, z: number, rotY: number, damaged = false) => {
    const car = new THREE.Group();
    car.position.set(x, 0, z);
    car.rotation.y = rotY;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.4), mat(0x111827, 0.4, 0.5));
    chassis.position.y = 0.56;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 2.2), mat(0xf8fafc, 0.45, 0.2));
    cabin.position.set(0, 1.18, -0.1);
    const barRed = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.24), crimsonGlowMat);
    barRed.position.set(-0.36, 1.56, -0.1);
    const barBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.14, 0.24),
      mat(0x3b82f6, 0.2, 0.1, 0x2563eb, 1.8),
    );
    barBlue.position.set(0.36, 1.56, -0.1);
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12);
    const wheelMat = mat(0x090b0f, 0.9, 0.05);
    [
      [-1.05, 0.36, 1.35],
      [1.05, 0.36, 1.35],
      [-1.05, 0.36, -1.35],
      [1.05, 0.36, -1.35],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      car.add(w);
    });
    if (damaged) car.rotation.z = 0.09;
    car.add(chassis, cabin, barRed, barBlue);
    group.add(car);
    obstacles.push({ x, z, radius: 1.85, height: 1.7 });
  };

  // Helper to place streetlamp with flickering light
  const addLamp = (x: number, z: number, color: number, phase: number, addLight: boolean) => {
    const lamp = new THREE.Group();
    lamp.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 5.4, 8), darkMetalMat);
    pole.position.y = 2.7;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), darkMetalMat);
    arm.position.set(0.45, 5.3, 0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      mat(color, 0.2, 0, color, 2.2),
    );
    bulb.position.set(0.9, 5.15, 0);
    lamp.add(pole, arm, bulb);
    if (addLight) {
      const pt = new THREE.PointLight(color, 18, 22, 1.6);
      pt.position.set(0.9, 4.9, 0);
      lamp.add(pt);
      flickerLights.push({ light: pt, base: 18, phase });
    }
    group.add(lamp);
    obstacles.push({ x, z, radius: 0.35, height: 5.5 });
  };

  // Helper for Dead/Pine Horror Trees (4-part composite)
  const addTree = (x: number, z: number, scale = 1, dead = false) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.38 * scale, 3.4 * scale, 7),
      woodMat,
    );
    trunk.position.y = 1.7 * scale;
    tree.add(trunk);

    if (dead) {
      for (let b = 0; b < 3; b++) {
        const branch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06 * scale, 0.12 * scale, 1.8 * scale, 6),
          woodMat,
        );
        branch.position.set(0, (2.6 + b * 0.4) * scale, 0);
        branch.rotation.z = (b % 2 === 0 ? 1 : -1) * 0.7;
        branch.rotation.y = b * 2.1;
        tree.add(branch);
      }
    } else {
      const pineMat = mat(0x132a1b, 0.9, 0.02);
      for (let layer = 0; layer < 3; layer++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((1.8 - layer * 0.38) * scale, 2.4 * scale, 7),
          pineMat,
        );
        cone.position.y = (3.2 + layer * 1.4) * scale;
        tree.add(cone);
      }
    }
    group.add(tree);
    obstacles.push({ x, z, radius: 0.55 * scale, height: 4.5 * scale });
  };

  // Perimeter ring of environment-matched silhouettes so the arena has rich depth
  const perimeterCount = 24;
  for (let i = 0; i < perimeterCount; i++) {
    const angle = (i / perimeterCount) * Math.PI * 2;
    const dist = R + 5.5 + (i % 3) * 3.5;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;

    if (level.theme === 'forest') {
      addTree(px, pz, 1.3 + (i % 3) * 0.3, false);
    } else if (level.theme === 'cemetery') {
      if (i % 2 === 0) {
        addTree(px, pz, 1.25, true);
      } else {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.8, 0.6), concreteMat);
        wall.position.set(px, 1.4, pz);
        wall.lookAt(0, 1.4, 0);
        group.add(wall);
      }
    } else if (level.theme === 'kingdom' || level.theme === 'boss_citadel') {
      const spire = new THREE.Group();
      spire.position.set(px, 0, pz);
      const col = new THREE.Mesh(
        new THREE.ConeGeometry(1.9, 12 + (i % 4) * 3, 5),
        mat(0x18121e, 0.6, 0.3),
      );
      col.position.y = 6;
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7, 0.35), crimsonGlowMat);
      vein.position.set(0, 3.5, 0.8);
      spire.add(col, vein);
      spire.lookAt(0, 0, 0);
      group.add(spire);
    } else {
      const w = 6 + (i % 3) * 2.5;
      const h =
        level.theme === 'hospital' || level.theme === 'lab'
          ? 7.5
          : 9 + (i % 4) * 4.5;
      const d = 6 + ((i + 1) % 3) * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingMat);
      b.position.set(px, h / 2, pz);
      b.lookAt(0, h / 2, 0);
      group.add(b);
    }
  }

  // Interior cover obstacles & landmarks tailored to each of the 10 levels
  if (level.theme === 'street' || level.theme === 'ruined_city') {
    addPoliceCar(-9, -7, 0.45, level.theme === 'ruined_city');
    addPoliceCar(11, 8, -0.75, true);
    addPoliceCar(-12, 13, 1.1, level.theme === 'ruined_city');
    addLamp(-10, -12, 0xfde68a, 0.2, true);
    addLamp(12, -10, 0xffedd5, 1.7, true);
    addLamp(-12, 14, 0xfde68a, 3.1, false);
    addLamp(14, 12, level.accentLightColor, 4.2, true);

    // Concrete roadblocks & dumpsters
    [
      [6, -11],
      [-7, 10],
      [15, -2],
      [-16, -2],
    ].forEach(([bx, bz], idx) => {
      const block = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 1.1), concreteMat);
      block.position.set(bx, 0.58, bz);
      block.rotation.y = idx * 0.6;
      group.add(block);
      obstacles.push({ x: bx, z: bz, radius: 1.35, height: 1.2 });
    });
  } else if (level.theme === 'hospital') {
    // Narrow corridor columns & medical gurneys
    const coords = [
      [-9, -9],
      [9, -9],
      [-9, 9],
      [9, 9],
      [0, -15],
      [0, 15],
      [-16, 0],
      [16, 0],
    ];
    coords.forEach(([px, pz], i) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 2.4), concreteMat);
      pillar.position.set(px, 3.1, pz);
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.28, 2.46), crimsonGlowMat);
      band.position.set(px, 4.8, pz);
      group.add(pillar, band);
      obstacles.push({ x: px, z: pz, radius: 1.55, height: 6.2 });
      if (i < 3) {
        const pt = new THREE.PointLight(0xef4444, 15, 20, 1.5);
        pt.position.set(px, 4.6, pz);
        group.add(pt);
        flickerLights.push({ light: pt, base: 15, phase: i * 2.1 });
      }
    });
  } else if (level.theme === 'cemetery') {
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.3;
      const rad = 9 + (i % 3) * 6.5;
      const gx = Math.cos(ang) * rad;
      const gz = Math.sin(ang) * rad;
      const tomb = new THREE.Group();
      tomb.position.set(gx, 0, gz);
      const stone = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.65, 0.42), concreteMat);
      stone.position.y = 0.82;
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.16), concreteMat);
      cross.position.y = 1.9;
      tomb.add(stone, cross);
      tomb.rotation.y = ang + Math.PI / 2;
      group.add(tomb);
      obstacles.push({ x: gx, z: gz, radius: 0.78, height: 1.8 });
    }
    addLamp(-8, -8, 0x38bdf8, 0.5, true);
    addLamp(10, 9, 0x38bdf8, 2.4, true);
    addTree(-14, 12, 1.15, true);
    addTree(14, -12, 1.2, true);
  } else if (level.theme === 'school') {
    // School bus & locker banks
    const bus = new THREE.Group();
    bus.position.set(-10, 0, -9);
    bus.rotation.y = 0.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 7.6), mat(0xca8a04, 0.6, 0.2));
    body.position.y = 1.45;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 7.2), mat(0xfef08a, 0.5, 0.1));
    roof.position.y = 2.75;
    bus.add(body, roof);
    group.add(bus);
    obstacles.push({ x: -10, z: -9, radius: 2.8, height: 2.9 });

    [
      [10, -8],
      [10, 8],
      [-11, 11],
      [0, 15],
    ].forEach(([lx, lz], i) => {
      const lockers = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.1, 0.9), mat(0x334155, 0.5, 0.4));
      lockers.position.set(lx, 1.05, lz);
      lockers.rotation.y = i * 0.7;
      group.add(lockers);
      obstacles.push({ x: lx, z: lz, radius: 1.4, height: 2.1 });
    });
    addLamp(8, -6, 0xf59e0b, 1.0, true);
    addLamp(-8, 12, 0xf59e0b, 2.8, true);
  } else if (level.theme === 'forest') {
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rad = 9.5 + (i % 3) * 6.5;
      addTree(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.95 + (i % 3) * 0.2, i % 4 === 0);
    }
    const campLight = new THREE.PointLight(0x34d399, 14, 24, 1.5);
    campLight.position.set(0, 4, 0);
    group.add(campLight);
    flickerLights.push({ light: campLight, base: 14, phase: 0.7 });
  } else if (level.theme === 'lab') {
    // Glowing Cryo-Vats + Toxic Hazard Pools
    [
      [-10, -10],
      [10, -10],
      [-10, 10],
      [10, 10],
    ].forEach(([vx, vz], idx) => {
      const vat = new THREE.Group();
      vat.position.set(vx, 0, vz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.6, 12), darkMetalMat);
      base.position.y = 0.3;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.8, 12), bioGlowMat);
      tube.position.y = 1.9;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.15, 0.45, 12), darkMetalMat);
      cap.position.y = 3.5;
      vat.add(base, tube, cap);
      group.add(vat);
      obstacles.push({ x: vx, z: vz, radius: 1.3, height: 3.7 });
      if (idx < 3) {
        const pt = new THREE.PointLight(0x10b981, 16, 20, 1.5);
        pt.position.set(vx, 2.5, vz);
        group.add(pt);
        flickerLights.push({ light: pt, base: 16, phase: idx * 1.4 });
      }
    });

    if (level.hasToxicTraps) {
      [
        [-6, 0],
        [6, 0],
        [0, -9],
        [0, 10],
      ].forEach(([tx, tz]) => {
        const poolGeo = new THREE.CircleGeometry(2.6, 24);
        const poolMat = new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x16a34a,
          emissiveIntensity: 1.4,
          roughness: 0.15,
          transparent: true,
          opacity: 0.82,
        });
        const pool = new THREE.Mesh(poolGeo, poolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(tx, 0.03, tz);
        group.add(pool);
        toxicPools.push({ x: tx, z: tz, radius: 2.5, mesh: pool });
        disposables.push(poolGeo, poolMat);
      });
    }
  } else if (level.theme === 'military') {
    // Sandbag bunkers, watchtowers, ammo crates
    [
      [-10, -10],
      [10, -10],
      [-10, 10],
      [10, 10],
    ].forEach(([mx, mz], i) => {
      const bunker = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 1.4), mat(0x57534e, 0.9, 0.05));
      bunker.position.set(mx, 0.75, mz);
      bunker.rotation.y = (i * Math.PI) / 4;
      group.add(bunker);
      obstacles.push({ x: mx, z: mz, radius: 1.65, height: 1.5 });
    });
    const crateMat = mat(0x3f6212, 0.75, 0.2);
    [
      [0, -15],
      [0, 15],
      [-16, 0],
      [16, 0],
    ].forEach(([cx, cz]) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 2.0), crateMat);
      crate.position.set(cx, 1.0, cz);
      group.add(crate);
      obstacles.push({ x: cx, z: cz, radius: 1.3, height: 2.0 });
    });
    addLamp(-13, -13, 0xef4444, 0.4, true);
    addLamp(13, 13, 0xf59e0b, 2.0, true);
  } else if (level.theme === 'kingdom' || level.theme === 'boss_citadel') {
    // Obsidian pillars with crimson rune crystals
    const count = level.theme === 'boss_citadel' ? 6 : 8;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const rad = level.theme === 'boss_citadel' ? 16 : 13;
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;
      const obelisk = new THREE.Group();
      obelisk.position.set(ox, 0, oz);
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 1.25, 5.2, 6),
        mat(0x1c1421, 0.55, 0.35),
      );
      shaft.position.y = 2.6;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), crimsonGlowMat);
      crystal.position.y = 6.0;
      obelisk.add(shaft, crystal);
      group.add(obelisk);
      obstacles.push({ x: ox, z: oz, radius: 1.25, height: 6.2 });
      if (i % 2 === 0) {
        const pt = new THREE.PointLight(level.accentLightColor, 20, 24, 1.4);
        pt.position.set(ox, 5.2, oz);
        group.add(pt);
        flickerLights.push({ light: pt, base: 20, phase: i * 1.1 });
      }
    }
  }

  return { group, obstacles, toxicPools, flickerLights, disposables };
}
