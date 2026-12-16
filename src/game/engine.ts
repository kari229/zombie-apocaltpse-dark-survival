import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { getWeaponStats, LEVELS, WEAPONS, ZOMBIES } from './data';
import { BuiltEnvironment, buildLevelEnvironment } from './environment';
import {
  CharacterRig,
  createPickupModel,
  createPoliceOfficerModel,
  createZombieModel,
  ZombieRig,
} from './models';
import { createContactShadowTexture } from './textures';
import {
  GameSettings,
  HudSnapshot,
  LevelConfig,
  WeaponId,
  ZombieType,
} from './types';

interface ZombieEntity {
  id: number;
  type: ZombieType;
  rig: ZombieRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  radius: number;
  height: number;
  hitFlash: number;
  riseProgress: number; // < 1 when rising from underground
  animPhase: number;
  specialTimer: number; // Boss slam/summon or Poison cloud timer
  dead: boolean;
  deathTimer: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  growSpeed: number;
}

interface Tracer {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface GrenadeProj {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  damage: number;
}

interface PickupEntity {
  kind: 'health' | 'ammo';
  mesh: THREE.Group;
  x: number;
  z: number;
  life: number;
  phase: number;
}

interface PoisonCloud {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  life: number;
  damagePerSec: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelComplete: (stats: {
    levelId: number;
    score: number;
    coinsEarned: number;
    kills: number;
  }) => void;
  onGameOver: (stats: { score: number; coinsEarned: number; kills: number }) => void;
  onVictory: (stats: { score: number; coinsEarned: number; kills: number }) => void;
  onPauseRequested: () => void;
}

// Pre-allocated scratch math helpers (Zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class ZombieGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private contactShadowTex: THREE.Texture;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private playerRig: CharacterRig;
  private env: BuiltEnvironment | null = null;
  private level: LevelConfig = LEVELS[0];

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private mode: 'menu' | 'playing' | 'paused' | 'victory_orbit' = 'menu';

  // Player state
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVy = 0;
  private onGround = true;
  private yaw = 0;
  private pitch = 0.14;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = 0;
  private walkAnimPhase = 0;
  private recoilKick = 0;
  private cameraShake = 0;
  private damageFlash = 0;
  private poisonFlash = 0;
  private hitMarker: 'none' | 'hit' | 'kill' = 'none';
  private hitMarkerTimer = 0;

  // Weapons & inventory
  private unlockedWeapons: Set<WeaponId> = new Set(['pistol']);
  private weaponUpgrades: Record<WeaponId, number> = {
    pistol: 1,
    shotgun: 1,
    assault: 1,
    sniper: 1,
    grenade: 1,
    plasma: 1,
  };
  private activeWeapon: WeaponId = 'pistol';
  private magAmmo: Record<WeaponId, number> = {
    pistol: 15,
    shotgun: 8,
    assault: 32,
    sniper: 6,
    grenade: 3,
    plasma: 24,
  };
  private reserveAmmo: Record<WeaponId, number> = {
    pistol: 999,
    shotgun: 40,
    assault: 160,
    sniper: 24,
    grenade: 3,
    plasma: 96,
  };
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadTotal = 1.2;
  private isAiming = false;

  // Entities & pools
  private zombies: ZombieEntity[] = [];
  private nextZombieId = 1;
  private particles: Particle[] = [];
  private tracers: Tracer[] = [];
  private grenades: GrenadeProj[] = [];
  private pickups: PickupEntity[] = [];
  private poisonClouds: PoisonCloud[] = [];
  private muzzleFlashMesh: THREE.Mesh;
  private muzzleLight: THREE.PointLight;
  private muzzleTimer = 0;

  // Wave & Score tracking
  private currentWaveIndex = 0;
  private waveDelayTimer = 0;
  private spawnQueue: ZombieType[] = [];
  private spawnTimer = 0;
  private score = 0;
  private coinsEarned = 0;
  private kills = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private levelFinishDelay = -1;
  private victoryOrbitAngle = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private pointerLocked = false;
  private mouseDownLeft = false;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualTurn = 0;
  private customZoomDist = 4.1;
  private settings: GameSettings;
  private hudEmitAccum = 0;

  // Shared Geometries for FX
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private cloudGeo = new THREE.SphereGeometry(1, 10, 8);
  private grenadeGeo = new THREE.SphereGeometry(0.16, 10, 10);
  private grenadeMat = new THREE.MeshStandardMaterial({
    color: 0x365314,
    roughness: 0.45,
    metalness: 0.4,
  });

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = settings;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.1,
      190,
    );

    // Three-point atmospheric lighting
    this.hemiLight = new THREE.HemisphereLight(0x4b5e85, 0x141720, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xaec6ff, 1.5);
    this.keyLight.position.set(22, 34, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 95;
    const d = 38;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xff6b35, 0.65);
    this.rimLight.position.set(-24, 14, -22);
    this.scene.add(this.rimLight);

    this.contactShadowTex = createContactShadowTexture();
    this.playerRig = createPoliceOfficerModel(
      this.contactShadowTex,
      !this.isSoftwareGl,
    );
    this.scene.add(this.playerRig.root);

    // Muzzle flash rig
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    );
    this.muzzleFlashMesh.visible = false;
    this.muzzleLight = new THREE.PointLight(0xffc857, 0, 11, 2);
    this.scene.add(this.muzzleFlashMesh, this.muzzleLight);

    // Load Level 1 as live animated menu backdrop
    this.loadLevelVisuals(LEVELS[0]);
    this.spawnMenuShowcaseZombies();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: MouseEvent) => {
    if (this.mode === 'playing') e.preventDefault();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onMouseDown = (e: MouseEvent) => {
    soundEngine.unlock();
    if (this.mode !== 'playing') return;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      if (this.settings.touchControls === 'on') {
        this.aimAtScreenPoint(e.clientX, e.clientY);
      } else if (!this.pointerLocked) {
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // Ignore iframe pointer lock rejections cleanly
        }
      }
      this.tryFireWeapon();
    } else if (e.button === 2) {
      this.isAiming = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDownLeft = false;
    if (e.button === 2) this.isAiming = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    if (this.pointerLocked) {
      const sens = 0.0024 * this.settings.mouseSensitivity;
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * sens, -0.35, 0.72);
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.mode !== 'playing') return;
    if (e.deltaY < 0) {
      this.zoomIn(0.65);
    } else {
      this.zoomOut(0.65);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (this.mode !== 'playing') return;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.exitPointerLock();
      this.callbacks.onPauseRequested();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyR') {
      this.triggerReload();
    } else if (e.code === 'KeyQ' || e.code === 'KeyC') {
      this.triggerDodge();
    } else if (e.code === 'KeyG') {
      this.throwQuickGrenade();
    } else if (e.code === 'KeyV') {
      this.isAiming = !this.isAiming;
    } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      this.zoomIn(0.8);
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      this.zoomOut(0.8);
    } else if (e.code.startsWith('Digit')) {
      const idx = Number(e.code.replace('Digit', ''));
      const order: WeaponId[] = ['pistol', 'shotgun', 'assault', 'sniper', 'grenade', 'plasma'];
      const chosen = order[idx - 1];
      if (chosen && this.unlockedWeapons.has(chosen)) {
        this.selectWeapon(chosen);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    this.customZoomDist =
      settings.cameraDistance === 'close'
        ? 3.0
        : settings.cameraDistance === 'wide'
          ? 6.2
          : 4.1;
    soundEngine.setVolumes(settings.musicVolume, settings.sfxVolume);
  }

  public setVirtualMove(x: number, y: number) {
    this.virtualMoveX = x;
    this.virtualMoveY = y;
  }

  public setVirtualTurn(dir: -1 | 0 | 1) {
    this.virtualTurn = dir;
  }

  public zoomIn(step = 0.85) {
    this.customZoomDist = THREE.MathUtils.clamp(this.customZoomDist - step, 1.8, 9.5);
    this.emitHud();
  }

  public zoomOut(step = 0.85) {
    this.customZoomDist = THREE.MathUtils.clamp(this.customZoomDist + step, 1.8, 9.5);
    this.emitHud();
  }

  public aimAtScreenPoint(clientX: number, clientY: number) {
    if (this.mode !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    _v1.set(ndcX, ndcY, 0.5).unproject(this.camera);
    _rayDir.copy(_v1).sub(this.camera.position).normalize();

    // Prioritize aiming straight at a tapped zombie
    let bestDist = Infinity;
    let tappedZombie: ZombieEntity | null = null;
    for (const z of this.zombies) {
      if (z.dead || z.riseProgress < 0.35) continue;
      const hit = this.intersectRayZombie(this.camera.position, _rayDir, z);
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        tappedZombie = z;
      }
    }

    if (tappedZombie) {
      const dx = tappedZombie.x - this.playerX;
      const dz = tappedZombie.z - this.playerZ;
      if (Math.hypot(dx, dz) > 0.25) {
        this.yaw = Math.atan2(-dx, -dz);
      }
      return;
    }

    // Fall back to ground plane or 32m horizon point along tap ray
    let targetDist = 32;
    if (Math.abs(_rayDir.y) > 0.001) {
      const t = (1.1 - this.camera.position.y) / _rayDir.y;
      if (t > 1 && t < 120) targetDist = t;
    }
    _v2.copy(this.camera.position).addScaledVector(_rayDir, targetDist);
    const dx = _v2.x - this.playerX;
    const dz = _v2.z - this.playerZ;
    if (Math.hypot(dx, dz) > 0.4) {
      this.yaw = Math.atan2(-dx, -dz);
    }
  }

  public setTouchFire(firing: boolean) {
    this.mouseDownLeft = firing;
    if (firing && this.mode === 'playing') this.tryFireWeapon();
  }

  public toggleAim(force?: boolean) {
    this.isAiming = force !== undefined ? force : !this.isAiming;
  }

  public triggerJump() {
    if (this.mode !== 'playing' || !this.onGround) return;
    this.playerVy = 8.4;
    this.onGround = false;
    soundEngine.playJumpOrDodge();
  }

  public triggerDodge() {
    if (this.mode !== 'playing' || this.dodgeCooldown > 0 || this.stamina < 24) return;
    this.stamina = Math.max(0, this.stamina - 28);
    this.dodgeTimer = 0.24;
    this.dodgeCooldown = 1.05;

    // Dash in current movement direction, or backward/forward
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let mx = this.virtualMoveX;
    let mz = this.virtualMoveY;
    if (this.keys['KeyW']) mz += 1;
    if (this.keys['KeyS']) mz -= 1;
    if (this.keys['KeyD']) mx += 1;
    if (this.keys['KeyA']) mx -= 1;

    if (Math.abs(mx) < 0.1 && Math.abs(mz) < 0.1) {
      mz = -1; // quick evade step back if standing still
    }
    const dx = forwardX * mz + rightX * mx;
    const dz = forwardZ * mz + rightZ * mx;
    const len = Math.hypot(dx, dz) || 1;
    this.dodgeDirX = dx / len;
    this.dodgeDirZ = dz / len;
    soundEngine.playJumpOrDodge();
  }

  public triggerReload() {
    if (this.mode !== 'playing' || this.isReloading) return;
    const def = WEAPONS[this.activeWeapon];
    if (def.isExplosive) return;
    const stats = getWeaponStats(this.activeWeapon, this.weaponUpgrades[this.activeWeapon]);
    if (this.magAmmo[this.activeWeapon] >= stats.magSize) return;
    if (this.reserveAmmo[this.activeWeapon] <= 0) return;

    this.isReloading = true;
    this.reloadTotal = def.reloadTime;
    this.reloadTimer = def.reloadTime;
    soundEngine.playReload();
  }

  public cycleWeapon(dir = 1) {
    const order: WeaponId[] = ['pistol', 'shotgun', 'assault', 'sniper', 'grenade', 'plasma'];
    const unlocked = order.filter((w) => this.unlockedWeapons.has(w));
    if (unlocked.length <= 1) return;
    const idx = unlocked.indexOf(this.activeWeapon);
    const next = unlocked[(idx + dir + unlocked.length) % unlocked.length];
    this.selectWeapon(next);
  }

  public selectWeapon(id: WeaponId) {
    if (!this.unlockedWeapons.has(id) || id === this.activeWeapon) return;
    this.activeWeapon = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    (Object.keys(this.playerRig.weaponMeshes) as WeaponId[]).forEach((wId) => {
      this.playerRig.weaponMeshes[wId].visible = wId === id;
    });
    this.emitHud();
  }

  public setModeMenu() {
    this.mode = 'menu';
    this.exitPointerLock();
    soundEngine.setMusicMood('menu');
    this.clearEntities();
    this.loadLevelVisuals(LEVELS[0]);
    this.playerRig.root.position.set(0, 0, 0);
    this.playerRig.root.rotation.set(0, 0.3, 0);
    this.spawnMenuShowcaseZombies();
  }

  public setPaused(paused: boolean) {
    if (this.mode === 'menu' || this.mode === 'victory_orbit') return;
    this.mode = paused ? 'paused' : 'playing';
    this.mouseDownLeft = false;
    this.isAiming = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualTurn = 0;
    if (paused) this.exitPointerLock();
  }

  public exitPointerLock() {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  public startLevel(
    levelId: number,
    unlockedWeapons: WeaponId[],
    weaponUpgrades: Record<WeaponId, number>,
    equippedWeapon: WeaponId,
  ) {
    const levelCfg = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
    this.level = levelCfg;
    this.unlockedWeapons = new Set(unlockedWeapons);
    this.weaponUpgrades = { ...weaponUpgrades };
    this.activeWeapon = this.unlockedWeapons.has(equippedWeapon) ? equippedWeapon : 'pistol';

    // Reset player stats & weapon mags
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 6;
    this.playerVy = 0;
    this.onGround = true;
    this.yaw = 0;
    this.pitch = 0.14;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualTurn = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.stamina = 100;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.damageFlash = 0;
    this.poisonFlash = 0;
    this.isReloading = false;
    this.isAiming = false;
    this.mouseDownLeft = false;
    this.levelFinishDelay = -1;

    (Object.keys(WEAPONS) as WeaponId[]).forEach((wId) => {
      const stats = getWeaponStats(wId, this.weaponUpgrades[wId] || 1);
      this.magAmmo[wId] = stats.magSize;
      this.reserveAmmo[wId] =
        wId === 'pistol'
          ? 999
          : wId === 'grenade'
            ? stats.magSize
            : stats.magSize * 4;
      this.playerRig.weaponMeshes[wId].visible = wId === this.activeWeapon;
    });

    this.score = 0;
    this.coinsEarned = 0;
    this.kills = 0;

    this.clearEntities();
    this.loadLevelVisuals(levelCfg);
    this.startWave(0);

    // Spawn 2 initial tactical pickups in the arena
    this.spawnPickup('ammo', -6, -4);
    this.spawnPickup('health', 7, -5);

    this.mode = 'playing';
    soundEngine.unlock();
    soundEngine.setMusicMood(levelCfg.isBossLevel ? 'boss' : 'combat');
    soundEngine.startMusic();
    this.emitHud();
  }

  private clearEntities() {
    for (const z of this.zombies) this.scene.remove(z.rig.root);
    this.zombies = [];
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
    for (const t of this.tracers) {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      (t.mesh.material as THREE.Material).dispose();
    }
    this.tracers = [];
    for (const g of this.grenades) this.scene.remove(g.mesh);
    this.grenades = [];
    for (const pk of this.pickups) this.scene.remove(pk.mesh);
    this.pickups = [];
    for (const c of this.poisonClouds) {
      this.scene.remove(c.mesh);
      (c.mesh.material as THREE.Material).dispose();
    }
    this.poisonClouds = [];
  }

  private loadLevelVisuals(level: LevelConfig) {
    if (this.env) {
      this.scene.remove(this.env.group);
      this.env.disposables.forEach((d) => d.dispose());
      this.env = null;
    }

    this.scene.background = new THREE.Color(level.skyColor);
    this.scene.fog = new THREE.FogExp2(level.fogColor, level.fogDensity);
    this.hemiLight.color.setHex(level.ambientSky);
    this.hemiLight.groundColor.setHex(level.ambientGround);
    this.keyLight.color.setHex(level.keyLightColor);
    this.keyLight.intensity = level.keyLightIntensity;
    this.rimLight.color.setHex(level.accentLightColor);

    this.env = buildLevelEnvironment(
      level,
      this.maxAnisotropy,
      !this.isSoftwareGl,
    );
    this.scene.add(this.env.group);
  }

  private spawnMenuShowcaseZombies() {
    const types: ZombieType[] = ['normal', 'fast', 'heavy', 'poison'];
    types.forEach((t, idx) => {
      const ang = -0.8 + idx * 0.55;
      const dist = 7 + (idx % 2) * 2.5;
      const rig = createZombieModel(t, this.contactShadowTex, !this.isSoftwareGl);
      const x = Math.sin(ang) * dist;
      const z = -Math.cos(ang) * dist - 2;
      rig.root.position.set(x, 0, z);
      rig.root.lookAt(0, 0, 0);
      this.scene.add(rig.root);
      this.zombies.push({
        id: this.nextZombieId++,
        type: t,
        rig,
        x,
        y: 0,
        z,
        vx: 0,
        vz: 0,
        hp: 100,
        maxHp: 100,
        speed: 0,
        damage: 0,
        attackRange: 1,
        attackCooldown: 1,
        attackTimer: 0,
        radius: 0.5,
        height: 1.8,
        hitFlash: 0,
        riseProgress: 1,
        animPhase: idx * 1.3,
        specialTimer: 0,
        dead: false,
        deathTimer: 0,
      });
    });
  }

  private startWave(index: number) {
    this.currentWaveIndex = index;
    const wave = this.level.waves[index];
    this.waveDelayTimer = wave.delayBeforeWave;
    this.spawnQueue = [];
    for (const s of wave.spawns) {
      for (let i = 0; i < s.count; i++) this.spawnQueue.push(s.type);
    }
    // Shuffle spawns so mixes feel organic (keep boss first in boss wave)
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      if (this.spawnQueue[i] === 'boss') continue;
      const j = Math.floor(Math.random() * (i + 1));
      if (this.spawnQueue[j] === 'boss') continue;
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    this.spawnTimer = 0.4;
    this.showBanner(
      this.level.isBossLevel && index === this.level.waves.length - 1
        ? 'WARNING: THE GIANT ZOMBIE KING APPROACHES'
        : `WAVE ${index + 1} OF ${this.level.waves.length}`,
      2.6,
    );
  }

  private showBanner(text: string, duration = 2.2) {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private spawnZombie(type: ZombieType, customPos?: { x: number; z: number }) {
    const def = ZOMBIES[type];
    const rig = createZombieModel(type, this.contactShadowTex, !this.isSoftwareGl);

    let x = 0;
    let z = 0;
    if (customPos) {
      x = customPos.x;
      z = customPos.z;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const spawnDist =
        this.level.hasUndergroundRisers && type !== 'boss'
          ? 12 + Math.random() * (this.level.arenaRadius - 16)
          : this.level.arenaRadius - 2.5;
      x = Math.cos(ang) * spawnDist;
      z = Math.sin(ang) * spawnDist;
    }

    const rising = Boolean(this.level.hasUndergroundRisers && type !== 'boss');
    const y = rising ? -2.1 : 0;
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);

    const hp = Math.round(def.baseHp * this.level.hpMultiplier);
    const speed = def.baseSpeed * this.level.speedMultiplier;
    const damage = Math.round(def.baseDamage * this.level.damageMultiplier);

    this.zombies.push({
      id: this.nextZombieId++,
      type,
      rig,
      x,
      y,
      z,
      vx: 0,
      vz: 0,
      hp,
      maxHp: hp,
      speed,
      damage,
      attackRange: def.attackRange,
      attackCooldown: def.attackCooldown,
      attackTimer: 0.4,
      radius: def.radius,
      height: def.height,
      hitFlash: 0,
      riseProgress: rising ? 0 : 1,
      animPhase: Math.random() * Math.PI * 2,
      specialTimer: type === 'boss' ? 4.5 : 3.0,
      dead: false,
      deathTimer: 0,
    });

    if (type === 'boss' || type === 'giant' || Math.random() < 0.28) {
      soundEngine.playZombieGrowl(type);
    }
    if (rising) {
      this.spawnParticles(x, 0.2, z, 0x4a3b2c, 10, 4);
    }
  }

  private spawnPickup(kind: 'health' | 'ammo', x: number, z: number) {
    const mesh = createPickupModel(kind);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.pickups.push({
      kind,
      mesh,
      x,
      z,
      life: 24,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private throwQuickGrenade() {
    if (this.mode !== 'playing') return;
    if (!this.unlockedWeapons.has('grenade')) return;
    if (this.reserveAmmo.grenade <= 0) {
      soundEngine.playEmptyClick();
      return;
    }
    this.reserveAmmo.grenade -= 1;
    this.magAmmo.grenade = this.reserveAmmo.grenade;
    const stats = getWeaponStats('grenade', this.weaponUpgrades.grenade || 1);
    this.spawnGrenadeProjectile(stats.damage);
    soundEngine.playShoot('grenade');
  }

  private spawnGrenadeProjectile(damage: number) {
    const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const startX = this.playerX + fx * 0.6;
    const startY = this.playerY + 1.45;
    const startZ = this.playerZ + fz * 0.6;
    mesh.position.set(startX, startY, startZ);
    this.scene.add(mesh);
    const throwSpeed = 17.5;
    this.grenades.push({
      mesh,
      x: startX,
      y: startY,
      z: startZ,
      vx: fx * throwSpeed,
      vy: 6.4 - this.pitch * 6.5,
      vz: fz * throwSpeed,
      fuse: 1.35,
      damage,
    });
  }

  private tryFireWeapon() {
    if (this.mode !== 'playing' || this.isReloading || this.fireCooldown > 0) return;

    const wId = this.activeWeapon;
    const def = WEAPONS[wId];
    const stats = getWeaponStats(wId, this.weaponUpgrades[wId] || 1);

    if (def.isExplosive) {
      if (this.reserveAmmo.grenade <= 0) {
        soundEngine.playEmptyClick();
        this.fireCooldown = 0.25;
        return;
      }
      this.reserveAmmo.grenade -= 1;
      this.magAmmo.grenade = this.reserveAmmo.grenade;
      this.fireCooldown = 1 / stats.fireRate;
      this.spawnGrenadeProjectile(stats.damage);
      soundEngine.playShoot('grenade');
      this.emitHud();
      return;
    }

    if (this.magAmmo[wId] <= 0) {
      soundEngine.playEmptyClick();
      this.fireCooldown = 0.25;
      this.triggerReload();
      return;
    }

    this.magAmmo[wId] -= 1;
    this.fireCooldown = 1 / stats.fireRate;
    this.recoilKick = wId === 'shotgun' || wId === 'sniper' ? 0.32 : 0.14;
    this.cameraShake = Math.max(
      this.cameraShake,
      wId === 'shotgun' ? 0.18 : wId === 'sniper' ? 0.22 : 0.06,
    );
    soundEngine.playShoot(wId);

    // Muzzle flash
    this.playerRig.muzzlePoint.getWorldPosition(_v1);
    this.muzzleFlashMesh.position.copy(_v1);
    this.muzzleFlashMesh.visible = true;
    (this.muzzleFlashMesh.material as THREE.MeshBasicMaterial).color.setHex(def.muzzleColor);
    this.muzzleLight.position.copy(_v1);
    this.muzzleLight.color.setHex(def.muzzleColor);
    this.muzzleLight.intensity = 14;
    this.muzzleTimer = 0.055;

    // Camera center ray for precise aiming
    const aimSpread = this.isAiming ? def.spread * 0.35 : def.spread;

    for (let p = 0; p < def.pellets; p++) {
      // Direction from camera center forward
      _rayOrigin.copy(this.camera.position);
      this.camera.getWorldDirection(_rayDir);

      // Apply spread
      if (aimSpread > 0) {
        _rayDir.x += (Math.random() - 0.5) * aimSpread;
        _rayDir.y += (Math.random() - 0.5) * aimSpread;
        _rayDir.z += (Math.random() - 0.5) * aimSpread;
        _rayDir.normalize();
      }

      // Check obstacle occlusion distance first
      let maxHitDist = def.range;
      if (this.env) {
        for (const obs of this.env.obstacles) {
          const d = this.intersectRayCylinder(
            _rayOrigin,
            _rayDir,
            obs.x,
            obs.z,
            obs.radius,
            obs.height,
          );
          if (d !== null && d < maxHitDist) maxHitDist = d;
        }
      }

      // Intersect zombies sorted by distance
      const hits: Array<{ zombie: ZombieEntity; dist: number; isHead: boolean }> = [];
      for (const z of this.zombies) {
        if (z.dead || z.riseProgress < 0.35) continue;
        const hit = this.intersectRayZombie(_rayOrigin, _rayDir, z);
        if (hit && hit.dist > 1.0 && hit.dist <= maxHitDist) {
          hits.push({ zombie: z, dist: hit.dist, isHead: hit.isHead });
        }
      }
      hits.sort((a, b) => a.dist - b.dist);

      let endDist = maxHitDist;
      const targetsToDamage = def.isPiercing ? hits : hits.slice(0, 1);
      if (!def.isPiercing && targetsToDamage.length > 0) {
        endDist = targetsToDamage[0].dist;
      }

      for (const h of targetsToDamage) {
        const dmg = h.isHead ? Math.round(stats.damage * 1.45) : stats.damage;
        this.damageZombie(
          h.zombie,
          dmg,
          _rayDir.x,
          _rayDir.z,
          wId === 'shotgun' ? 2.4 : 0.7,
        );
      }

      // Visual bullet / plasma tracer
      _v2.copy(_rayOrigin).addScaledVector(_rayDir, Math.min(endDist, def.range));
      this.spawnTracer(_v1, _v2, def.muzzleColor, wId === 'plasma' ? 0.08 : 0.025);
    }

    if (this.magAmmo[wId] === 0 && this.reserveAmmo[wId] > 0) {
      this.triggerReload();
    }
    this.emitHud();
  }

  private intersectRayCylinder(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    cx: number,
    cz: number,
    radius: number,
    height: number,
  ): number | null {
    const ox = origin.x - cx;
    const oz = origin.z - cz;
    const a = dir.x * dir.x + dir.z * dir.z;
    if (a < 1e-6) return null;
    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t < 0) return null;
    const yAt = origin.y + dir.y * t;
    if (yAt < 0 || yAt > height) return null;
    return t;
  }

  private intersectRayZombie(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    z: ZombieEntity,
  ): { dist: number; isHead: boolean } | null {
    // Ray vs vertical capsule/cylinder bounds
    const hitRadius = z.radius * 1.28; // forgiving cartoon shooter hitbox
    const ox = origin.x - z.x;
    const oz = origin.z - z.z;
    const a = dir.x * dir.x + dir.z * dir.z;
    if (a < 1e-6) return null;
    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - hitRadius * hitRadius;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t < 0) return null;
    const yAt = origin.y + dir.y * t;
    const minY = z.y;
    const maxY = z.y + z.height;
    if (yAt < minY || yAt > maxY) return null;
    const isHead = yAt > z.y + z.height * 0.72;
    return { dist: t, isHead };
  }

  private damageZombie(
    z: ZombieEntity,
    amount: number,
    dirX: number,
    dirZ: number,
    knockback = 0.8,
  ) {
    if (z.dead) return;
    z.hp -= amount;
    z.hitFlash = 0.12;
    z.vx += dirX * knockback * (z.type === 'boss' ? 0.15 : 1);
    z.vz += dirZ * knockback * (z.type === 'boss' ? 0.15 : 1);

    // Blood splatter burst
    const bloodColor = z.type === 'poison' ? 0x22c55e : 0xb91c1c;
    this.spawnParticles(z.x, z.y + z.height * 0.6, z.z, bloodColor, 7, 4.5);

    if (z.hp <= 0) {
      z.hp = 0;
      z.dead = true;
      z.deathTimer = z.type === 'boss' ? 2.4 : 0.75;
      const def = ZOMBIES[z.type];
      this.kills += 1;
      this.score += def.scoreValue;
      this.coinsEarned += def.coinValue;
      this.hitMarker = 'kill';
      this.hitMarkerTimer = 0.22;
      soundEngine.playZombieHit(true);

      if (z.type === 'poison') {
        this.spawnPoisonCloud(z.x, z.z, 3.2, 5.0);
      }

      // Chance to drop health or ammo pickup
      if (z.type !== 'boss' && Math.random() < 0.22) {
        this.spawnPickup(this.health < 65 ? 'health' : 'ammo', z.x, z.z);
      }

      if (z.type === 'boss') {
        soundEngine.playExplosion();
        this.spawnParticles(z.x, 2.2, z.z, 0xfef08a, 36, 12);
        this.spawnParticles(z.x, 2.0, z.z, 0xdc2626, 36, 10);
        this.showBanner('THE GIANT ZOMBIE KING IS DEFEATED!', 4.0);
      }
    } else {
      this.hitMarker = 'hit';
      this.hitMarkerTimer = 0.14;
      soundEngine.playZombieHit(false);
    }
  }

  private spawnPoisonCloud(x: number, z: number, radius: number, life: number) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.cloudGeo, mat);
    mesh.position.set(x, 0.85, z);
    mesh.scale.set(radius, 0.75, radius);
    this.scene.add(mesh);
    this.poisonClouds.push({
      mesh,
      x,
      z,
      radius,
      life,
      damagePerSec: 12,
    });
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, color: number, thickness: number) {
    const dist = from.distanceTo(to);
    if (dist < 0.2) return;
    const geo = new THREE.CylinderGeometry(thickness, thickness, dist, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.lookAt(to);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.075, maxLife: 0.075 });
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    color: number,
    count: number,
    speed: number,
  ) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: Math.random() * speed * 0.8 + 1.5,
        vz: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 15,
        growSpeed: 0,
      });
    }
  }

  private detonateGrenade(x: number, y: number, z: number, damage: number) {
    soundEngine.playExplosion();
    this.cameraShake = Math.max(this.cameraShake, 0.48);
    this.spawnParticles(x, Math.max(0.4, y), z, 0xf97316, 26, 11);
    this.spawnParticles(x, Math.max(0.4, y), z, 0xfef08a, 14, 7);

    const blastRadius = 6.8;
    for (const zmb of this.zombies) {
      if (zmb.dead) continue;
      const dist = Math.hypot(zmb.x - x, zmb.z - z);
      if (dist <= blastRadius + zmb.radius) {
        const falloff = Math.max(0.35, 1 - dist / (blastRadius + 1));
        const dx = (zmb.x - x) / (dist || 1);
        const dz = (zmb.z - z) / (dist || 1);
        this.damageZombie(zmb, Math.round(damage * falloff), dx, dz, 3.8);
      }
    }
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.mode === 'menu') {
      this.updateMenuShowcase(dt, now * 0.001);
    } else if (this.mode === 'playing') {
      this.updateGameplay(dt, now * 0.001);
    } else if (this.mode === 'victory_orbit') {
      this.updateVictoryOrbit(dt, now * 0.001);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private updateMenuShowcase(dt: number, elapsed: number) {
    // Slow atmospheric camera orbit around the brave police officer
    const camAngle = Math.sin(elapsed * 0.25) * 0.55;
    this.camera.position.set(Math.sin(camAngle) * 5.2, 2.35, Math.cos(camAngle) * 5.2);
    this.camera.lookAt(0, 1.35, -1.5);

    this.playerRig.bodyPivot.position.y = Math.sin(elapsed * 2.5) * 0.025;
    this.playerRig.rightArm.rotation.x = -1.25;
    this.playerRig.leftArm.rotation.x = -0.35;

    for (const z of this.zombies) {
      z.animPhase += dt * 2.2;
      z.rig.leftArm.rotation.x = -1.4 + Math.sin(z.animPhase) * 0.14;
      z.rig.rightArm.rotation.x = -1.4 - Math.sin(z.animPhase) * 0.14;
      z.rig.torso.rotation.z = Math.sin(z.animPhase * 0.5) * 0.05;
    }

    if (this.env) {
      for (const fl of this.env.flickerLights) {
        fl.light.intensity = fl.base * (0.75 + 0.25 * Math.sin(elapsed * 11 + fl.phase));
      }
    }
  }

  private updateVictoryOrbit(dt: number, elapsed: number) {
    this.victoryOrbitAngle += dt * 0.55;
    const camX = this.playerX + Math.sin(this.victoryOrbitAngle) * 6.2;
    const camZ = this.playerZ + Math.cos(this.victoryOrbitAngle) * 6.2;
    this.camera.position.set(camX, 2.8, camZ);
    this.camera.lookAt(this.playerX, 1.4, this.playerZ);

    // Victory celebratory jump wave
    this.playerRig.bodyPivot.position.y = Math.abs(Math.sin(elapsed * 5)) * 0.35;
    this.playerRig.leftArm.rotation.x = -2.6;
    this.playerRig.rightArm.rotation.x = -2.6;
    this.updateFX(dt);
  }

  private updateGameplay(dt: number, elapsed: number) {
    // Cooldowns & timers
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    if (this.poisonFlash > 0) this.poisonFlash = Math.max(0, this.poisonFlash - dt * 2.0);
    if (this.recoilKick > 0) this.recoilKick = Math.max(0, this.recoilKick - dt * 2.2);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleFlashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Reload progress
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const wId = this.activeWeapon;
        const stats = getWeaponStats(wId, this.weaponUpgrades[wId] || 1);
        const needed = stats.magSize - this.magAmmo[wId];
        const loaded = Math.min(needed, this.reserveAmmo[wId]);
        this.magAmmo[wId] += loaded;
        if (wId !== 'pistol') this.reserveAmmo[wId] -= loaded;
      }
    }

    // Automatic firing
    if (this.mouseDownLeft && WEAPONS[this.activeWeapon].automatic) {
      this.tryFireWeapon();
    }

    // Zero-drag virtual turn buttons
    if (this.virtualTurn !== 0) {
      this.yaw -= this.virtualTurn * 2.15 * this.settings.mouseSensitivity * dt;
    }

    // Player movement
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let inputX = this.virtualMoveX;
    let inputZ = this.virtualMoveY;
    if (this.keys['KeyW']) inputZ += 1;
    if (this.keys['KeyS']) inputZ -= 1;
    if (this.keys['KeyD']) inputX += 1;
    if (this.keys['KeyA']) inputX -= 1;

    const moving = Math.hypot(inputX, inputZ) > 0.08;
    const sprinting =
      (this.keys['ShiftLeft'] || this.keys['ShiftRight']) &&
      moving &&
      this.stamina > 4 &&
      !this.isAiming;

    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - 22 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * dt);
    }

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.playerX += this.dodgeDirX * 16.5 * dt;
      this.playerZ += this.dodgeDirZ * 16.5 * dt;
    } else if (moving) {
      const len = Math.hypot(inputX, inputZ);
      const nx = inputX / len;
      const nz = inputZ / len;
      const moveSpeed = sprinting ? 9.4 : this.isAiming ? 4.4 : 6.4;
      this.playerX += (forwardX * nz + rightX * nx) * moveSpeed * dt;
      this.playerZ += (forwardZ * nz + rightZ * nx) * moveSpeed * dt;
      this.walkAnimPhase += dt * (sprinting ? 14 : 9.5);
    }

    // Vertical jump & gravity
    if (!this.onGround) {
      this.playerVy -= 21 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.onGround = true;
      }
    }

    // Collide player against obstacles & arena perimeter
    this.resolveObstacleCollisions(0.55);

    // Update Police Officer 3D pose & animations
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.yaw + Math.PI;
    this.playerRig.bodyPivot.rotation.z = this.dodgeTimer > 0 ? 0.35 : 0;

    if (moving && this.onGround) {
      const swing = Math.sin(this.walkAnimPhase) * 0.65;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.55 - 0.2;
      this.playerRig.bodyPivot.position.y = Math.abs(Math.cos(this.walkAnimPhase)) * 0.06;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftLeg.rotation.x,
        0,
        10,
        dt,
      );
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(
        this.playerRig.rightLeg.rotation.x,
        0,
        10,
        dt,
      );
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(
        this.playerRig.leftArm.rotation.x,
        -0.25,
        10,
        dt,
      );
      this.playerRig.bodyPivot.position.y = 0;
    }

    // Aiming right arm & shoulder flashlight
    const targetArmPitch = -Math.PI / 2 - this.pitch + this.recoilKick;
    this.playerRig.rightArm.rotation.x = this.isReloading
      ? -0.6 + Math.sin(elapsed * 12) * 0.25
      : targetArmPitch;
    this.playerRig.flashlightTarget.position.set(0, 1.1 - this.pitch * 8, 12);

    // Smooth third-person over-the-shoulder camera with live Zoom In / Zoom Out
    const camDist = this.isAiming
      ? this.activeWeapon === 'sniper'
        ? 1.5
        : Math.max(1.8, this.customZoomDist * 0.56)
      : this.customZoomDist;
    const zoomFovShift = (this.customZoomDist - 4.1) * 2.1;
    const targetFov = this.isAiming
      ? this.activeWeapon === 'sniper'
        ? 28
        : 44
      : THREE.MathUtils.clamp((sprinting ? 68 : 62) + zoomFovShift, 44, 78);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
    this.camera.updateProjectionMatrix();

    const shoulderOffset = this.isAiming ? 0.68 : 0.85;
    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;

    const desiredCamX =
      this.playerX -
      forwardX * camDist * Math.cos(this.pitch) +
      rightX * shoulderOffset +
      shakeX;
    const desiredCamY =
      this.playerY + 1.95 + Math.sin(this.pitch) * camDist * 0.72 + shakeY;
    const desiredCamZ =
      this.playerZ -
      forwardZ * camDist * Math.cos(this.pitch) +
      rightZ * shoulderOffset;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 18, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 18, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 18, dt);

    _v3.set(
      this.playerX + forwardX * 26 + rightX * (shoulderOffset * 0.45),
      this.playerY + 1.55 - Math.sin(this.pitch) * 18,
      this.playerZ + forwardZ * 26 + rightZ * (shoulderOffset * 0.45),
    );
    this.camera.lookAt(_v3);

    // Toxic floor pools (Level 6 Underground Lab)
    if (this.env && this.env.toxicPools.length > 0) {
      for (const pool of this.env.toxicPools) {
        const d = Math.hypot(this.playerX - pool.x, this.playerZ - pool.z);
        if (d < pool.radius && this.playerY < 0.35 && this.dodgeTimer <= 0) {
          this.applyPlayerDamage(14 * dt, true);
        }
      }
      for (const fl of this.env.flickerLights) {
        fl.light.intensity = fl.base * (0.78 + 0.22 * Math.sin(elapsed * 9 + fl.phase));
      }
    } else if (this.env) {
      for (const fl of this.env.flickerLights) {
        fl.light.intensity = fl.base * (0.78 + 0.22 * Math.sin(elapsed * 9 + fl.phase));
      }
    }

    // Wave Spawner
    if (this.waveDelayTimer > 0) {
      this.waveDelayTimer -= dt;
    } else if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const nextType = this.spawnQueue.shift()!;
        this.spawnZombie(nextType);
        this.spawnTimer = this.level.waves[this.currentWaveIndex].spawnInterval;
      }
    }

    // Update Zombies AI
    this.updateZombies(dt, elapsed);

    // Update Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.phase += dt * 3;
      pk.mesh.rotation.y += dt * 1.8;
      pk.mesh.position.y = Math.sin(pk.phase) * 0.12;

      const dist = Math.hypot(pk.x - this.playerX, pk.z - this.playerZ);
      if (dist < 1.35) {
        if (pk.kind === 'health') {
          this.health = Math.min(this.maxHealth, this.health + 35);
          soundEngine.playPickup('health');
        } else {
          // Refill reserve ammo across all unlocked guns
          this.unlockedWeapons.forEach((wId) => {
            if (wId === 'pistol') return;
            const stats = getWeaponStats(wId, this.weaponUpgrades[wId] || 1);
            this.reserveAmmo[wId] += wId === 'grenade' ? 2 : stats.magSize * 2;
          });
          this.magAmmo.grenade = this.reserveAmmo.grenade;
          soundEngine.playPickup('ammo');
        }
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      } else if (pk.life <= 0) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }

    // Update Poison Clouds
    for (let i = this.poisonClouds.length - 1; i >= 0; i--) {
      const c = this.poisonClouds[i];
      c.life -= dt;
      const dist = Math.hypot(c.x - this.playerX, c.z - this.playerZ);
      if (dist < c.radius && this.dodgeTimer <= 0) {
        this.applyPlayerDamage(c.damagePerSec * dt, true);
      }
      const mat = c.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.35, c.life * 0.14);
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        mat.dispose();
        this.poisonClouds.splice(i, 1);
      }
    }

    // Update Grenades
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vy -= 18 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      if (g.y <= 0.18) {
        g.y = 0.18;
        g.vy = Math.abs(g.vy) * 0.42;
        g.vx *= 0.65;
        g.vz *= 0.65;
      }
      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.x += dt * 8;
      if (g.fuse <= 0) {
        this.detonateGrenade(g.x, g.y, g.z, g.damage);
        this.scene.remove(g.mesh);
        this.grenades.splice(i, 1);
      }
    }

    this.updateFX(dt);

    // Check Wave / Level completion
    const aliveCount = this.zombies.filter((z) => !z.dead).length;
    if (this.spawnQueue.length === 0 && aliveCount === 0 && this.levelFinishDelay < 0) {
      if (this.currentWaveIndex + 1 < this.level.waves.length) {
        this.startWave(this.currentWaveIndex + 1);
        // Helpful supply drop between waves
        this.spawnPickup('ammo', this.playerX + 3, this.playerZ - 3);
        if (this.health < 75) {
          this.spawnPickup('health', this.playerX - 3, this.playerZ - 3);
        }
      } else {
        this.levelFinishDelay = this.level.isBossLevel ? 2.2 : 1.0;
      }
    }

    if (this.levelFinishDelay > 0) {
      this.levelFinishDelay -= dt;
      if (this.levelFinishDelay <= 0) {
        this.levelFinishDelay = -1;
        this.exitPointerLock();
        const totalCoins = this.coinsEarned + this.level.rewardCoins;
        if (this.level.isBossLevel) {
          this.mode = 'victory_orbit';
          this.spawnParticles(this.playerX, 3.5, this.playerZ, 0xfbbf24, 30, 9);
          this.callbacks.onVictory({
            score: this.score,
            coinsEarned: totalCoins,
            kills: this.kills,
          });
        } else {
          this.mode = 'paused';
          this.callbacks.onLevelComplete({
            levelId: this.level.id,
            score: this.score,
            coinsEarned: totalCoins,
            kills: this.kills,
          });
        }
      }
    }

    // Throttled HUD updates (~24Hz for smooth React bars with minimal overhead)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.04) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private resolveObstacleCollisions(playerRadius: number) {
    const bound = this.level.arenaRadius - 0.8;
    const distFromOrigin = Math.hypot(this.playerX, this.playerZ);
    if (distFromOrigin > bound) {
      const s = bound / distFromOrigin;
      this.playerX *= s;
      this.playerZ *= s;
    }

    if (!this.env) return;
    for (const obs of this.env.obstacles) {
      const dx = this.playerX - obs.x;
      const dz = this.playerZ - obs.z;
      const minD = obs.radius + playerRadius;
      const d = Math.hypot(dx, dz);
      if (d < minD && d > 0.0001) {
        const push = (minD - d) / d;
        this.playerX += dx * push;
        this.playerZ += dz * push;
      }
    }
  }

  private updateZombies(dt: number, elapsed: number) {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      if (z.dead) {
        z.deathTimer -= dt;
        z.rig.root.rotation.x = THREE.MathUtils.damp(z.rig.root.rotation.x, -Math.PI / 2, 9, dt);
        z.rig.root.position.y = Math.max(-0.4, z.rig.root.position.y - dt * 0.45);
        if (z.deathTimer <= 0) {
          this.scene.remove(z.rig.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      // Hit flash feedback
      if (z.hitFlash > 0) {
        z.hitFlash -= dt;
        for (const m of z.rig.hitFlashMaterials) {
          m.emissive.setHex(z.hitFlash > 0 ? 0xffffff : 0x000000);
          m.emissiveIntensity = z.hitFlash > 0 ? 0.55 : 0;
        }
      }

      // Underground riser emerge animation
      if (z.riseProgress < 1) {
        z.riseProgress = Math.min(1, z.riseProgress + dt * 0.9);
        z.y = THREE.MathUtils.lerp(-2.1, 0, z.riseProgress);
        z.rig.root.position.set(z.x, z.y, z.z);
        continue;
      }

      // Damping knockback velocity
      z.x += z.vx * dt;
      z.z += z.vz * dt;
      z.vx = THREE.MathUtils.damp(z.vx, 0, 8, dt);
      z.vz = THREE.MathUtils.damp(z.vz, 0, 8, dt);

      const dx = this.playerX - z.x;
      const dz = this.playerZ - z.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      // Move toward player if outside attack reach
      if (dist > z.attackRange * 0.85) {
        z.x += dirX * z.speed * dt;
        z.z += dirZ * z.speed * dt;
      }

      // Separation from other zombies
      for (let j = 0; j < this.zombies.length; j++) {
        if (i === j) continue;
        const o = this.zombies[j];
        if (o.dead) continue;
        const sdx = z.x - o.x;
        const sdz = z.z - o.z;
        const minSep = z.radius + o.radius;
        const sd = Math.hypot(sdx, sdz);
        if (sd < minSep && sd > 0.001) {
          const push = ((minSep - sd) / sd) * 0.5;
          z.x += sdx * push;
          z.z += sdz * push;
        }
      }

      // Obstacle avoidance push
      if (this.env) {
        for (const obs of this.env.obstacles) {
          const odx = z.x - obs.x;
          const odz = z.z - obs.z;
          const minD = obs.radius + z.radius;
          const od = Math.hypot(odx, odz);
          if (od < minD && od > 0.001) {
            const push = (minD - od) / od;
            z.x += odx * push;
            z.z += odz * push;
          }
        }
      }

      // Face player
      z.rig.root.position.set(z.x, z.y, z.z);
      z.rig.root.rotation.y = Math.atan2(dx, dz);

      // Walk / Attack animation
      z.animPhase += dt * z.speed * 2.4;
      const swing = Math.sin(z.animPhase) * 0.55;
      z.rig.leftLeg.rotation.x = swing;
      z.rig.rightLeg.rotation.x = -swing;
      z.rig.leftArm.rotation.x = -Math.PI / 2.2 + Math.sin(z.animPhase) * 0.22;
      z.rig.rightArm.rotation.x = -Math.PI / 2.2 - Math.sin(z.animPhase) * 0.22;

      // Melee Attack
      if (z.attackTimer > 0) z.attackTimer -= dt;
      if (dist <= z.attackRange && z.attackTimer <= 0 && this.dodgeTimer <= 0) {
        z.attackTimer = z.attackCooldown;
        z.rig.leftArm.rotation.x = -Math.PI / 1.4;
        z.rig.rightArm.rotation.x = -Math.PI / 1.4;
        this.applyPlayerDamage(z.damage, false);
      }

      // Special abilities for Poison & Boss Zombies
      if (z.type === 'poison') {
        z.specialTimer -= dt;
        if (z.specialTimer <= 0 && dist < 10) {
          z.specialTimer = 4.2;
          this.spawnPoisonCloud(z.x, z.z, 2.3, 3.6);
        }
      } else if (z.type === 'boss') {
        z.specialTimer -= dt;
        if (z.specialTimer <= 0) {
          z.specialTimer = 5.2;
          // Boss Seismic Slam + Minion Summon
          soundEngine.playExplosion();
          soundEngine.playZombieGrowl('boss');
          this.cameraShake = Math.max(this.cameraShake, 0.45);
          this.spawnParticles(z.x, 0.3, z.z, 0xdc2626, 22, 9.5);
          if (dist < 7.2 && this.dodgeTimer <= 0 && this.playerY < 0.8) {
            this.applyPlayerDamage(28, false);
          }
          if (this.zombies.length < 14) {
            this.spawnZombie('fast', { x: z.x + 3.5, z: z.z + 2.5 });
            this.spawnZombie('poison', { x: z.x - 3.5, z: z.z - 2.5 });
          }
          this.showBanner('KING SLAM! DODGE THE SHOCKWAVE!', 1.8);
        }
      }
    }
    void elapsed;
  }

  private applyPlayerDamage(amount: number, isPoison: boolean) {
    if (this.mode !== 'playing' || this.health <= 0) return;
    this.health = Math.max(0, this.health - amount);
    if (isPoison) {
      this.poisonFlash = Math.max(this.poisonFlash, 0.65);
    } else {
      this.damageFlash = 0.85;
      this.cameraShake = Math.max(this.cameraShake, 0.25);
      soundEngine.playPlayerHurt();
    }

    if (this.health <= 0) {
      this.mode = 'paused';
      this.exitPointerLock();
      this.emitHud();
      this.callbacks.onGameOver({
        score: this.score,
        coinsEarned: this.coinsEarned,
        kills: this.kills,
      });
    }
  }

  private updateFX(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      (t.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t.life / t.maxLife);
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private emitHud() {
    const wId = this.activeWeapon;
    const stats = getWeaponStats(wId, this.weaponUpgrades[wId] || 1);
    const boss = this.zombies.find((z) => z.type === 'boss' && !z.dead);
    const alive = this.zombies.filter((z) => !z.dead).length + this.spawnQueue.length;

    let tutorialHint: string | null = null;
    if (this.level.hasTutorial) {
      tutorialHint =
        'Tap anywhere on screen to aim & shoot, use FWD/BACK to move, Radar to find zombies, and Zoom +/-';
    }

    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let nearestZombieDist: number | null = null;
    const radarZombies = this.zombies
      .filter((z) => !z.dead)
      .map((z) => {
        const wx = z.x - this.playerX;
        const wz = z.z - this.playerZ;
        const d = Math.hypot(wx, wz);
        if (nearestZombieDist === null || d < nearestZombieDist) {
          nearestZombieDist = d;
        }
        return {
          id: z.id,
          right: wx * rightX + wz * rightZ,
          forward: wx * forwardX + wz * forwardZ,
          type: z.type,
        };
      });

    const radarPickups = this.pickups.map((pk) => {
      const wx = pk.x - this.playerX;
      const wz = pk.z - this.playerZ;
      return {
        right: wx * rightX + wz * rightZ,
        forward: wx * forwardX + wz * forwardZ,
        kind: pk.kind,
      };
    });

    this.callbacks.onHudUpdate({
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      dodgeCooldown: Math.max(0, Number(this.dodgeCooldown.toFixed(1))),
      activeWeapon: wId,
      ammoInMag: this.magAmmo[wId],
      maxMag: stats.magSize,
      reserveAmmo: this.reserveAmmo[wId],
      grenades: this.reserveAmmo.grenade,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading
        ? Math.min(1, 1 - this.reloadTimer / this.reloadTotal)
        : 0,
      isAiming: this.isAiming,
      score: this.score,
      coinsEarned: this.coinsEarned,
      kills: this.kills,
      wave: this.currentWaveIndex + 1,
      totalWaves: this.level.waves.length,
      zombiesRemaining: alive,
      levelId: this.level.id,
      levelName: this.level.name,
      pointerLocked: this.pointerLocked,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      poisonFlash: this.poisonFlash,
      bossName: boss ? ZOMBIES.boss.label : null,
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      bannerText: this.bannerText,
      tutorialHint,
      radarZombies,
      radarPickups,
      nearestZombieDist:
        nearestZombieDist !== null ? Math.round(nearestZombieDist) : null,
      zoomPercent: Math.round((4.1 / this.customZoomDist) * 100),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.clearEntities();
    if (this.env) {
      this.env.disposables.forEach((d) => d.dispose());
    }
    this.contactShadowTex.dispose();
    this.particleGeo.dispose();
    this.cloudGeo.dispose();
    this.grenadeGeo.dispose();
    this.grenadeMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
