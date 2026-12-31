import React from 'react';
import { X, Eye, Contrast, Type, Sparkles } from 'lucide-react';
import { AccessibilitySettings } from '../types';

interface AccessibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AccessibilitySettings;
  onChange: (next: AccessibilitySettings) => void;
}

export const AccessibilityModal: React.FC<AccessibilityModalProps> = ({
  isOpen,
  onClose,
  settings,
  onChange,
}) => {
  if (!isOpen) return null;

  const toggle = (key: keyof AccessibilitySettings) => {
    onChange({ ...settings, [key]: !settings[key] });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accessibility-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
        <div className="p-4 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h2 id="accessibility-modal-title" className="text-sm font-bold text-white">
                Accessibility Settings
              </h2>
              <p className="text-[11px] text-slate-400">Inclusive viewing for every voice and ability</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close accessibility settings"
            className="p-1.5 rounded-full text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
            <div className="flex items-start gap-2.5">
              <Contrast className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">High-Contrast Theme</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Maximizes text readability and highlights borders and focus outlines.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.highContrast}
              onChange={() => toggle('highContrast')}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
            <div className="flex items-start gap-2.5">
              <Eye className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Screen-Reader Media Descriptions</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Shows descriptive alt text captions beneath all images and videos and enhances ARIA labels.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.descriptiveMediaText}
              onChange={() => toggle('descriptiveMediaText')}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
            <div className="flex items-start gap-2.5">
              <Type className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Larger Text</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Increases baseline typography size across posts, menus, and messages.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.largeText}
              onChange={() => toggle('largeText')}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700 transition">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">Reduce Motion</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Disables animations and transitions for comfortable viewing.
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={() => toggle('reducedMotion')}
              className="w-4 h-4 accent-amber-500 shrink-0"
            />
          </label>
        </div>

        <div className="p-4 bg-slate-950/90 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
