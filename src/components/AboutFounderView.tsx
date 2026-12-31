import React, { useState, useRef } from 'react';
import {
  Mail,
  MapPin,
  Globe2,
  Copy,
  Check,
  Send,
  ArrowUpRight,
  Languages,
  Wifi,
  ShieldCheck,
  Mic,
  Video,
  MessageSquare,
  Radio,
  Users2,
  Smartphone,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { INITIAL_LANGUAGES, User } from '../types';
import { TabType } from './Navigation';

const FOUNDER_NAME = 'Mr. Girma Haile Bunaro';
const FOUNDER_ROLE = 'Founder & Designer';
const FOUNDER_EMAIL = 'girmaiclogic2018@gmail.com';
const FOUNDER_LOCATION = 'Dire Dawa, Ethiopia · Global Operations';

interface AboutFounderViewProps {
  currentUser: User | null;
  selectedLanguage: string;
  onNavigateTab: (tab: TabType) => void;
  onOpenAssistant: () => void;
  onOpenTranslateModal: () => void;
  onOpenAuthModal: (tab?: 'login' | 'register' | 'founder') => void;
}

const CAPABILITY_MATRIX: Array<{
  capability: string;
  description: string;
  worldlink: string;
  fragmentedApps: string;
}> = [
  {
    capability: 'Native-Language Feed & Chat',
    description: 'Read, write, and reply in your own script without switching apps.',
    worldlink: 'Built-in AI translation across 15+ languages',
    fragmentedApps: 'Manual copy-paste into external translators',
  },
  {
    capability: 'Unified Social, Reels, Calls & Live',
    description: 'One home replacing scattered messaging, social, video, and meeting tools.',
    worldlink: 'Feed, Reels, Calls, Live, Communities in one suite',
    fragmentedApps: 'Requires 6–8 separate apps (Facebook, Messenger, TikTok, WhatsApp, Telegram, imo, Zoom, phone)',
  },
  {
    capability: 'Voice & Text AI Companion',
    description: 'Instant guidance spoken aloud and written in national & international languages.',
    worldlink: 'Always-available multilingual voice & text assistant',
    fragmentedApps: 'Not integrated or limited to major languages only',
  },
  {
    capability: 'Low-Bandwidth & Offline Sync',
    description: 'Designed for reliable reach in rural, mobile, and high-cost data regions.',
    worldlink: 'Adaptive <20 kbps mode & queued offline drafts',
    fragmentedApps: 'Heavy media loads fail on weak connections',
  },
  {
    capability: 'Creator Ownership & Governance',
    description: 'Fair transparent creator economy and open community voting.',
    worldlink: 'Direct tips, transparent ledger & proposal voting',
    fragmentedApps: 'Opaque algorithms and restricted payouts',
  },
  {
    capability: 'Universal Accessibility',
    description: 'High-contrast themes, larger type, and screen-reader media descriptions.',
    worldlink: 'Built directly into every screen and post',
    fragmentedApps: 'Inconsistent across devices and regions',
  },
];

const ROADMAP_STEPS: Array<{
  index: string;
  period: string;
  title: string;
  summary: string;
  ctaLabel: string;
  target: TabType | 'assistant' | 'translate';
  icon: React.FC<{ className?: string }>;
}> = [
  {
    index: '01',
    period: 'Foundation · Live Now',
    title: 'Multilingual Core & Global Feed',
    summary:
      'Instant post and comment translation connecting Amharic, Afaan Oromo, Tigrinya, Swahili, Arabic, French, Spanish, Hindi, Chinese, and more inside one clean stream.',
    ctaLabel: 'Explore Feed',
    target: 'feed',
    icon: Languages,
  },
  {
    index: '02',
    period: 'Communication · Live Now',
    title: 'HD Calls, Voice Notes & Instant Chat',
    summary:
      'Private multilingual messaging with real-time audio and video calling built to bridge families, diasporas, businesses, and educators across continents.',
    ctaLabel: 'Open Messages & Calls',
    target: 'messages',
    icon: MessageSquare,
  },
  {
    index: '03',
    period: 'Voice Intelligence · Live Now',
    title: 'Speaking AI Assistant in Every Language',
    summary:
      'Ask questions by voice or text and receive accurate spoken and written guidance that respects national and international rules and dignity.',
    ctaLabel: 'Open AI Assistant',
    target: 'assistant',
    icon: Mic,
  },
  {
    index: '04',
    period: '2027 Horizon · Global Scale',
    title: 'One Installable App for 8 Billion People',
    summary:
      'Progressive Web App and Android-ready offline architecture bringing crystal-clear HD media, live broadcasts, creator monetization, and community governance to every device.',
    ctaLabel: 'Join Live & Reels',
    target: 'live',
    icon: Smartphone,
  },
];

export const AboutFounderView: React.FC<AboutFounderViewProps> = ({
  currentUser,
  selectedLanguage,
  onNavigateTab,
  onOpenAssistant,
  onOpenTranslateModal,
  onOpenAuthModal,
}) => {
  const contactRef = useRef<HTMLElement>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'url' | null>(null);

  // Direct Contact Founder Form State
  const [name, setName] = useState(currentUser?.displayName || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [organization, setOrganization] = useState('');
  const [category, setCategory] = useState<'partnership' | 'press' | 'investor' | 'support' | 'community'>('partnership');
  const [language, setLanguage] = useState(selectedLanguage || 'en');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ id: string; createdAt: string } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const platformUrl = typeof window !== 'undefined' ? window.location.origin : 'https://girmaic-worldlink.global';

  const handleCopy = async (value: string, field: 'email' | 'url') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2200);
    } catch {
      // Clipboard API unavailable
    }
  };

  const scrollToContact = () => {
    contactRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRoadmapAction = (target: TabType | 'assistant' | 'translate') => {
    if (target === 'assistant') {
      onOpenAssistant();
    } else if (target === 'translate') {
      onOpenTranslateModal();
    } else {
      onNavigateTab(target);
    }
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitResult(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/contact/founder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          organization: organization.trim() || undefined,
          category,
          language,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Could not send your message. Please check the fields and try again.');
        return;
      }
      setSubmitResult({ id: data.inquiryId, createdAt: data.createdAt });
      setSubject('');
      setMessage('');
    } catch {
      setSubmitError('Network error. You can also email directly at ' + FOUNDER_EMAIL);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-16 sm:space-y-24">
      {/* 1. HD Cinematic Vision Hero */}
      <section className="relative rounded-2xl overflow-hidden border border-amber-500/30 bg-[#06090f] min-h-[420px] sm:min-h-[500px] flex items-end">
        <div className="habesha-tibeb-bar absolute top-0 left-0 right-0 h-[3px] z-20" aria-hidden="true" />
        <img
          src="/worldlink-2027-hero.jpg"
          alt="Earth viewed from orbit at night with luminous golden and sapphire arcs uniting continents from East Africa to the rest of the world"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070b13] via-[#070b13]/70 to-[#070b13]/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070b13]/90 via-[#070b13]/40 to-transparent" />

        <div className="relative z-10 max-w-3xl p-6 sm:p-10 lg:p-14 space-y-5">
          <div className="text-xs sm:text-sm text-amber-300 font-medium tracking-wide">
            <span>GIRMAIC WORLDLINK</span>
            <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
            <span className="text-slate-300">Vision 2027</span>
          </div>

          <h1
            className="text-3xl sm:text-5xl lg:text-[3.5rem] font-bold text-white leading-[1.08] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Connecting 8 billion people in every native language
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Designed by {FOUNDER_NAME} to replace fragmented social, messaging, video, and calling tools with one dignified, high-definition, offline-ready platform where every human voice is understood immediately.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigateTab('feed')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <span>Enter Global Feed</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={scrollToContact}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-white font-semibold text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <Mail className="w-4 h-4 text-amber-300" />
              <span>Contact Founder</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Founder & Designer Executive Showcase + Verified Contact Address */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="aspect-square max-w-xs sm:max-w-sm w-full rounded-2xl overflow-hidden border border-amber-500/35 bg-[#06090f] shadow-2xl shadow-amber-500/10">
            <img
              src="/girmaic-logo.jpg"
              alt="Official GIRMAIC WORLDLINK G-W golden globe logo mark"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="space-y-1">
            <div className="text-xs text-amber-300 font-medium">
              <span>{FOUNDER_ROLE}</span>
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-400">GIRMAIC WORLDLINK</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">{FOUNDER_NAME}</h2>
            <p className="text-sm text-slate-400">Creator &amp; Principal Architect · Dire Dawa, Ethiopia &amp; Worldwide</p>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-semibold text-white">
              One platform built for human dignity, not noise
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Today, families, students, creators, and global businesses are forced to split their lives across half a dozen disconnected apps—none of which natively respect African and world languages together. GIRMAIC WORLDLINK unites communication, short-form discovery, live broadcasting, HD calling, multilingual AI voice support, and transparent creator rewards inside one fast, installable system built for everyone on Earth.
            </p>
          </div>

          {/* Official Contact Address Directory */}
          <div className="pt-6 border-t border-slate-800/80 space-y-5">
            <h3 className="text-base font-semibold text-white">Official Contact Address</h3>

            <dl className="divide-y divide-slate-800/70">
              <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <dt className="flex items-center gap-2.5 text-sm text-slate-400">
                  <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Direct Email</span>
                </dt>
                <dd className="flex items-center gap-3 flex-wrap">
                  <a
                    href={`mailto:${FOUNDER_EMAIL}`}
                    className="text-sm font-medium text-white hover:text-amber-300 transition break-all"
                  >
                    {FOUNDER_EMAIL}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(FOUNDER_EMAIL, 'email')}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2.5 py-1 rounded-lg border border-slate-800 hover:border-slate-600 transition"
                    aria-label="Copy founder email address"
                  >
                    {copiedField === 'email' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </dd>
              </div>

              <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <dt className="flex items-center gap-2.5 text-sm text-slate-400">
                  <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>Headquarters</span>
                </dt>
                <dd className="text-sm font-medium text-white">{FOUNDER_LOCATION}</dd>
              </div>

              <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <dt className="flex items-center gap-2.5 text-sm text-slate-400">
                  <Globe2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Official Platform</span>
                </dt>
                <dd className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-medium text-slate-200 break-all">{platformUrl}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(platformUrl, 'url')}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2.5 py-1 rounded-lg border border-slate-800 hover:border-slate-600 transition"
                    aria-label="Copy platform web address"
                  >
                    {copiedField === 'url' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </dd>
              </div>

              <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <dt className="flex items-center gap-2.5 text-sm text-slate-400">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Executive Portal</span>
                </dt>
                <dd>
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal('founder')}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-300 hover:text-amber-200 transition"
                  >
                    <span>Admin & Founder Sign-In</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 3. One Unified Global Ecosystem — Why Switch */}
      <section className="space-y-8 pt-10 border-t border-slate-800/80">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs text-sky-300 font-medium">Platform Architecture</div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
            Everything fragmented apps scatter, unified in one system
          </h2>
          <p className="text-sm sm:text-base text-slate-400">
            Rather than asking billions of people to juggle separate apps for social feeds, messaging, short videos, voice/video calls, live broadcasts, and translation, GIRMAIC WORLDLINK brings every essential tool together cleanly.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-800/90 bg-[#0b101c]/70">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400">
                <th className="py-4 px-5 w-1/3">Capability</th>
                <th className="py-4 px-5 text-amber-300 w-1/3">GIRMAIC WORLDLINK</th>
                <th className="py-4 px-5 text-slate-400 w-1/3">Typical Fragmented Stack</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {CAPABILITY_MATRIX.map((row) => (
                <tr key={row.capability} className="hover:bg-slate-900/50 transition">
                  <td className="py-4 px-5 align-top">
                    <div className="font-semibold text-white">{row.capability}</div>
                    <div className="text-xs text-slate-400 mt-1 leading-relaxed">{row.description}</div>
                  </td>
                  <td className="py-4 px-5 align-top text-slate-100">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{row.worldlink}</span>
                    </div>
                  </td>
                  <td className="py-4 px-5 align-top text-slate-400">{row.fragmentedApps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Quick Launch Row to Live Working Modules */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Global Feed', icon: Globe2, action: () => onNavigateTab('feed') },
            { label: 'Watch & Reels', icon: Video, action: () => onNavigateTab('reels') },
            { label: 'Messages & Calls', icon: MessageSquare, action: () => onNavigateTab('messages') },
            { label: 'Live Stream', icon: Radio, action: () => onNavigateTab('live') },
            { label: 'Communities', icon: Users2, action: () => onNavigateTab('communities') },
            { label: 'AI Voice Guide', icon: Sparkles, action: onOpenAssistant },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="flex flex-col items-start gap-2.5 p-4 rounded-xl border border-slate-800 bg-slate-900/40 hover:bg-slate-900 hover:border-amber-500/40 text-left transition"
              >
                <Icon className="w-4 h-4 text-amber-400" />
                <span className="text-xs sm:text-sm font-medium text-white">{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Roadmap to 8 Billion Connected in 2027 */}
      <section className="space-y-8 pt-10 border-t border-slate-800/80">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs text-amber-300 font-medium">2025 – 2027 Mission</div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
            Roadmap to connect humanity without language barriers
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {ROADMAP_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.index}
                className="p-6 rounded-2xl border border-slate-800/80 bg-[#0b101c]/60 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono tabular-nums text-amber-300 font-semibold">{step.index}.</span>
                    <span>{step.period}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-5 h-5 text-sky-400 shrink-0" />
                    <h3 className="text-lg font-semibold text-white">{step.title}</h3>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">{step.summary}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleRoadmapAction(step.target)}
                  className="self-start inline-flex items-center gap-1.5 text-sm font-medium text-amber-300 hover:text-amber-200 transition"
                >
                  <span>{step.ctaLabel}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Direct Message & Partnership Contact Form */}
      <section ref={contactRef} id="contact-founder" className="pt-10 border-t border-slate-800/80 scroll-mt-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-xs text-amber-300 font-medium">Direct Executive Office</div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white" style={{ textWrap: 'balance' }}>
              Write directly to {FOUNDER_NAME}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Reach out for global partnerships, community chapters, press coverage, investment inquiries, or platform feedback in your preferred language. Messages go straight to the Founder Dashboard inbox.
            </p>
            <div className="pt-3 space-y-2 text-sm text-slate-400">
              <div className="flex items-center gap-2">
                <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Accessible worldwide on phones, tablets, and desktops</span>
              </div>
              <div className="flex items-center gap-2">
                <Languages className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Submit in English, Amharic, Afaan Oromo, Swahili, Arabic, French, or any language</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmitInquiry}
              className="p-6 sm:p-8 rounded-2xl border border-slate-800 bg-[#0b101c]/80 space-y-5"
            >
              {submitResult && (
                <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-700/50 text-emerald-200 text-sm flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold text-white">Message delivered to {FOUNDER_NAME}</div>
                    <p className="text-xs text-emerald-200/90">
                      Reference ID: <span className="font-mono">{submitResult.id}</span>. For urgent correspondence you may also email {FOUNDER_EMAIL}.
                    </p>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-700/50 text-rose-200 text-sm flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Full Name *</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400/70 text-sm text-white placeholder-slate-500 focus:outline-none transition"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Reply Email *</span>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400/70 text-sm text-white placeholder-slate-500 focus:outline-none transition"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Organization</span>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400/70 text-sm text-white placeholder-slate-500 focus:outline-none transition"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Inquiry Topic</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400/70 text-sm text-white focus:outline-none transition"
                  >
                    <option value="partnership">Global Partnership</option>
                    <option value="investor">Investment & Grants</option>
                    <option value="community">Community Chapter</option>
                    <option value="press">Press & Media</option>
                    <option value="support">Platform Support</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Language</span>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400/70 text-sm text-white focus:outline-none transition"
                  >
                    {INITIAL_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nativeName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Subject *</span>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="How can we collaborate?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400/70 text-sm text-white placeholder-slate-500 focus:outline-none transition"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Message *</span>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your message in any language..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400/70 text-sm text-white placeholder-slate-500 focus:outline-none transition resize-y"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-400">
                  Direct email: <a href={`mailto:${FOUNDER_EMAIL}`} className="text-amber-300 hover:underline">{FOUNDER_EMAIL}</a>
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Send Message</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
