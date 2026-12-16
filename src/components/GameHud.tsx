import React from 'react';
import { Pause, Settings, Crosshair, ZoomIn, ZoomOut } from 'lucide-react';
import { WEAPON_ORDER, WEAPONS } from '../game/data';
import { HudSnapshot, WeaponId } from '../game/types';
import { RadarMap } from './RadarMap';

interface GameHudProps {
  hud: HudSnapshot;
  unlockedWeapons: WeaponId[];
  touchActive: boolean;
  onPause: () => void;
  onSettings: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  unlockedWeapons,
  touchActive,
  onPause,
  onSettings,
  onSelectWeapon,
  onZoomIn,
  onZoomOut,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const hpColor =
    hpPct > 55 ? 'bg-emerald-500' : hpPct > 28 ? 'bg-amber-500' : 'bg-red-600';

  const weaponDef = WEAPONS[hud.activeWeapon];
  const spreadPx = hud.isAiming ? 6 : 14;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Damage & Poison Screen Vignettes */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 border-[14px] border-red-600/70 bg-red-900/25"
          style={{ opacity: hud.damageFlash }}
        />
      )}
      {hud.poisonFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 border-[12px] border-emerald-500/60 bg-emerald-900/20"
          style={{ opacity: hud.poisonFlash }}
        />
      )}

      {/* Top Row: Left Status | Center Boss/Banner | Right Score & Controls */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Officer Vitals + Tactical Zombie Radar Map */}
        <div className="flex flex-col items-start gap-2.5">
          <div className="min-w-[220px] rounded-lg border border-white/10 bg-[#0b0e14]/88 px-4 py-3 shadow-lg">
            <div className="flex items-center justify-between gap-3 text-xs text-stone-400">
              <span className="font-semibold text-stone-200">
                Level {hud.levelId} · {hud.levelName}
              </span>
              <span className="font-mono-num text-red-400">
                Wave {hud.wave}/{hud.totalWaves}
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-stone-300">Health</span>
              <span className="font-mono-num font-bold text-white">
                {hud.health} / {hud.maxHealth}
              </span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-sm bg-neutral-800">
              <div
                className={`h-full transition-all duration-150 ${hpColor}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-stone-400">
              <span>Stamina</span>
              <span className="font-mono-num">
                {hud.dodgeCooldown > 0 ? `Dodge ${hud.dodgeCooldown}s` : 'Dodge Ready'}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-neutral-800">
              <div
                className="h-full bg-sky-400 transition-all duration-100"
                style={{ width: `${hud.stamina}%` }}
              />
            </div>
          </div>

          <RadarMap
            zombies={hud.radarZombies}
            pickups={hud.radarPickups}
            nearestDist={hud.nearestZombieDist}
          />
        </div>

        {/* Top-Center: Boss Bar & Wave Announcements */}
        <div className="flex flex-col items-center gap-2">
          {hud.bossName && (
            <div className="w-[min(420px,52vw)] rounded-lg border border-red-500/40 bg-[#14090c]/92 px-4 py-2.5 shadow-xl">
              <div className="flex items-center justify-between text-xs font-bold tracking-wide text-red-200">
                <span className="font-display text-sm uppercase">{hud.bossName}</span>
                <span className="font-mono-num">
                  {Math.max(0, Math.ceil(hud.bossHp))} / {hud.bossMaxHp}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden rounded-sm bg-black/70">
                <div
                  className="h-full bg-gradient-to-r from-red-700 to-amber-500 transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.bannerText && (
            <div className="rounded-md border border-red-500/40 bg-[#0d0f14]/92 px-5 py-2 font-display text-lg font-bold tracking-wider text-amber-300 shadow-lg">
              {hud.bannerText}
            </div>
          )}
        </div>

        {/* Top-Right: Score, Kills, Coins, Zoom +/-, Pause & Settings */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-start gap-2.5">
            <div className="rounded-lg border border-white/10 bg-[#0b0e14]/88 px-4 py-2.5 text-right shadow-lg">
              <div className="flex items-center justify-end gap-4 text-xs text-stone-400">
                <span>
                  Score{' '}
                  <strong className="font-mono-num text-sm text-white">{hud.score}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Kills{' '}
                  <strong className="font-mono-num text-sm text-red-400">{hud.kills}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Coins{' '}
                  <strong className="font-mono-num text-sm text-amber-400">
                    {hud.coinsEarned}
                  </strong>
                </span>
              </div>
              <div className="mt-1 text-xs text-stone-400">
                Hostiles Left:{' '}
                <span className="font-mono-num font-bold text-stone-100">
                  {hud.zombiesRemaining}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onSettings}
              title="Settings"
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0b0e14]/88 text-stone-200 transition-colors hover:border-white/35 hover:text-white"
            >
              <Settings className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0b0e14]/88 text-stone-200 transition-colors hover:border-red-500/60 hover:text-red-400"
            >
              <Pause className="h-5 w-5" />
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0b0e14]/88 px-2.5 py-1.5 shadow-lg">
            <button
              type="button"
              onClick={onZoomOut}
              title="Zoom Out (-)"
              aria-label="Zoom Out"
              className="flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-neutral-900 text-stone-200 hover:border-white/40 hover:text-white active:scale-95"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[44px] text-center font-mono-num text-xs font-semibold text-stone-200">
              {hud.zoomPercent}%
            </span>
            <button
              type="button"
              onClick={onZoomIn}
              title="Zoom In (+)"
              aria-label="Zoom In"
              className="flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-neutral-900 text-stone-200 hover:border-white/40 hover:text-white active:scale-95"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Dynamic Reticle & Hitmarker */}
      <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          {/* Top / Bottom / Left / Right reticle ticks */}
          <div
            className="absolute h-2.5 w-0.5 bg-white/85"
            style={{ transform: `translateY(-${spreadPx}px)` }}
          />
          <div
            className="absolute h-2.5 w-0.5 bg-white/85"
            style={{ transform: `translateY(${spreadPx}px)` }}
          />
          <div
            className="absolute h-0.5 w-2.5 bg-white/85"
            style={{ transform: `translateX(-${spreadPx}px)` }}
          />
          <div
            className="absolute h-0.5 w-2.5 bg-white/85"
            style={{ transform: `translateX(${spreadPx}px)` }}
          />
          <div className="h-1 w-1 rounded-full bg-red-500" />

          {hud.hitMarker !== 'none' && (
            <Crosshair
              className={`absolute h-7 w-7 rotate-45 ${
                hud.hitMarker === 'kill' ? 'text-red-500' : 'text-amber-300'
              }`}
            />
          )}
        </div>

        {hud.isReloading && (
          <div className="absolute mt-16 flex flex-col items-center gap-1 rounded bg-black/80 px-3 py-1.5 text-xs font-medium text-amber-300">
            <span>Reloading</span>
            <div className="h-1 w-24 overflow-hidden rounded-full bg-neutral-700">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Row: Tutorial Hint (Center) & Weapon / Ammo Counter (Right) */}
      <div className="flex items-end justify-between gap-4">
        <div className="hidden sm:block">
          {!touchActive && !hud.pointerLocked && (
            <div className="rounded border border-white/10 bg-[#0b0e14]/82 px-3 py-1.5 text-xs text-stone-300">
              Click arena to lock mouse aim · Right-click to zoom
            </div>
          )}
        </div>

        {hud.tutorialHint && (
          <div className="hidden md:block rounded border border-white/10 bg-[#0b0e14]/85 px-4 py-2 text-xs text-stone-300">
            {hud.tutorialHint}
          </div>
        )}

        {/* Bottom-Right Weapon & Ammo Panel */}
        <div className="ml-auto flex flex-col items-end gap-2">
          {!touchActive && (
            <div className="flex items-center gap-1.5">
              {WEAPON_ORDER.filter((w) => unlockedWeapons.includes(w)).map((w) => {
                const def = WEAPONS[w];
                const active = w === hud.activeWeapon;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onSelectWeapon(w)}
                    className={`pointer-events-auto rounded border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'border-red-500 bg-red-600/90 text-white'
                        : 'border-white/15 bg-[#0b0e14]/85 text-stone-400 hover:text-white'
                    }`}
                  >
                    {def.slot}. {def.name.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          )}

          <div className="min-w-[210px] rounded-lg border border-white/10 bg-[#0b0e14]/88 px-4 py-2.5 text-right shadow-lg">
            <div className="text-xs font-medium text-stone-400">{weaponDef.name}</div>
            <div className="mt-0.5 flex items-baseline justify-end gap-1.5">
              <span
                className={`font-mono-num text-2xl font-bold ${
                  hud.ammoInMag === 0 ? 'text-red-500' : 'text-white'
                }`}
              >
                {weaponDef.isExplosive ? hud.grenades : hud.ammoInMag}
              </span>
              {!weaponDef.isExplosive && (
                <span className="font-mono-num text-sm text-stone-400">
                  / {hud.activeWeapon === 'pistol' ? '∞' : hud.reserveAmmo}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
