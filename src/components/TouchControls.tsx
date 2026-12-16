import React, { useRef } from 'react';
import { Crosshair, RefreshCw, Shield, Repeat } from 'lucide-react';

interface TouchControlsProps {
  onMove: (x: number, y: number) => void;
  onFireChange: (firing: boolean) => void;
  onAimToggle: () => void;
  onJump: () => void;
  onReload: () => void;
  onDodge: () => void;
  onCycleWeapon: () => void;
  isAiming: boolean;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onMove,
  onFireChange,
  onAimToggle,
  onJump,
  onReload,
  onDodge,
  onCycleWeapon,
  isAiming,
}) => {
  const heldDirs = useRef<{ up: boolean; down: boolean }>({
    up: false,
    down: false,
  });

  const syncMove = () => {
    const y = (heldDirs.current.up ? 1 : 0) - (heldDirs.current.down ? 1 : 0);
    onMove(0, y);
  };

  const setDir = (dir: 'up' | 'down', active: boolean) => {
    if (heldDirs.current[dir] === active) return;
    heldDirs.current[dir] = active;
    syncMove();
  };

  const moveButtonClass =
    'flex h-13 w-16 touch-none items-center justify-center rounded-lg border border-white/25 bg-[#0b0e14]/88 font-display text-xs font-bold tracking-wider text-stone-100 shadow-lg active:border-red-400 active:bg-red-600/85 active:text-white';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Forward / Back Movement Buttons (Bottom-Left, no left/right tabs) */}
      <div className="pointer-events-auto fixed bottom-6 left-5 flex flex-col gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setDir('up', true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setDir('up', false);
          }}
          onPointerCancel={() => setDir('up', false)}
          aria-label="Move Forward"
          className={moveButtonClass}
        >
          FWD
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            setDir('down', true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setDir('down', false);
          }}
          onPointerCancel={() => setDir('down', false)}
          aria-label="Move Back"
          className={moveButtonClass}
        >
          BACK
        </button>
      </div>

      {/* Combat & Utility Action Cluster (Bottom-Right) */}
      <div className="pointer-events-auto fixed right-5 bottom-24 flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onCycleWeapon();
            }}
            aria-label="Switch Weapon"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-neutral-900/90 text-stone-100 active:scale-95"
          >
            <Repeat className="h-5 w-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDodge();
            }}
            aria-label="Dodge"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-neutral-900/90 text-amber-300 active:scale-95"
          >
            <Shield className="h-5 w-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onReload();
            }}
            aria-label="Reload"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-neutral-900/90 text-stone-100 active:scale-95"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            aria-label="Jump"
            className="flex h-14 w-14 items-center justify-center rounded-full border border-white/20 bg-neutral-900/90 font-display text-xs font-bold tracking-wider text-stone-100 active:scale-95"
          >
            JUMP
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onAimToggle();
            }}
            aria-label="Aim"
            className={`flex h-14 w-14 items-center justify-center rounded-full border active:scale-95 ${
              isAiming
                ? 'border-amber-400 bg-amber-600/85 text-white'
                : 'border-white/20 bg-neutral-900/90 text-stone-100'
            }`}
          >
            <Crosshair className="h-6 w-6" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              onFireChange(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onFireChange(false);
            }}
            onPointerCancel={() => onFireChange(false)}
            aria-label="Shoot"
            className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-red-400 bg-red-600/90 font-display text-sm font-bold tracking-wider text-white shadow-lg active:scale-95"
          >
            SHOOT
          </button>
        </div>
      </div>
    </div>
  );
};
