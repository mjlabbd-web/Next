import React, { useState } from 'react';
import { Calendar, CheckCircle2, ChevronLeft, AlertCircle } from 'lucide-react';
import { Language, TransactionRecord } from '../types';
import { getCopy } from '../i18n';

interface GiftCodePageProps {
  records: TransactionRecord[];
  lang: Language;
  onBack: () => void;
  onRedeem: (code: string) => Promise<{ ok: boolean; amount?: number; message: string }>;
}

export function GiftCodePage({
  records,
  lang,
  onBack,
  onRedeem,
}: GiftCodePageProps) {
  const t = getCopy(lang);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const giftHistory = records.filter(
    (r) =>
      r.type === 'bonus' &&
      (r.method === 'Gift Code' || r.title.startsWith('Gift Code'))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setFeedback({
        type: 'error',
        text:
          lang === 'bn'
            ? 'অনুগ্রহ করে একটি গিফট কোড লিখুন।'
            : 'Please enter a valid gift code.',
      });
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await onRedeem(trimmed);
      if (res.ok) {
        setFeedback({ type: 'success', text: res.message });
        setCode('');
      } else {
        setFeedback({ type: 'error', text: res.message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] pb-12">
      {/* Full-Screen Hero Header Matching Home Page Theme */}
      <header className="relative bg-gradient-to-br from-[#041013] via-[#067b48] to-[#16c465] text-white px-5 pt-5 pb-16 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 bottom-0 w-44 h-44 rounded-full bg-[#15df82]/15 blur-2xl"
        />

        <div className="max-w-xl mx-auto relative z-10">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-11 h-11 -ml-2.5 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" strokeWidth={2.3} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1 pb-2">
            <div className="min-w-0">
              <h1 className="text-[28px] font-extrabold tracking-tight leading-tight text-white">
                {t.giftHi}
              </h1>
              <p className="text-[14.5px] font-medium text-emerald-50/95 mt-1 leading-snug">
                {t.giftHeroSub}
              </p>
            </div>

            {/* Stylized Crown / Gift Emblem matching Reference Layout */}
            <div className="shrink-0 w-[124px] h-[108px] flex items-center justify-center">
              <svg
                viewBox="0 0 140 120"
                className="w-full h-full drop-shadow-md"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="giftCrownGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="100%" stopColor="#f59e0b" />
                  </linearGradient>
                  <linearGradient id="giftCrownBody" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                </defs>
                {/* Side & Center Crown Peaks */}
                <path
                  d="M22 44 L44 26 L56 46 Z"
                  fill="url(#giftCrownGrad)"
                />
                <path
                  d="M118 44 L96 26 L84 46 Z"
                  fill="url(#giftCrownGrad)"
                />
                <path
                  d="M42 40 L70 10 L98 40 Z"
                  fill="url(#giftCrownGrad)"
                />
                {/* Main Shield Body */}
                <path
                  d="M18 44 Q70 30 122 44 L112 114 Q70 120 28 114 Z"
                  fill="url(#giftCrownBody)"
                />
                {/* Crisp White Downward Chevron */}
                <path
                  d="M48 64 L70 86 L92 64"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Cards */}
      <main className="max-w-xl mx-auto px-4 -mt-9 relative z-20 space-y-4">
        {/* Enter Gift Code Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-[20px] p-5 shadow-[0_10px_28px_rgba(15,23,42,0.08)] border border-slate-100 space-y-4"
        >
          <h2 className="text-[16.5px] font-extrabold text-[#0f172a] leading-snug">
            {t.giftEnterPrompt}
          </h2>

          <div>
            <input
              type="text"
              value={code}
              data-allow-copy="true"
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (feedback) setFeedback(null);
              }}
              placeholder={t.giftPlaceholder}
              autoCapitalize="characters"
              spellCheck={false}
              className="w-full h-12 px-4 rounded-xl bg-[#f1f5f9] border border-slate-200/80 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:border-[#067b48] focus:bg-white transition-colors tracking-wide"
            />
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-[13px] font-semibold flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-[#067b48] border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[15px] shadow-md hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? lang === 'bn'
                ? 'যাচাই করা হচ্ছে...'
                : 'Receiving...'
              : t.giftReceiveBtn}
          </button>
        </form>

        {/* Gift Code History Card */}
        <section className="bg-white rounded-[20px] p-5 shadow-sm border border-slate-100 min-h-[270px] flex flex-col">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="w-7 h-7 rounded-lg bg-[#067b48] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Calendar className="w-4 h-4" strokeWidth={2.2} />
            </span>
            <h3 className="text-[16.5px] font-extrabold text-[#0f172a]">
              {t.giftHistory}
            </h3>
          </div>

          {giftHistory.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
              {/* Clean Scroll & Envelope Empty Illustration matching Reference */}
              <svg
                viewBox="0 0 180 120"
                className="w-44 h-28 mb-2"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="emptyCloudGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e2e8f0" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#f8fafc" stopOpacity="0.1" />
                  </linearGradient>
                  <linearGradient id="emptyScrollGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#cbd5e1" />
                    <stop offset="100%" stopColor="#e2e8f0" />
                  </linearGradient>
                </defs>
                {/* Clouds */}
                <path
                  d="M22 60 Q32 45 48 52 Q62 34 82 48 L82 70 L20 70 Z"
                  fill="url(#emptyCloudGrad)"
                />
                <path
                  d="M110 56 Q124 40 140 50 Q154 44 164 60 L164 76 L108 76 Z"
                  fill="url(#emptyCloudGrad)"
                />
                {/* Trees */}
                <path d="M36 96 L42 74 L48 96 Z" fill="#cbd5e1" />
                <rect x="41" y="96" width="2" height="5" fill="#94a3b8" />
                <path d="M142 96 L147 78 L152 96 Z" fill="#cbd5e1" />
                <rect x="146" y="96" width="2" height="5" fill="#94a3b8" />
                {/* Scroll Document */}
                <rect
                  x="62"
                  y="24"
                  width="54"
                  height="74"
                  rx="6"
                  fill="url(#emptyScrollGrad)"
                />
                <rect
                  x="56"
                  y="22"
                  width="64"
                  height="10"
                  rx="5"
                  fill="#cbd5e1"
                />
                <rect
                  x="52"
                  y="88"
                  width="64"
                  height="12"
                  rx="6"
                  fill="#94a3b8"
                  opacity="0.45"
                />
                {/* Small Ticket / Card */}
                <rect
                  x="110"
                  y="78"
                  width="26"
                  height="22"
                  rx="3"
                  fill="#cbd5e1"
                />
                <rect
                  x="110"
                  y="78"
                  width="26"
                  height="5"
                  rx="1"
                  fill="#94a3b8"
                  opacity="0.55"
                />
                {/* Subtle Paper Plane */}
                <path
                  d="M46 42 L58 38 L52 47 Z"
                  fill="#cbd5e1"
                />
              </svg>
              <p className="text-[13.5px] font-medium text-slate-400">
                {t.giftNoData}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {giftHistory.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-slate-900 truncate">
                      {item.trxId || item.title}
                    </div>
                    <div className="text-[11.5px] text-slate-500 mt-0.5">
                      {item.timestamp}
                    </div>
                  </div>
                  <span className="text-[14.5px] font-extrabold text-[#067b48] tabular-nums shrink-0">
                    +৳{item.amount.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
