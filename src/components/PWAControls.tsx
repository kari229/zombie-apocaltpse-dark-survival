import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'menu' | 'compact' }> = ({
  variant = 'menu',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'menu'
            ? 'flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-emerald-900/50 hover:text-white whitespace-nowrap shrink-0'
            : 'flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:text-white whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-4 w-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'menu'
              ? 'flex items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition-colors hover:border-emerald-400 hover:text-white whitespace-nowrap shrink-0'
              : 'flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:text-white whitespace-nowrap shrink-0'
          }
        >
          <Smartphone className="h-4 w-4" />
          Install on iOS
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#11151f] p-6 shadow-2xl">
              <h3 className="font-display text-xl font-bold text-white">
                Install on iPhone / iPad
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-300">
                1. Tap the <strong>Share</strong> button in your Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-2 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-500/40 bg-[#14110b]/95 px-3 py-1 text-xs font-medium text-amber-300 shadow-lg">
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline Mode · Playing locally</span>
    </div>
  );
};
