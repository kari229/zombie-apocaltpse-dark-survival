import * as THREE from 'three';
import { WeaponId, ZombieType } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  flashlight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
}

export interface ZombieRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
}

function makeMat(
  color: number,
  roughness = 0.65,
  metalness = 0.08,
  emissive = 0x000000,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function buildWeaponMeshes(): Record<WeaponId, THREE.Group> {
  const darkMetal = makeMat(0x272b36, 0.3, 0.85);
  const gunmetal = makeMat(0x4b5563, 0.25, 0.9);
  const woodMat = makeMat(0x6b3e26, 0.72, 0.05);
  const oliveMat = makeMat(0x2d4a2b, 0.7, 0.15);
  const plasmaGlow = makeMat(0x38f9d7, 0.2, 0.2, 0x22d3ee, 2.2);
  const sniperScopeMat = makeMat(0x38bdf8, 0.15, 0.9, 0x0ea5e9, 0.9);

  // 1. Pistol
  const pistol = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.34), darkMetal);
  pSlide.position.set(0, 0.04, 0.12);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.09), gunmetal);
  pGrip.position.set(0, -0.05, 0.02);
  pGrip.rotation.x = 0.2;
  const pMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 8), gunmetal);
  pMuzzle.rotation.x = Math.PI / 2;
  pMuzzle.position.set(0, 0.04, 0.3);
  pistol.add(pSlide, pGrip, pMuzzle);

  // 2. Shotgun
  const shotgun = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.42), darkMetal);
  sBody.position.set(0, 0.04, 0.15);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 8), gunmetal);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.06, 0.42);
  const sPump = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.2), woodMat);
  sPump.position.set(0, 0.0, 0.36);
  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.24), woodMat);
  sStock.position.set(0, 0.0, -0.14);
  shotgun.add(sBody, sBarrel, sPump, sStock);

  // 3. Assault Rifle
  const assault = new THREE.Group();
  const aReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.46), darkMetal);
  aReceiver.position.set(0, 0.04, 0.16);
  const aBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8), gunmetal);
  aBarrel.rotation.x = Math.PI / 2;
  aBarrel.position.set(0, 0.05, 0.52);
  const aMag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.08), gunmetal);
  aMag.position.set(0, -0.09, 0.22);
  aMag.rotation.x = -0.18;
  const aSight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.1), darkMetal);
  aSight.position.set(0, 0.12, 0.16);
  assault.add(aReceiver, aBarrel, aMag, aSight);

  // 4. Sniper Rifle
  const sniper = new THREE.Group();
  const snBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.52), oliveMat);
  snBody.position.set(0, 0.03, 0.16);
  const snBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.68, 8), gunmetal);
  snBarrel.rotation.x = Math.PI / 2;
  snBarrel.position.set(0, 0.05, 0.62);
  const snScope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 10), darkMetal);
  snScope.rotation.x = Math.PI / 2;
  snScope.position.set(0, 0.13, 0.18);
  const snLens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), sniperScopeMat);
  snLens.rotation.x = Math.PI / 2;
  snLens.position.set(0, 0.13, 0.31);
  sniper.add(snBody, snBarrel, snScope, snLens);

  // 5. Grenade
  const grenade = new THREE.Group();
  const gSphere = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), oliveMat);
  gSphere.position.set(0, 0.02, 0.12);
  const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 6, 12), gunmetal);
  gRing.position.set(0.04, 0.12, 0.12);
  grenade.add(gSphere, gRing);

  // 6. Plasma Cannon
  const plasma = new THREE.Group();
  const plHull = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.54), darkMetal);
  plHull.position.set(0, 0.04, 0.22);
  const plCore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 10), plasmaGlow);
  plCore.rotation.x = Math.PI / 2;
  plCore.position.set(0, 0.05, 0.44);
  const plCoil1 = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 14), gunmetal);
  plCoil1.position.set(0, 0.05, 0.38);
  const plCoil2 = plCoil1.clone();
  plCoil2.position.set(0, 0.05, 0.54);
  plasma.add(plHull, plCore, plCoil1, plCoil2);

  return { pistol, shotgun, assault, sniper, grenade, plasma };
}

export function createPoliceOfficerModel(
  shadowTexture: THREE.Texture,
  enableShadows: boolean,
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const uniformBlue = makeMat(0x1e3a8a, 0.72, 0.05);
  const vestMat = makeMat(0x111827, 0.85, 0.12);
  const skinMat = makeMat(0xf1c29b, 0.6, 0.02);
  const badgeGold = makeMat(0xfbbf24, 0.25, 0.85, 0x92400e, 0.2);
  const bootMat = makeMat(0x0f172a, 0.45, 0.25);
  const eyeWhite = makeMat(0xf8fafc, 0.2, 0.0);
  const pupilMat = makeMat(0x090d16, 0.2, 0.1);
  const capBrim = makeMat(0x0f172a, 0.3, 0.35);

  // Legs (pivoted at hip y = 0.78)
  const makeLeg = (xOffset: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.78, 0);
    const pant = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.24), uniformBlue);
    pant.position.y = -0.26;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.3), bootMat);
    boot.position.set(0, -0.65, 0.03);
    legGroup.add(pant, boot);
    return legGroup;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (y = 0.78 to 1.46)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.34), uniformBlue);
  torso.position.y = 1.1;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.38), vestMat);
  vest.position.y = 1.12;
  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), badgeGold);
  badge.scale.set(1, 1.1, 0.35);
  badge.position.set(-0.14, 1.24, 0.2);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.1, 0.39), bootMat);
  belt.position.y = 0.83;
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), bootMat);
  radio.position.set(0.25, 1.38, 0.12);
  bodyPivot.add(torso, vest, badge, belt, radio);

  // Head + Police Cap (pivoted at neck y = 1.46)
  const head = new THREE.Group();
  head.position.set(0, 1.46, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  skull.position.y = 0.22;
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.03), eyeWhite);
  leftEye.position.set(-0.1, 0.25, 0.21);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.1;
  const lPupil = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.035), pupilMat);
  lPupil.position.set(-0.1, 0.25, 0.215);
  const rPupil = lPupil.clone();
  rPupil.position.x = 0.1;

  // Cartoon Police Cap
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.16, 12), uniformBlue);
  capCrown.position.set(0, 0.48, -0.02);
  const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.22), capBrim);
  capVisor.position.set(0, 0.4, 0.2);
  capVisor.rotation.x = 0.15;
  const capShield = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.04), badgeGold);
  capShield.position.set(0, 0.48, 0.22);
  head.add(skull, leftEye, rightEye, lPupil, rPupil, capCrown, capVisor, capShield);
  bodyPivot.add(head);

  // Arms (pivoted at shoulder y = 1.36)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.38, 1.36, 0);
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.18), uniformBlue);
  lSleeve.position.y = -0.2;
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), skinMat);
  lHand.position.y = -0.46;
  leftArm.add(lSleeve, lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.38, 1.36, 0);
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.18), uniformBlue);
  rSleeve.position.y = -0.18;
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), skinMat);
  rHand.position.y = -0.42;
  rightArm.add(rSleeve, rHand);

  // Weapon mount attached to right hand, pointing forward (+Z in local group)
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.42, 0.06);
  weaponMount.rotation.x = Math.PI / 2; // when right arm points forward (-PI/2), weapon aligns forward
  rightArm.add(weaponMount);

  const weaponMeshes = buildWeaponMeshes();
  (Object.keys(weaponMeshes) as WeaponId[]).forEach((id) => {
    weaponMeshes[id].visible = id === 'pistol';
    weaponMount.add(weaponMeshes[id]);
  });

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.05, 0.65);
  weaponMount.add(muzzlePoint);

  // Tactical Shoulder Flashlight
  const flashlight = new THREE.SpotLight(0xfff4d6, 4.2, 34, Math.PI / 5.2, 0.45, 1.3);
  flashlight.position.set(0.24, 1.4, 0.25);
  const flashlightTarget = new THREE.Object3D();
  flashlightTarget.position.set(0, 1.0, 12);
  bodyPivot.add(flashlight, flashlightTarget);
  flashlight.target = flashlightTarget;

  bodyPivot.add(leftArm, rightArm);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj !== shadowPlane) {
      obj.castShadow = enableShadows;
      obj.receiveShadow = enableShadows;
    }
  });

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    muzzlePoint,
    weaponMeshes,
    flashlight,
    flashlightTarget,
  };
}

export function createZombieModel(
  type: ZombieType,
  shadowTexture: THREE.Texture,
  enableShadows: boolean,
): ZombieRig {
  const root = new THREE.Group();
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];

  const scale =
    type === 'boss'
      ? 2.75
      : type === 'giant'
        ? 1.95
        : type === 'heavy'
          ? 1.28
          : type === 'poison'
            ? 1.06
            : type === 'fast'
              ? 0.94
              : 1.0;

  // Ground contact shadow
  const shadowSize = 1.45 * scale;
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowSize, shadowSize),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  const skinColor =
    type === 'fast'
      ? 0x9b2c2c
      : type === 'poison'
        ? 0x4d7c0f
        : type === 'heavy'
          ? 0x64748b
          : type === 'giant'
            ? 0x5c4738
            : type === 'boss'
              ? 0x3b0712
              : 0x6b8e63;

  const clothColor =
    type === 'fast'
      ? 0x2b1215
      : type === 'poison'
        ? 0x1a2e05
        : type === 'heavy'
          ? 0x1e293b
          : type === 'giant'
            ? 0x292524
            : type === 'boss'
              ? 0x14070a
              : 0x374151;

  const eyeColor =
    type === 'poison'
      ? 0x4ade80
      : type === 'fast'
        ? 0xff2e2e
        : type === 'boss'
          ? 0xfef08a
          : type === 'giant'
            ? 0xf97316
            : 0xfacc15;

  const skinMat = makeMat(skinColor, 0.78, 0.05);
  const clothMat = makeMat(clothColor, 0.9, 0.08);
  const eyeMat = makeMat(eyeColor, 0.15, 0.1, eyeColor, 1.9);
  const boneMat = makeMat(0xe7e5e4, 0.55, 0.05);
  const armorMat = makeMat(0x0f172a, 0.35, 0.75);
  hitFlashMaterials.push(skinMat, clothMat);

  const body = new THREE.Group();
  body.scale.setScalar(scale);
  root.add(body);

  // Legs
  const makeZLeg = (x: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 0.76, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.74, 0.22), clothMat);
    mesh.position.y = -0.37;
    leg.add(mesh);
    return leg;
  };
  const leftLeg = makeZLeg(-0.16);
  const rightLeg = makeZLeg(0.16);
  body.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.76, 0);
  const chestW = type === 'heavy' || type === 'boss' ? 0.68 : 0.52;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(chestW, 0.66, 0.34), clothMat);
  chest.position.y = 0.34;
  torso.add(chest);

  // Exposed ribs / armor / toxic pustules
  if (type === 'normal' || type === 'giant') {
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.36), boneMat);
      rib.position.set(0.04, 0.22 + r * 0.11, 0);
      torso.add(rib);
    }
  }
  if (type === 'heavy' || type === 'boss') {
    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.38), armorMat);
    pauldronL.position.set(-0.42, 0.56, 0);
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.42;
    torso.add(pauldronL, pauldronR);
  }
  if (type === 'poison') {
    const toxicMat = makeMat(0x22c55e, 0.3, 0.1, 0x16a34a, 1.5);
    const sac1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), toxicMat);
    sac1.position.set(0.16, 0.48, -0.18);
    const sac2 = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), toxicMat);
    sac2.position.set(-0.18, 0.36, 0.16);
    torso.add(sac1, sac2);
  }
  if (type === 'boss') {
    const coreMat = makeMat(0xef4444, 0.2, 0.2, 0xdc2626, 2.4);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), coreMat);
    core.position.set(0, 0.38, 0.2);
    const spineMat = makeMat(0xd4d4d8, 0.4, 0.2);
    for (let s = 0; s < 3; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 6), spineMat);
      spike.position.set(0, 0.2 + s * 0.2, -0.24);
      spike.rotation.x = -0.8;
      torso.add(spike);
    }
    torso.add(core);
  }
  body.add(torso);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  skull.position.y = 0.22;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), skinMat);
  jaw.position.set(0, 0.04, 0.06);
  const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.04), eyeMat);
  lEye.position.set(-0.1, 0.25, 0.21);
  const rEye = lEye.clone();
  rEye.position.x = 0.1;
  head.add(skull, jaw, lEye, rEye);

  if (type === 'heavy') {
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.24, 0.47), armorMat);
    helmet.position.y = 0.36;
    head.add(helmet);
  }
  if (type === 'boss') {
    const crownMat = makeMat(0xf59e0b, 0.25, 0.9, 0xb45309, 0.6);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.12, 8), crownMat);
    band.position.y = 0.48;
    head.add(band);
    for (let c = 0; c < 5; c++) {
      const a = (c / 5) * Math.PI * 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 5), crownMat);
      point.position.set(Math.cos(a) * 0.19, 0.6, Math.sin(a) * 0.19);
      head.add(point);
    }
  }
  body.add(head);

  // Outstretched Zombie Arms
  const makeZArm = (x: number) => {
    const arm = new THREE.Group();
    arm.position.set(x, 1.34, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), skinMat);
    limb.position.set(0, -0.28, 0.06);
    arm.add(limb);
    if (type === 'fast' || type === 'boss') {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 5), boneMat);
      claw.rotation.x = Math.PI;
      claw.position.set(0, -0.64, 0.08);
      arm.add(claw);
    }
    arm.rotation.x = -Math.PI / 2.2;
    return arm;
  };
  const leftArm = makeZArm(type === 'heavy' || type === 'boss' ? -0.44 : -0.35);
  const rightArm = makeZArm(type === 'heavy' || type === 'boss' ? 0.44 : 0.35);
  body.add(leftArm, rightArm);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj !== shadowPlane) {
      obj.castShadow = enableShadows;
      obj.receiveShadow = enableShadows;
    }
  });

  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hitFlashMaterials,
  };
}

export function createPickupModel(kind: 'health' | 'ammo'): THREE.Group {
  const group = new THREE.Group();
  if (kind === 'health') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.44, 0.48),
      makeMat(0xf8fafc, 0.35, 0.1),
    );
    box.position.y = 0.45;
    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.32, 0.52),
      makeMat(0xef4444, 0.25, 0.1, 0xdc2626, 1.1),
    );
    crossV.position.y = 0.45;
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.14, 0.52),
      makeMat(0xef4444, 0.25, 0.1, 0xdc2626, 1.1),
    );
    crossH.position.y = 0.45;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.56, 20),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(box, crossV, crossH, ring);
  } else {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.42, 0.48),
      makeMat(0x365314, 0.65, 0.25),
    );
    crate.position.y = 0.42;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.1, 0.5),
      makeMat(0xf59e0b, 0.3, 0.4, 0xd97706, 0.9),
    );
    stripe.position.y = 0.46;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.56, 20),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(crate, stripe, ring);
  }
  return group;
}
