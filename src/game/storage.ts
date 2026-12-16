import { SaveData, WeaponId } from './types';

const STORAGE_KEY = 'zombie_apocalypse_dark_survival_save_v1';

export const DEFAULT_SAVE: SaveData = {
  coins: 120,
  unlockedLevel: 1,
  completedLevels: [],
  bestScores: {},
  totalKills: 0,
  highScore: 0,
  unlockedWeapons: ['pistol'],
  weaponUpgrades: {
    pistol: 1,
    shotgun: 1,
    assault: 1,
    sniper: 1,
    grenade: 1,
    plasma: 1,
  },
  equippedWeapon: 'pistol',
  settings: {
    musicVolume: 0.45,
    sfxVolume: 0.75,
    mouseSensitivity: 1.0,
    touchControls: 'on',
    cameraDistance: 'normal',
  },
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      weaponUpgrades: {
        ...DEFAULT_SAVE.weaponUpgrades,
        ...(parsed.weaponUpgrades ?? {}),
      },
      settings: {
        ...DEFAULT_SAVE.settings,
        ...(parsed.settings ?? {}),
      },
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
        ? (parsed.unlockedWeapons.filter((w): w is WeaponId =>
            ['pistol', 'shotgun', 'assault', 'sniper', 'grenade', 'plasma'].includes(w),
          ) as WeaponId[])
        : ['pistol'],
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetSaveData(): SaveData {
  const fresh = structuredClone(DEFAULT_SAVE);
  persistSaveData(fresh);
  return fresh;
}
