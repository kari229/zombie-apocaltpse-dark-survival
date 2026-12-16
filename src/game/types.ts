export type WeaponId =
  | 'pistol'
  | 'shotgun'
  | 'assault'
  | 'sniper'
  | 'grenade'
  | 'plasma';

export type ZombieType =
  | 'normal'
  | 'fast'
  | 'heavy'
  | 'poison'
  | 'giant'
  | 'boss';

export type EnvironmentTheme =
  | 'street'
  | 'hospital'
  | 'cemetery'
  | 'school'
  | 'forest'
  | 'lab'
  | 'ruined_city'
  | 'military'
  | 'kingdom'
  | 'boss_citadel';

export type GameScreen =
  | 'menu'
  | 'levels'
  | 'shop'
  | 'settings'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'level_complete'
  | 'victory';

export interface WeaponDefinition {
  id: WeaponId;
  slot: number;
  name: string;
  subtitle: string;
  description: string;
  unlockCost: number;
  baseDamage: number;
  damagePerLevel: number;
  baseMagSize: number;
  magPerLevel: number;
  baseFireRate: number; // shots per second
  fireRatePerLevel: number;
  reloadTime: number; // seconds
  spread: number; // radians
  pellets: number;
  range: number;
  automatic: boolean;
  isExplosive?: boolean;
  isPiercing?: boolean;
  isSpecial?: boolean;
  accentColor: string;
  muzzleColor: number;
  maxUpgradeLevel: number;
  upgradeBaseCost: number;
}

export interface ZombieDefinition {
  type: ZombieType;
  label: string;
  baseHp: number;
  baseSpeed: number;
  baseDamage: number;
  attackRange: number;
  attackCooldown: number;
  radius: number;
  height: number;
  scoreValue: number;
  coinValue: number;
  scale: number;
}

export interface WaveConfig {
  spawns: Array<{ type: ZombieType; count: number }>;
  spawnInterval: number;
  delayBeforeWave: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  description: string;
  theme: EnvironmentTheme;
  fogColor: number;
  fogDensity: number;
  skyColor: number;
  groundColor: number;
  ambientSky: number;
  ambientGround: number;
  keyLightColor: number;
  keyLightIntensity: number;
  accentLightColor: number;
  arenaRadius: number;
  hpMultiplier: number;
  speedMultiplier: number;
  damageMultiplier: number;
  rewardCoins: number;
  hasUndergroundRisers?: boolean;
  hasToxicTraps?: boolean;
  hasTutorial?: boolean;
  isBossLevel?: boolean;
  waves: WaveConfig[];
}

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  mouseSensitivity: number;
  touchControls: 'auto' | 'on' | 'off';
  cameraDistance: 'normal' | 'close' | 'wide';
}

export interface SaveData {
  coins: number;
  unlockedLevel: number;
  completedLevels: number[];
  bestScores: Record<number, number>;
  totalKills: number;
  highScore: number;
  unlockedWeapons: WeaponId[];
  weaponUpgrades: Record<WeaponId, number>;
  equippedWeapon: WeaponId;
  settings: GameSettings;
}

export interface RadarBlip {
  id: number;
  right: number;
  forward: number;
  type: ZombieType;
}

export interface RadarPickup {
  right: number;
  forward: number;
  kind: 'health' | 'ammo';
}

export interface HudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  dodgeCooldown: number;
  activeWeapon: WeaponId;
  ammoInMag: number;
  maxMag: number;
  reserveAmmo: number;
  grenades: number;
  isReloading: boolean;
  reloadProgress: number;
  isAiming: boolean;
  score: number;
  coinsEarned: number;
  kills: number;
  wave: number;
  totalWaves: number;
  zombiesRemaining: number;
  levelId: number;
  levelName: string;
  pointerLocked: boolean;
  hitMarker: 'none' | 'hit' | 'kill';
  damageFlash: number;
  poisonFlash: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bannerText: string | null;
  tutorialHint: string | null;
  radarZombies: RadarBlip[];
  radarPickups: RadarPickup[];
  nearestZombieDist: number | null;
  zoomPercent: number;
}
