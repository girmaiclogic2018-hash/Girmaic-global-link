import React, { useState } from 'react';
import {
  Sparkles,
  Volume2,
  Copy,
  Check,
  Languages,
  X,
  ArrowRightLeft,
  Loader2,
} from 'lucide-react';
import { INITIAL_LANGUAGES } from '../types';

interface WorldTranslateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPerformTranslate: (text: string, targetLang: string, sourceLang?: string) => Promise<string>;
}

export const WorldTranslateModal: React.FC<WorldTranslateModalProps> = ({
  isOpen,
  onClose,
  onPerformTranslate,
}) => {
  const [sourceText, setSourceText] = useState('');
  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('am');
  const [translatedText, setTranslatedText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  if (!isOpen) return null;

  const handleTranslate = async () => {
    if (!sourceText.trim()) return;
    setIsLoading(true);
    try {
      const res = await onPerformTranslate(sourceText, targetLang, sourceLang === 'auto' ? undefined : sourceLang);
      setTranslatedText(res);
    } catch (err) {
      console.error('Translation error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!translatedText) return;
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSpeak = () => {
    if (!translatedText || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(translatedText);
    utterance.lang = targetLang;
    setIsPlayingAudio(true);
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);
    window.speechSynthesis.speak(utterance);
  };

  const swapLanguages = () => {
    if (sourceLang !== 'auto') {
      const temp = sourceLang;
      setSourceLang(targetLang);
      setTargetLang(temp);
      setSourceText(translatedText);
      setTranslatedText(sourceText);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300">
              <Languages className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <span>World Translate Studio</span>
                <span className="text-[10px] px-2 py-0.2 rounded-full bg-sky-500/20 text-sky-300 font-semibold">
                  TRANSLATE AI
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">15 Global Languages • Cultural Cadence Preservation</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language Selectors Bar */}
        <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 text-xs">
          {/* Source Lang */}
          <select
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="auto">Detect Source Language</option>
            {INITIAL_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.flag} {l.name} ({l.nativeName})
              </option>
            ))}
          </select>

          <button
            onClick={swapLanguages}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Swap Languages"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>

          {/* Target Lang */}
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-amber-300 font-semibold focus:outline-none focus:border-amber-400"
          >
            {INITIAL_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.flag} {l.name} ({l.nativeName})
              </option>
            ))}
          </select>
        </div>

        {/* Translation Work Area */}
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Source Input */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold text-slate-400 uppercase">Source Text</label>
            <textarea
              rows={6}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Enter text in any language..."
              className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 leading-relaxed resize-none"
            />
          </div>

          {/* Target Output */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-amber-400 uppercase">Translated Output</label>
              {translatedText && (
                <div className="flex items-center gap-1 text-slate-400">
                  <button
                    onClick={handleSpeak}
                    className={`p-1 hover:text-white transition ${isPlayingAudio ? 'text-amber-400' : ''}`}
                    title="Audio Speech Playback"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={handleCopy} className="p-1 hover:text-white transition" title="Copy Translation">
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}
            </div>
            <div className="w-full h-[150px] bg-slate-950/80 border border-slate-800 rounded-2xl p-3 text-xs text-slate-200 overflow-y-auto leading-relaxed">
              {isLoading ? (
                <div className="h-full flex items-center justify-center text-sky-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>TRANSLATE AI is reasoning...</span>
                </div>
              ) : translatedText ? (
                <p>{translatedText}</p>
              ) : (
                <span className="text-slate-600 italic">Neural translation will appear here.</span>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between">
          <div className="text-[11px] text-slate-400">
            Powered by <strong>GIRMAIC TRANSLATE AI</strong> with culture-preserving semantics.
          </div>
          <button
            onClick={handleTranslate}
            disabled={isLoading || !sourceText.trim()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs shadow-lg transition"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>Translate Now</span>
          </button>
        </div>
      </div>
    </div>
  );
};
