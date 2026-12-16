import React from 'react';
import { RadarBlip, RadarPickup } from '../game/types';

interface RadarMapProps {
  zombies: RadarBlip[];
  pickups: RadarPickup[];
  nearestDist: number | null;
}

const RADAR_RADIUS_PX = 58;
const RADAR_WORLD_RANGE = 34; // meters

export const RadarMap: React.FC<RadarMapProps> = ({
  zombies,
  pickups,
  nearestDist,
}) => {
  const projectPoint = (right: number, forward: number) => {
    const scale = RADAR_RADIUS_PX / RADAR_WORLD_RANGE;
    let x = right * scale;
    let y = -forward * scale; // forward is up on radar
    const dist = Math.hypot(x, y);
    const maxR = RADAR_RADIUS_PX - 6;
    if (dist > maxR) {
      x = (x / dist) * maxR;
      y = (y / dist) * maxR;
    }
    return { x, y };
  };

  return (
    <div className="flex flex-col items-center rounded-xl border border-white/15 bg-[#090d14]/90 p-2.5 shadow-xl">
      <div
        className="relative overflow-hidden rounded-full border border-emerald-500/35 bg-[#050a0c]"
        style={{ width: RADAR_RADIUS_PX * 2, height: RADAR_RADIUS_PX * 2 }}
      >
        {/* Concentric range rings & crosslines */}
        <div className="absolute inset-[18%] rounded-full border border-emerald-500/20" />
        <div className="absolute inset-[36%] rounded-full border border-emerald-500/20" />
        <div className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2 bg-emerald-500/15" />
        <div className="absolute top-1/2 right-0 left-0 h-px -translate-y-1/2 bg-emerald-500/15" />

        {/* Player Forward Vision Cone */}
        <svg
          viewBox="0 0 120 120"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <polygon
            points="60,60 28,8 92,8"
            fill="rgba(16, 185, 129, 0.14)"
          />
          {/* Player center marker */}
          <polygon points="60,52 54,65 66,65" fill="#38bdf8" />
        </svg>

        {/* Supply Pickups (Health / Ammo) */}
        {pickups.map((pk, idx) => {
          const { x, y } = projectPoint(pk.right, pk.forward);
          return (
            <div
              key={`pk-${idx}`}
              className={`absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-xs ${
                pk.kind === 'health' ? 'bg-white' : 'bg-sky-300'
              }`}
              style={{
                left: RADAR_RADIUS_PX + x,
                top: RADAR_RADIUS_PX + y,
              }}
            />
          );
        })}

        {/* Zombie Blips */}
        {zombies.map((z) => {
          const { x, y } = projectPoint(z.right, z.forward);
          const color =
            z.type === 'boss'
              ? 'bg-amber-300 ring-2 ring-red-500'
              : z.type === 'giant'
                ? 'bg-amber-400'
                : z.type === 'poison'
                  ? 'bg-emerald-400'
                  : z.type === 'heavy'
                    ? 'bg-orange-500'
                    : 'bg-red-500';
          const size =
            z.type === 'boss'
              ? 'h-3.5 w-3.5'
              : z.type === 'giant' || z.type === 'heavy'
                ? 'h-2.5 w-2.5'
                : 'h-2 w-2';
          return (
            <div
              key={z.id}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${size} ${color}`}
              style={{
                left: RADAR_RADIUS_PX + x,
                top: RADAR_RADIUS_PX + y,
              }}
            />
          );
        })}
      </div>

      <div className="mt-1.5 flex w-full items-center justify-between px-1 text-[10px] font-medium text-stone-300">
        <span className="tracking-wide text-emerald-400 uppercase">Radar</span>
        <span className="font-mono-num text-stone-200">
          {nearestDist !== null ? `${nearestDist}m` : 'Clear'}
        </span>
      </div>
    </div>
  );
};
