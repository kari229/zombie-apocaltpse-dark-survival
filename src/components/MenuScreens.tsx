import React, { useState } from 'react';
import {
  Play,
  Map,
  ShoppingBag,
  Settings,
  ArrowLeft,
  Lock,
  Check,
  RotateCcw,
  Trophy,
  Skull,
} from 'lucide-react';
import { getWeaponStats, LEVELS, WEAPON_ORDER, WEAPONS } from '../game/data';
import { GameScreen, GameSettings, SaveData, WeaponId } from '../game/types';
import { PWAInstallButton } from './PWAControls';

interface MenuScreensProps {
  screen: Exclude<GameScreen, 'playing'>;
  saveData: SaveData;
  lastRunStats: {
    levelId: number;
    score: number;
    coinsEarned: number;
    kills: number;
  } | null;
  isInGameOverlay: boolean;
  onNavigate: (s: GameScreen) => void;
  onStartLevel: (levelId: number) => void;
  onResume: () => void;
  onRestartLevel: () => void;
  onQuitToMenu: () => void;
  onBuyOrEquipWeapon: (id: WeaponId) => void;
  onUpgradeWeapon: (id: WeaponId) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onResetProgress: () => void;
}

export const MenuScreens: React.FC<MenuScreensProps> = ({
  screen,
  saveData,
  lastRunStats,
  isInGameOverlay,
  onNavigate,
  onStartLevel,
  onResume,
  onRestartLevel,
  onQuitToMenu,
  onBuyOrEquipWeapon,
  onUpgradeWeapon,
  onUpdateSettings,
  onResetProgress,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  if (screen === 'menu') {
    const continueLevel = Math.min(LEVELS.length, saveData.unlockedLevel);
    return (
      <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-r from-[#07090e]/95 via-[#07090e]/75 to-transparent p-6 sm:p-12">
        {/* Top Metadata Strip (No pills, clean unboxed separators) */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="font-display text-lg font-bold tracking-wider text-red-500">
            DARK SURVIVAL
          </div>
          <div className="flex items-center gap-4 text-xs text-stone-300">
            <span>
              Coins <strong className="font-mono-num text-amber-400">{saveData.coins}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Sector{' '}
              <strong className="font-mono-num text-white">
                {saveData.unlockedLevel}/10
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Kills{' '}
              <strong className="font-mono-num text-red-400">{saveData.totalKills}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Best{' '}
              <strong className="font-mono-num text-white">{saveData.highScore}</strong>
            </span>
          </div>
        </div>

        {/* Hero Title & Primary Actions */}
        <div className="my-auto max-w-xl">
          <p className="text-xs font-semibold tracking-widest text-red-400 uppercase">
            3D Horror Survival Shooter
          </p>
          <h1 className="mt-2 font-display text-5xl leading-[1.02] font-bold tracking-tight text-white sm:text-7xl">
            ZOMBIE APOCALYPSE: DARK SURVIVAL
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-stone-300 sm:text-base">
            Hold the line across 10 overrun sectors. Scavenge ammo, upgrade your arsenal, and
            defeat the Giant Zombie King.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:max-w-xs">
            <button
              type="button"
              onClick={() => onStartLevel(continueLevel)}
              className="flex items-center justify-center gap-2.5 rounded-lg bg-red-600 px-6 py-3.5 font-display text-lg font-bold tracking-wide text-white shadow-lg transition-colors hover:bg-red-500 whitespace-nowrap shrink-0"
            >
              <Play className="h-5 w-5 fill-current" />
              Start Game · Level {continueLevel}
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('levels')}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#11151f]/90 px-4 py-3 text-sm font-semibold text-stone-100 transition-colors hover:border-red-500/60 hover:text-white whitespace-nowrap shrink-0"
              >
                <Map className="h-4 w-4 text-red-400" />
                Levels
              </button>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#11151f]/90 px-4 py-3 text-sm font-semibold text-stone-100 transition-colors hover:border-amber-500/60 hover:text-white whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="h-4 w-4 text-amber-400" />
                Weapons
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#0d1018]/80 px-4 py-2.5 text-sm font-medium text-stone-300 transition-colors hover:border-white/30 hover:text-white whitespace-nowrap shrink-0"
            >
              <Settings className="h-4 w-4" />
              Settings & Controls
            </button>

            <PWAInstallButton variant="menu" />
          </div>
        </div>

        {/* Bottom Controls Summary */}
        <div className="text-xs text-stone-400">
          Tap Screen to Aim & Shoot · FWD/BACK to Move · Zoom In/Out (+/-) · Radar Map: Track Zombies
        </div>
      </div>
    );
  }

  if (screen === 'levels') {
    return (
      <div className="fixed inset-0 z-20 flex flex-col bg-[#080a0f]/95 p-6 sm:p-10">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-white/10 pb-4">
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-neutral-900 px-4 py-2 text-sm font-semibold text-stone-200 hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <h2 className="font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">
            Select Sector (1–10)
          </h2>
          <div className="text-sm text-stone-300">
            Coins <strong className="font-mono-num text-amber-400">{saveData.coins}</strong>
          </div>
        </div>

        <div className="dark-scroll mx-auto mt-6 grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {LEVELS.map((lvl) => {
            const unlocked = lvl.id <= saveData.unlockedLevel;
            const completed = saveData.completedLevels.includes(lvl.id);
            const best = saveData.bestScores[lvl.id] ?? 0;

            return (
              <div
                key={lvl.id}
                className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                  unlocked
                    ? 'border-white/12 bg-[#11151f] hover:border-red-500/50'
                    : 'border-white/5 bg-[#0c0e14]/70 opacity-65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <span>{lvl.subtitle}</span>
                    <span className="font-mono-num">
                      {completed ? 'Cleared' : unlocked ? 'Available' : 'Locked'}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                    {lvl.id}. {lvl.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-stone-300">
                    {lvl.description}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-stone-400">
                    <span>Waves {lvl.waves.length}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Reward <strong className="font-mono-num text-amber-400">+{lvl.rewardCoins}</strong>
                    </span>
                    {best > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Best <strong className="font-mono-num text-white">{best}</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onStartLevel(lvl.id)}
                  className={`mt-4 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    unlocked
                      ? 'bg-red-600 text-white hover:bg-red-500'
                      : 'cursor-not-allowed bg-neutral-800 text-stone-500'
                  }`}
                >
                  {unlocked ? (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      Deploy
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Clear Level {lvl.id - 1}
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (screen === 'shop') {
    return (
      <div className="fixed inset-0 z-20 flex flex-col bg-[#080a0f]/95 p-6 sm:p-10">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-white/10 pb-4">
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-neutral-900 px-4 py-2 text-sm font-semibold text-stone-200 hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <h2 className="font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">
            Armory & Upgrades
          </h2>
          <div className="text-sm text-stone-300">
            Coins <strong className="font-mono-num text-amber-400">{saveData.coins}</strong>
          </div>
        </div>

        <div className="dark-scroll mx-auto mt-6 grid w-full max-w-6xl flex-1 grid-cols-1 gap-4 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {WEAPON_ORDER.map((wId) => {
            const def = WEAPONS[wId];
            const unlocked = saveData.unlockedWeapons.includes(wId);
            const equipped = saveData.equippedWeapon === wId;
            const upgradeLvl = saveData.weaponUpgrades[wId] || 1;
            const stats = getWeaponStats(wId, upgradeLvl);
            const canBuy = !unlocked && saveData.coins >= def.unlockCost;
            const canUpgrade =
              unlocked &&
              upgradeLvl < def.maxUpgradeLevel &&
              saveData.coins >= stats.upgradeCost;

            return (
              <div
                key={wId}
                className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#11151f] p-5"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <span>{def.subtitle}</span>
                    <span className="font-mono-num text-amber-300">
                      {unlocked ? `Tier ${upgradeLvl}/${def.maxUpgradeLevel}` : 'Locked'}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                    {def.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-stone-300">
                    {def.description}
                  </p>

                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex justify-between text-stone-300">
                      <span>Damage</span>
                      <span className="font-mono-num font-bold text-white">
                        {stats.damage}
                        {def.pellets > 1 ? ` × ${def.pellets}` : ''}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-300">
                      <span>Capacity</span>
                      <span className="font-mono-num font-bold text-white">
                        {stats.magSize}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-300">
                      <span>Fire Rate</span>
                      <span className="font-mono-num font-bold text-white">
                        {stats.fireRate}/s
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex gap-2">
                  {!unlocked ? (
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onBuyOrEquipWeapon(wId)}
                      className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        canBuy
                          ? 'bg-amber-600 text-white hover:bg-amber-500'
                          : 'cursor-not-allowed bg-neutral-800 text-stone-500'
                      }`}
                    >
                      Unlock · {def.unlockCost} Coins
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onBuyOrEquipWeapon(wId)}
                        className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          equipped
                            ? 'bg-emerald-700/80 text-white'
                            : 'border border-white/15 bg-neutral-900 text-stone-200 hover:border-white/35'
                        }`}
                      >
                        {equipped ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Check className="h-4 w-4" /> Equipped
                          </span>
                        ) : (
                          'Equip'
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!canUpgrade}
                        onClick={() => onUpgradeWeapon(wId)}
                        className={`flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          upgradeLvl >= def.maxUpgradeLevel
                            ? 'bg-neutral-800 text-stone-400'
                            : canUpgrade
                              ? 'bg-red-600 text-white hover:bg-red-500'
                              : 'cursor-not-allowed bg-neutral-800 text-stone-500'
                        }`}
                      >
                        {upgradeLvl >= def.maxUpgradeLevel
                          ? 'Maxed'
                          : `Upgrade · ${stats.upgradeCost}`}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (screen === 'settings') {
    const s = saveData.settings;
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090e]/92 p-6">
        <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#11151f] p-6 shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
            <h2 className="font-display text-2xl font-bold text-white">
              Settings & Controls
            </h2>
            <div className="flex items-center gap-2">
              <PWAInstallButton variant="compact" />
              <button
                type="button"
                onClick={() => onNavigate(isInGameOverlay ? 'paused' : 'menu')}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-stone-200 hover:text-white whitespace-nowrap shrink-0"
              >
                Close
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-5 text-sm">
            <div>
              <div className="flex justify-between text-stone-300">
                <span>Music Volume</span>
                <span className="font-mono-num">{Math.round(s.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.musicVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...s, musicVolume: Number(e.target.value) })
                }
                className="mt-2 w-full accent-red-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-stone-300">
                <span>Sound Effects</span>
                <span className="font-mono-num">{Math.round(s.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={s.sfxVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...s, sfxVolume: Number(e.target.value) })
                }
                className="mt-2 w-full accent-red-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-stone-300">
                <span>Aim Sensitivity</span>
                <span className="font-mono-num">{s.mouseSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.1}
                value={s.mouseSensitivity}
                onChange={(e) =>
                  onUpdateSettings({ ...s, mouseSensitivity: Number(e.target.value) })
                }
                className="mt-2 w-full accent-red-500"
              />
            </div>

            <div>
              <div className="text-stone-300">On-Screen Touch Controls</div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['auto', 'on', 'off'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSettings({ ...s, touchControls: mode })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize whitespace-nowrap shrink-0 ${
                      s.touchControls === mode
                        ? 'border-red-500 bg-red-600/85 text-white'
                        : 'border-white/15 bg-neutral-900 text-stone-300'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-stone-300">Third-Person Camera</div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['close', 'normal', 'wide'] as const).map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => onUpdateSettings({ ...s, cameraDistance: dist })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize whitespace-nowrap shrink-0 ${
                      s.cameraDistance === dist
                        ? 'border-red-500 bg-red-600/85 text-white'
                        : 'border-white/15 bg-neutral-900 text-stone-300'
                    }`}
                  >
                    {dist}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex items-center gap-2 text-xs font-semibold text-red-400 hover:text-red-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Saved Progress
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2">
                  <span className="text-xs text-red-200">
                    Erase all unlocked levels and weapons?
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetProgress();
                        setConfirmReset(false);
                      }}
                      className="rounded bg-red-600 px-3 py-1 text-xs font-semibold text-white"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded border border-white/15 px-3 py-1 text-xs text-stone-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#07090e]/85 p-6">
        <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#11151f] p-6 text-center shadow-2xl">
          <h2 className="font-display text-3xl font-bold text-white">Game Paused</h2>
          <p className="mt-1 text-xs text-stone-400">Catch your breath before the next wave</p>
          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={onResume}
              className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0"
            >
              Resume Fight
            </button>
            <button
              type="button"
              onClick={onRestartLevel}
              className="rounded-lg border border-white/15 bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-stone-200 hover:text-white whitespace-nowrap shrink-0"
            >
              Restart Level
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="rounded-lg border border-white/15 bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-stone-200 hover:text-white whitespace-nowrap shrink-0"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={onQuitToMenu}
              className="rounded-lg border border-white/10 px-5 py-2.5 text-sm font-medium text-stone-400 hover:text-white whitespace-nowrap shrink-0"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'gameover') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0507]/90 p-6">
        <div className="w-full max-w-md rounded-xl border border-red-500/35 bg-[#130b0e] p-7 text-center shadow-2xl">
          <Skull className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-3 font-display text-4xl font-bold text-red-500">
            Officer Down
          </h2>
          <p className="mt-2 text-sm text-stone-300">
            The horde overwhelmed your position, but you kept your scavenged coins.
          </p>

          {lastRunStats && (
            <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-black/40 p-3 text-xs">
              <div>
                <div className="text-stone-400">Score</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-white">
                  {lastRunStats.score}
                </div>
              </div>
              <div>
                <div className="text-stone-400">Kills</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-red-400">
                  {lastRunStats.kills}
                </div>
              </div>
              <div>
                <div className="text-stone-400">Coins Kept</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-amber-400">
                  +{lastRunStats.coinsEarned}
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={onRestartLevel}
              className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0"
            >
              Retry Sector
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-5 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-900/40 whitespace-nowrap shrink-0"
            >
              Upgrade Weapons
            </button>
            <button
              type="button"
              onClick={onQuitToMenu}
              className="rounded-lg border border-white/15 px-5 py-2.5 text-sm text-stone-300 hover:text-white whitespace-nowrap shrink-0"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'level_complete' && lastRunStats) {
    const nextLvl = Math.min(LEVELS.length, lastRunStats.levelId + 1);
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070b0f]/88 p-6">
        <div className="w-full max-w-md rounded-xl border border-emerald-500/35 bg-[#0e1519] p-7 text-center shadow-2xl">
          <Check className="mx-auto h-12 w-12 text-emerald-400" />
          <h2 className="mt-3 font-display text-4xl font-bold text-white">
            Sector {lastRunStats.levelId} Cleared
          </h2>
          <p className="mt-2 text-sm text-stone-300">
            Area secured. Proceed to the next sector or upgrade your firepower.
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-black/40 p-3 text-xs">
            <div>
              <div className="text-stone-400">Score</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-white">
                {lastRunStats.score}
              </div>
            </div>
            <div>
              <div className="text-stone-400">Kills</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-red-400">
                {lastRunStats.kills}
              </div>
            </div>
            <div>
              <div className="text-stone-400">Coins Earned</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-amber-400">
                +{lastRunStats.coinsEarned}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => onStartLevel(nextLvl)}
              className="rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0"
            >
              Next: Level {nextLvl} · {LEVELS[nextLvl - 1].name}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-5 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-900/40 whitespace-nowrap shrink-0"
            >
              Weapon Shop
            </button>
            <button
              type="button"
              onClick={onQuitToMenu}
              className="rounded-lg border border-white/15 px-5 py-2.5 text-sm text-stone-300 hover:text-white whitespace-nowrap shrink-0"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Final Victory Screen after defeating the Giant Zombie King on Level 10
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-t from-[#090b0f]/95 via-[#090b0f]/60 to-transparent p-6">
      <div className="w-full max-w-lg rounded-xl border border-amber-400/50 bg-[#121016]/94 p-8 text-center shadow-2xl">
        <Trophy className="mx-auto h-14 w-14 text-amber-400" />
        <h2 className="mt-3 font-display text-4xl font-bold text-amber-300 sm:text-5xl">
          Humanity Saved!
        </h2>
        <p className="mt-2 text-sm text-stone-200">
          You defeated the Giant Zombie King and ended the apocalypse across all 10 sectors.
        </p>

        {lastRunStats && (
          <div className="mt-5 grid grid-cols-3 gap-2 rounded-lg border border-white/10 bg-black/50 p-3 text-xs">
            <div>
              <div className="text-stone-400">Final Score</div>
              <div className="mt-0.5 font-mono-num text-lg font-bold text-white">
                {lastRunStats.score}
              </div>
            </div>
            <div>
              <div className="text-stone-400">Kills</div>
              <div className="mt-0.5 font-mono-num text-lg font-bold text-red-400">
                {lastRunStats.kills}
              </div>
            </div>
            <div>
              <div className="text-stone-400">Reward</div>
              <div className="mt-0.5 font-mono-num text-lg font-bold text-amber-400">
                +{lastRunStats.coinsEarned}
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => onNavigate('levels')}
            className="flex-1 rounded-lg bg-red-600 px-5 py-3 font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0"
          >
            Replay Any Sector
          </button>
          <button
            type="button"
            onClick={onQuitToMenu}
            className="flex-1 rounded-lg border border-white/20 bg-neutral-900 px-5 py-3 font-semibold text-stone-200 hover:text-white whitespace-nowrap shrink-0"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
