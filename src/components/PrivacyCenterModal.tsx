import React, { useState } from 'react';
import {
  Shield,
  Download,
  Lock,
  Eye,
  CheckCircle2,
  X,
  FileText,
  Loader2,
  UserCheck,
} from 'lucide-react';
import { User } from '../types';

interface PrivacyCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
}

export const PrivacyCenterModal: React.FC<PrivacyCenterModalProps> = ({
  isOpen,
  onClose,
  currentUser,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportComplete, setExportComplete] = useState(false);

  if (!isOpen) return null;

  const handleDownloadMyData = async () => {
    setIsExporting(true);
    try {
      const res = await fetch('/api/privacy/export');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `worldlink-export-${currentUser?.username || 'user'}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportComplete(true);
    } catch (e) {
      console.error(e);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-sky-500/20 text-sky-400">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Privacy & Governance Trust Center</h2>
              <p className="text-[11px] text-slate-400">GDPR Compliant • Data Minimization • Zero Hidden Tracking</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs text-slate-300">
          {/* Commitment Card */}
          <div className="p-4 rounded-2xl bg-sky-950/20 border border-sky-500/30 space-y-2">
            <span className="font-bold text-sky-300 flex items-center gap-1.5">
              <Lock className="w-4 h-4" /> Founder's Privacy Covenant
            </span>
            <p className="text-slate-300 leading-relaxed">
              At GIRMAIC WORLDLINK, your voice is sacred. We never sell your personal data to ad brokers. Your
              translations are processed through bounded AI gateways without biometric harvesting, and all financial
              flows are auditable via cryptographic hashes.
            </p>
          </div>

          {/* Download My Data Section */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white">Full Data Portability Package</h3>
                <p className="text-[11px] text-slate-400">Download your profile, posts, messages, and ledger history.</p>
              </div>
              <button
                onClick={handleDownloadMyData}
                disabled={isExporting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow transition"
              >
                {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>Download JSON</span>
              </button>
            </div>

            {exportComplete && (
              <div className="text-[11px] text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Archive downloaded securely to your local device.
              </div>
            )}
          </div>

          {/* Privacy Controls Checklist */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
            <h3 className="font-bold text-white">Active Privacy Controls</h3>

            <div className="flex items-center justify-between py-1 border-b border-slate-800">
              <span>Direct Messaging Permission</span>
              <span className="text-amber-400 font-semibold uppercase text-[10px]">Verified Contacts & Everyone</span>
            </div>

            <div className="flex items-center justify-between py-1 border-b border-slate-800">
              <span>Geographic Precision Minimization</span>
              <span className="text-emerald-400 font-semibold uppercase text-[10px]">City Level Only (No GPS Tracing)</span>
            </div>

            <div className="flex items-center justify-between py-1">
              <span>Third-Party Pixel Tracking</span>
              <span className="text-emerald-400 font-semibold uppercase text-[10px]">Strictly Blocked</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
