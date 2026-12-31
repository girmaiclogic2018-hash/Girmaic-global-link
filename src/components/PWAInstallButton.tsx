import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, Laptop, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false, className = '' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install GIRMAIC WORLDLINK app"
        title="Install on Android, iOS, Laptop or Desktop"
        className={`inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-semibold text-xs transition ${
          compact ? 'p-2 sm:px-2.5 sm:py-1.5' : 'px-3 py-2 w-full justify-center'
        } ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden xl:inline' : ''}>
          {isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Install App'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
            <div className="p-4 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/pwa-192x192.png" alt="WORLDLINK icon" className="w-8 h-8 rounded-lg object-cover" />
                <div>
                  <h3 id="pwa-guide-title" className="text-sm font-bold text-white">
                    Install GIRMAIC WORLDLINK
                  </h3>
                  <p className="text-[11px] text-slate-400">Works online & offline on every device</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-full text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-300">
              {isIOS ? (
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="font-bold text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-amber-400" /> iPhone & iPad (Safari)
                  </div>
                  <p className="flex items-center gap-2">
                    <Share className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>1. Tap the <strong>Share</strong> button in Safari toolbar.</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <PlusSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>2. Scroll down and tap <strong>Add to Home Screen</strong>.</span>
                  </p>
                </div>
              ) : isAndroid ? (
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="font-bold text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-400" /> Android Smartphone (Chrome / Edge)
                  </div>
                  <p>1. Tap the browser menu (<strong>⋮</strong>) in the top-right corner.</p>
                  <p>2. Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <div className="font-bold text-white flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-emerald-400" /> Android & iPhone
                    </div>
                    <p className="text-slate-400">
                      On Android Chrome/Edge, open menu (<strong>⋮</strong>) → <strong>Install app</strong>.
                      On iPhone Safari, tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <div className="font-bold text-white flex items-center gap-2">
                      <Laptop className="w-4 h-4 text-sky-400" /> Laptop & Desktop (Chrome / Edge)
                    </div>
                    <p className="text-slate-400">
                      Click the install icon in the browser address bar to launch GIRMAIC WORLDLINK as a standalone app window.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Offline caching, background draft sync, and voice assistant guidance remain ready once installed.</span>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
