import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MenuScreens } from './components/MenuScreens';
import { OfflineIndicator } from './components/PWAControls';
import { TouchControls } from './components/TouchControls';
import { soundEngine } from './game/audio';
import { getWeaponStats, LEVELS, WEAPONS } from './game/data';
import { ZombieGameEngine } from './game/engine';
import { loadSaveData, persistSaveData, resetSaveData } from './game/storage';
import {
  GameScreen,
  GameSettings,
  HudSnapshot,
  SaveData,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  health: 100,
  maxHealth: 100,
  stamina: 100,
  dodgeCooldown: 0,
  activeWeapon: 'pistol',
  ammoInMag: 15,
  maxMag: 15,
  reserveAmmo: 999,
  grenades: 3,
  isReloading: false,
  reloadProgress: 0,
  isAiming: false,
  score: 0,
  coinsEarned: 0,
  kills: 0,
  wave: 1,
  totalWaves: 2,
  zombiesRemaining: 0,
  levelId: 1,
  levelName: 'Abandoned Street',
  pointerLocked: false,
  hitMarker: 'none',
  damageFlash: 0,
  poisonFlash: 0,
  bossName: null,
  bossHp: 0,
  bossMaxHp: 0,
  bannerText: null,
  tutorialHint: null,
  radarZombies: [],
  radarPickups: [],
  nearestZombieDist: null,
  zoomPercent: 100,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ZombieGameEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(saveData);
  saveRef.current = saveData;

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [inGameSession, setInGameSession] = useState(false);
  const [activeLevelId, setActiveLevelId] = useState(1);
  const activeLevelIdRef = useRef(1);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [lastRunStats, setLastRunStats] = useState<{
    levelId: number;
    score: number;
    coinsEarned: number;
    kills: number;
  } | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const coarse =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    setIsTouchDevice(coarse);
  }, []);

  const commitSave = (updater: (prev: SaveData) => SaveData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  };

  useEffect(() => {
    if (!canvasMountRef.current) return;

    soundEngine.setVolumes(
      saveRef.current.settings.musicVolume,
      saveRef.current.settings.sfxVolume,
    );

    const engine = new ZombieGameEngine(
      canvasMountRef.current,
      saveRef.current.settings,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onPauseRequested: () => {
          engine.setPaused(true);
          setScreen('paused');
        },
        onLevelComplete: (stats) => {
          setLastRunStats(stats);
          commitSave((prev) => {
            const completed = prev.completedLevels.includes(stats.levelId)
              ? prev.completedLevels
              : [...prev.completedLevels, stats.levelId];
            return {
              ...prev,
              coins: prev.coins + stats.coinsEarned,
              totalKills: prev.totalKills + stats.kills,
              highScore: Math.max(prev.highScore, stats.score),
              unlockedLevel: Math.min(
                LEVELS.length,
                Math.max(prev.unlockedLevel, stats.levelId + 1),
              ),
              completedLevels: completed,
              bestScores: {
                ...prev.bestScores,
                [stats.levelId]: Math.max(
                  prev.bestScores[stats.levelId] ?? 0,
                  stats.score,
                ),
              },
            };
          });
          setScreen('level_complete');
        },
        onGameOver: (stats) => {
          setLastRunStats({ levelId: activeLevelIdRef.current, ...stats });
          commitSave((prev) => ({
            ...prev,
            coins: prev.coins + stats.coinsEarned,
            totalKills: prev.totalKills + stats.kills,
            highScore: Math.max(prev.highScore, stats.score),
          }));
          setScreen('gameover');
        },
        onVictory: (stats) => {
          setLastRunStats({ levelId: 10, ...stats });
          commitSave((prev) => {
            const completed = prev.completedLevels.includes(10)
              ? prev.completedLevels
              : [...prev.completedLevels, 10];
            return {
              ...prev,
              coins: prev.coins + stats.coinsEarned,
              totalKills: prev.totalKills + stats.kills,
              highScore: Math.max(prev.highScore, stats.score),
              completedLevels: completed,
              bestScores: {
                ...prev.bestScores,
                10: Math.max(prev.bestScores[10] ?? 0, stats.score),
              },
            };
          });
          setScreen('victory');
        },
      },
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartLevel = (levelId: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    soundEngine.unlock();
    soundEngine.startMusic();
    activeLevelIdRef.current = levelId;
    setActiveLevelId(levelId);
    setInGameSession(true);
    setScreen('playing');
    engine.startLevel(
      levelId,
      saveData.unlockedWeapons,
      saveData.weaponUpgrades,
      saveData.equippedWeapon,
    );
  };

  const handleResume = () => {
    engineRef.current?.setPaused(false);
    setScreen('playing');
  };

  const handleRestartLevel = () => {
    handleStartLevel(activeLevelId);
  };

  const handleQuitToMenu = () => {
    setInGameSession(false);
    engineRef.current?.setModeMenu();
    setScreen('menu');
  };

  const handleBuyOrEquipWeapon = (id: WeaponId) => {
    const def = WEAPONS[id];
    const unlocked = saveData.unlockedWeapons.includes(id);
    if (!unlocked) {
      if (saveData.coins < def.unlockCost) return;
      soundEngine.playPickup('coin');
      commitSave((prev) => ({
        ...prev,
        coins: prev.coins - def.unlockCost,
        unlockedWeapons: [...prev.unlockedWeapons, id],
        equippedWeapon: id,
      }));
    } else {
      commitSave((prev) => ({
        ...prev,
        equippedWeapon: id,
      }));
    }
  };

  const handleUpgradeWeapon = (id: WeaponId) => {
    const def = WEAPONS[id];
    const curLvl = saveData.weaponUpgrades[id] || 1;
    if (curLvl >= def.maxUpgradeLevel) return;
    const stats = getWeaponStats(id, curLvl);
    if (saveData.coins < stats.upgradeCost) return;
    soundEngine.playPickup('coin');
    commitSave((prev) => ({
      ...prev,
      coins: prev.coins - stats.upgradeCost,
      weaponUpgrades: {
        ...prev.weaponUpgrades,
        [id]: curLvl + 1,
      },
    }));
  };

  const handleUpdateSettings = (next: GameSettings) => {
    commitSave((prev) => ({ ...prev, settings: next }));
    engineRef.current?.updateSettings(next);
  };

  const handleResetProgress = () => {
    const fresh = resetSaveData();
    setSaveData(fresh);
    engineRef.current?.updateSettings(fresh.settings);
  };

  const showTouchControls =
    screen === 'playing' &&
    (saveData.settings.touchControls === 'on' ||
      (saveData.settings.touchControls === 'auto' && isTouchDevice));

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {screen === 'playing' && (
        <GameHud
          hud={hud}
          unlockedWeapons={saveData.unlockedWeapons}
          touchActive={showTouchControls}
          onPause={() => {
            engineRef.current?.setPaused(true);
            setScreen('paused');
          }}
          onSettings={() => {
            engineRef.current?.setPaused(true);
            setScreen('settings');
          }}
          onSelectWeapon={(w) => engineRef.current?.selectWeapon(w)}
          onZoomIn={() => engineRef.current?.zoomIn()}
          onZoomOut={() => engineRef.current?.zoomOut()}
        />
      )}

      {showTouchControls && (
        <TouchControls
          onMove={(x, y) => engineRef.current?.setVirtualMove(x, y)}
          onFireChange={(firing) => engineRef.current?.setTouchFire(firing)}
          onAimToggle={() => engineRef.current?.toggleAim()}
          onJump={() => engineRef.current?.triggerJump()}
          onReload={() => engineRef.current?.triggerReload()}
          onDodge={() => engineRef.current?.triggerDodge()}
          onCycleWeapon={() => engineRef.current?.cycleWeapon(1)}
          isAiming={hud.isAiming}
        />
      )}

      {screen !== 'playing' && (
        <MenuScreens
          screen={screen}
          saveData={saveData}
          lastRunStats={lastRunStats}
          isInGameOverlay={inGameSession}
          onNavigate={(s) => {
            soundEngine.unlock();
            soundEngine.startMusic();
            setScreen(s);
          }}
          onStartLevel={handleStartLevel}
          onResume={handleResume}
          onRestartLevel={handleRestartLevel}
          onQuitToMenu={handleQuitToMenu}
          onBuyOrEquipWeapon={handleBuyOrEquipWeapon}
          onUpgradeWeapon={handleUpgradeWeapon}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
