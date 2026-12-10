import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  Clock,
  CreditCard,
  Database,
  ExternalLink,
  Headset,
  Lock,
  MessagesSquare,
  Plus,
  Send,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  ActivePlan,
  AppPage,
  AppSettings,
  BankWallet,
  CommunityMessage,
  Language,
  TransactionRecord,
  UserAccount,
} from '../types';
import { MIN_DEPOSIT, MIN_WITHDRAW } from '../data/mockData';
import { getCopy } from '../i18n';

const BKASH_LOGO = '/assets/aistudio/images__1___3__e2d7830b.jpeg';
const NAGAD_LOGO =
  '/assets/aistudio/nagan-logo-mobile-banking-app-icon-transparent-background-free-png_b09158e0.png';

const DAY_MS = 24 * 60 * 60 * 1000;

function formatWatchCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getActivePlanStartMs(item: ActivePlan): number {
  const parsedCreated = item.createdAt ? Date.parse(item.createdAt) : NaN;
  if (Number.isFinite(parsedCreated)) return parsedCreated;
  const match = /^AP-(\d{10,})$/.exec(item.id);
  if (match) {
    const idMs = Number(match[1]);
    if (Number.isFinite(idMs)) return idMs;
  }
  return Date.now();
}

/* ─── My Plan View ────────────────────────────────────────── */
export function MyPlanView({
  activePlans,
  lang,
  onClaimDaily,
  onNavigate,
}: {
  activePlans: ActivePlan[];
  lang: Language;
  onClaimDaily: (planInstanceId: string, silent?: boolean) => void;
  onNavigate: (page: AppPage) => void;
}) {
  const t = getCopy(lang);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const autoClaimedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    for (const item of activePlans) {
      if (item.daysCompleted >= item.cycleDays) continue;
      const startMs = getActivePlanStartMs(item);
      const parsedNext = item.nextClaimAt ? Date.parse(item.nextClaimAt) : NaN;
      const nextClaimMs = Number.isFinite(parsedNext)
        ? parsedNext
        : startMs + (item.daysCompleted + 1) * DAY_MS;

      if (nowMs >= nextClaimMs + 1500) {
        const key = `${item.id}:${item.daysCompleted}`;
        if (!autoClaimedKeysRef.current.has(key)) {
          autoClaimedKeysRef.current.add(key);
          onClaimDaily(item.id, true);
        }
      }
    }
  }, [activePlans, nowMs, onClaimDaily]);

  return (
    <div className="min-h-screen bg-[#f2f6fb] pb-24 lg:pb-12">
      <header className="sticky top-0 z-30 bg-[#041013] text-white px-4 sm:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#15df82]" />
          <h1 className="text-[17px] font-bold">{t.myActivePlans}</h1>
        </div>
        <span className="text-[12.5px] text-emerald-300 font-semibold tabular-nums">
          {activePlans.length} {t.active}
        </span>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 space-y-4">
        {activePlans.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center border border-slate-100 shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-[#ecfdf5] text-[#067b48] flex items-center justify-center mx-auto mb-4">
              <CalendarCheck2 className="w-8 h-8" />
            </div>
            <h2 className="text-[18px] font-bold text-slate-900">
              {t.noActivePlans}
            </h2>
            <p className="text-[13.5px] text-slate-500 mt-1.5 max-w-sm mx-auto">
              {t.noActivePlansDesc}
            </p>
            <button
              onClick={() => onNavigate('plan')}
              className="mt-5 px-7 h-[44px] rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[14px] shadow-md cursor-pointer"
            >
              {t.browsePlans}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activePlans.map((item) => {
              const progress = Math.min(
                100,
                Math.round((item.daysCompleted / item.cycleDays) * 100)
              );
              const isCompleted = item.daysCompleted >= item.cycleDays;
              const startMs = getActivePlanStartMs(item);
              const parsedNext = item.nextClaimAt ? Date.parse(item.nextClaimAt) : NaN;
              const nextClaimMs = Number.isFinite(parsedNext)
                ? parsedNext
                : startMs + (item.daysCompleted + 1) * DAY_MS;
              const remainingMs = isCompleted ? 0 : Math.max(0, nextClaimMs - nowMs);
              const cycleElapsedMs = isCompleted
                ? DAY_MS
                : Math.min(DAY_MS, Math.max(0, DAY_MS - remainingMs));
              const watchPct = isCompleted
                ? 100
                : Math.min(100, Math.max(2, Math.round((cycleElapsedMs / DAY_MS) * 100)));
              const ringRadius = 24;
              const ringCircumference = Number((2 * Math.PI * ringRadius).toFixed(2));
              const ringOffset = Number(
                (ringCircumference * (1 - watchPct / 100)).toFixed(2)
              );
              const countdownText = formatWatchCountdown(remainingMs);
              const isReadyToSettle = !isCompleted && remainingMs === 0;

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-[#067b48]/40 p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={item.image}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 rounded-xl object-cover shrink-0 border border-slate-100"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[15.5px] font-bold text-slate-900 truncate">
                        {item.title}
                      </h3>
                      <p className="text-[12px] text-slate-500 tabular-nums">
                        {item.purchasedAt}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        isCompleted
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {isCompleted
                        ? lang === 'bn'
                          ? 'সম্পন্ন'
                          : 'Completed'
                        : t.running}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-2.5 text-center text-[12px]">
                    <div>
                      <div className="text-slate-500">{t.invested}</div>
                      <div className="font-bold text-slate-900 tabular-nums">
                        ৳{item.price}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">
                        {lang === 'bn' ? 'দৈনিক' : 'Daily'}
                      </div>
                      <div className="font-bold text-emerald-600 tabular-nums">
                        +৳{item.dailyIncome}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">{t.earned}</div>
                      <div className="font-bold text-[#067b48] tabular-nums">
                        ৳{item.totalEarned}
                      </div>
                    </div>
                  </div>

                  {/* Watch-style 24h Remind Timer & Watch Progress Bar */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#041013] via-[#06221c] to-[#063827] text-white p-3.5 border border-[#067b48]/50 shadow-inner">
                    <div className="flex items-center gap-3.5">
                      <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                        <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90">
                          <circle
                            cx="32"
                            cy="32"
                            r={ringRadius}
                            fill="rgba(4, 16, 19, 0.75)"
                            stroke="rgba(255, 255, 255, 0.12)"
                            strokeWidth="5"
                          />
                          <circle
                            cx="32"
                            cy="32"
                            r={ringRadius}
                            fill="none"
                            stroke="#15df82"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <Clock className="w-4 h-4 text-[#15df82]" />
                          <span className="text-[9px] font-bold text-emerald-200 tabular-nums mt-0.5">
                            {watchPct}%
                          </span>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                            {lang === 'bn'
                              ? '২৪ ঘণ্টা ওয়াচ রিমাইন্ডার'
                              : '24H Watch Reminder'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#15df82]/15 text-[#15df82] border border-[#15df82]/30 text-[10px] font-bold">
                            +৳{item.dailyIncome}
                          </span>
                        </div>

                        <div className="text-[20px] font-extrabold tracking-widest text-white tabular-nums leading-none">
                          {isCompleted
                            ? '00:00:00'
                            : isReadyToSettle
                              ? lang === 'bn'
                                ? 'যুক্ত হচ্ছে...'
                                : 'Crediting...'
                              : countdownText}
                        </div>

                        <div className="space-y-1">
                          <svg
                            viewBox="0 0 100 6"
                            preserveAspectRatio="none"
                            className="w-full h-2 rounded-full overflow-hidden block bg-white/10"
                          >
                            <defs>
                              <linearGradient
                                id={`watch-bar-${item.id}`}
                                x1="0%"
                                y1="0%"
                                x2="100%"
                                y2="0%"
                              >
                                <stop offset="0%" stopColor="#067b48" />
                                <stop offset="100%" stopColor="#15df82" />
                              </linearGradient>
                            </defs>
                            <rect
                              x="0"
                              y="0"
                              width={watchPct}
                              height="6"
                              rx="3"
                              fill={`url(#watch-bar-${item.id})`}
                            />
                          </svg>
                          <div className="flex justify-between text-[9.5px] text-emerald-200/70 tabular-nums">
                            <span>0h</span>
                            <span>12h</span>
                            <span>24h</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11.5px] text-slate-500 mb-1 tabular-nums">
                      <span>{t.cycleProgress}</span>
                      <span>
                        {item.daysCompleted} / {item.cycleDays} {t.daysUnit}
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 100 6"
                      preserveAspectRatio="none"
                      className="w-full h-2 rounded-full bg-slate-100 overflow-hidden block"
                    >
                      <rect
                        x="0"
                        y="0"
                        width={Math.max(4, progress)}
                        height="6"
                        rx="3"
                        fill="#15df82"
                      />
                    </svg>
                  </div>

                  {isCompleted ? (
                    <div className="w-full h-[42px] rounded-full bg-slate-100 text-slate-700 font-bold text-[13px] flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#067b48]" />
                      <span>
                        {lang === 'bn'
                          ? 'প্যাকেজ মেয়াদ সম্পন্ন হয়েছে'
                          : 'Plan Cycle Completed'}
                      </span>
                    </div>
                  ) : isReadyToSettle ? (
                    <button
                      onClick={() => onClaimDaily(item.id)}
                      className="w-full h-[42px] rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#15df82]" />
                      <span>
                        {t.claimDaily} (+৳{item.dailyIncome})
                      </span>
                    </button>
                  ) : (
                    <div className="w-full h-[42px] rounded-full bg-[#041013] text-emerald-100 font-semibold text-[12.5px] flex items-center justify-center gap-2 border border-[#067b48]/40 tabular-nums">
                      <Clock className="w-4 h-4 text-[#15df82]" />
                      <span>
                        {lang === 'bn'
                          ? `২৪ ঘণ্টা পর অটো আয় যোগ হবে (${countdownText})`
                          : `Auto income unlocks in ${countdownText}`}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Withdraw View ───────────────────────────────────────── */
export function WithdrawView({
  user,
  wallets,
  settings,
  lang,
  onNavigate,
  onWithdraw,
}: {
  user: UserAccount;
  wallets: BankWallet[];
  settings?: AppSettings;
  lang: Language;
  onNavigate: (page: AppPage) => void;
  onWithdraw: (
    amount: number,
    method: string,
    accountNumber: string
  ) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
}) {
  const t = getCopy(lang);
  const minWithdraw = settings?.minWithdraw || MIN_WITHDRAW;
  const minDeposit = settings?.minDeposit || MIN_DEPOSIT;

  const [amount, setAmount] = useState(String(minWithdraw));
  const [method, setMethod] = useState<'bKash' | 'Nagad'>('bKash');
  const [accountNumber, setAccountNumber] = useState(
    wallets[0]?.accountNumber || user.phone || '01784521144'
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasDepositedAndBoughtPlan =
    user.rechargeBalance >= minDeposit && user.investedBalance > 0;
  const withdrawable = hasDepositedAndBoughtPlan
    ? user.mainBalance + user.profitBalance + user.bonusBalance
    : user.profitBalance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const val = Number(amount);
      const res = await onWithdraw(val, method, accountNumber.trim());
      setFeedback(res);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] pb-24 lg:pb-12">
      <header className="bg-gradient-to-r from-[#e11d48] to-[#f43f5e] text-white px-4 sm:px-6 pt-4 pb-10">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <button
              onClick={() => onNavigate('home')}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-[18px] font-bold">{t.withdrawTitle}</h1>
            <span className="w-10" />
          </div>

          <div className="text-[12.5px] text-rose-100">{t.withdrawableBalance}</div>
          <div className="text-[28px] font-extrabold tabular-nums mt-0.5">
            BDT {withdrawable.toFixed(2)}
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-5">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl p-5 sm:p-6 shadow-md border border-slate-100 space-y-4"
        >
          {!hasDepositedAndBoughtPlan && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-[12.5px] text-amber-800">
              <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{t.commissionLockedNote}</span>
            </div>
          )}

          <div>
            <label className="block text-[13.5px] font-bold text-slate-700 mb-2">
              {t.withdrawAmountLabel}
            </label>
            <input
              type="number"
              min={minWithdraw}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full h-[50px] px-4 rounded-xl border border-slate-200 text-[16px] font-bold text-slate-900 focus:outline-none focus:border-rose-500 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[13.5px] font-bold text-slate-700 mb-2">
              {t.selectChannel}
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['bKash', 'Nagad'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`h-[52px] px-3 rounded-xl font-bold text-[14px] border transition-all cursor-pointer flex items-center justify-center gap-2.5 ${
                    method === m
                      ? m === 'bKash'
                        ? 'border-[#e2136e] bg-[#fdf2f7] text-[#e2136e] shadow-xs'
                        : 'border-[#e83c17] bg-[#fff5f0] text-[#e83c17] shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <img
                    src={m === 'bKash' ? BKASH_LOGO : NAGAD_LOGO}
                    alt={m}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-lg object-contain bg-white p-0.5 border border-slate-100 shrink-0"
                  />
                  <span>{m}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[13.5px] font-bold text-slate-700 mb-2">
              {t.accountNumberLabel}
            </label>
            <input
              type="tel"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full h-[50px] px-4 rounded-xl border border-slate-200 text-[15px] font-semibold text-slate-900 focus:outline-none focus:border-rose-500 tabular-nums"
            />
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-[13px] font-medium ${
                feedback.ok
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {feedback.message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-[50px] rounded-full bg-gradient-to-r from-[#e11d48] to-[#f43f5e] text-white font-bold text-[15px] shadow-md cursor-pointer disabled:opacity-60"
          >
            {t.submitWithdraw}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ─── Records View ────────────────────────────────────────── */
export function RecordsView({
  records,
  lang,
  onNavigate,
}: {
  records: TransactionRecord[];
  lang: Language;
  onNavigate: (page: AppPage) => void;
}) {
  const t = getCopy(lang);
  const [filter, setFilter] = useState<'all' | 'deposit' | 'withdraw' | 'earning'>('all');

  const filtered = records.filter((r) => {
    if (filter === 'all') return true;
    return r.type === filter;
  });

  return (
    <div className="min-h-screen bg-[#f4f7fb] pb-24 lg:pb-12">
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('home')}
            className="w-9 h-9 -ml-2 rounded-full flex items-center justify-center hover:bg-slate-100 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 text-slate-800" />
          </button>
          <h1 className="text-[17px] font-bold text-slate-900">
            {t.transactionRecords}
          </h1>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {[
            { id: 'all', label: t.all },
            { id: 'deposit', label: t.depositsTab },
            { id: 'withdraw', label: t.withdrawalsTab },
            { id: 'earning', label: t.earningsTab },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-4 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#041013] text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-[13.5px] text-slate-500">
              {t.noRecords}
            </div>
          ) : (
            filtered.map((rec) => (
              <div
                key={rec.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      rec.isCredit
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {rec.isCredit ? (
                      <ArrowDownLeft className="w-5 h-5" />
                    ) : (
                      <ArrowUpRight className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-slate-900 truncate">
                      {rec.title}
                    </div>
                    <div className="text-[12px] text-slate-500 truncate">
                      {rec.method ? `${rec.method} · ` : ''}
                      {rec.timestamp}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`text-[14.5px] font-extrabold tabular-nums ${
                      rec.isCredit ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {rec.isCredit ? '+' : '-'}৳{rec.amount.toFixed(2)}
                  </div>
                  <div
                    className={`text-[11px] font-semibold ${
                      rec.status === 'Pending'
                        ? 'text-amber-600'
                        : rec.status === 'Rejected'
                        ? 'text-rose-500'
                        : 'text-slate-400'
                    }`}
                  >
                    {rec.status}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Earnings View ───────────────────────────────────────── */
export function EarningsView({
  user,
  records,
  lang,
  onNavigate,
}: {
  user: UserAccount;
  records: TransactionRecord[];
  lang: Language;
  onNavigate: (page: AppPage) => void;
}) {
  const t = getCopy(lang);
  const earningRecords = records.filter(
    (r) => r.type === 'earning' || r.type === 'bonus'
  );

  return (
    <div className="min-h-screen bg-[#f4f7fb] pb-24 lg:pb-12">
      <header className="bg-gradient-to-r from-[#d97706] to-[#f59e0b] text-white px-4 sm:px-6 pt-4 pb-10">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <button
              onClick={() => onNavigate('home')}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-[18px] font-bold">{t.earningsOverview}</h1>
            <span className="w-10" />
          </div>

          <div className="text-[12.5px] text-amber-100">{t.totalProfitBonus}</div>
          <div className="text-[30px] font-extrabold tabular-nums mt-0.5">
            ৳ {(user.profitBalance + user.bonusBalance).toFixed(2)}
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-5 space-y-4">
        <div className="grid grid-cols-2 gap-3.5">
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-[12px] text-slate-500">{t.planProfit}</div>
            <div className="text-[20px] font-extrabold text-slate-900 tabular-nums mt-0.5">
              ৳{user.profitBalance.toFixed(2)}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="text-[12px] text-slate-500">{t.referralBonus}</div>
            <div className="text-[20px] font-extrabold text-slate-900 tabular-nums mt-0.5">
              ৳{user.bonusBalance.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 divide-y divide-slate-100">
          <h2 className="text-[14.5px] font-bold text-slate-900 pb-3">
            {t.creditHistory}
          </h2>
          {earningRecords.map((rec) => (
            <div key={rec.id} className="py-3 flex items-center justify-between">
              <div>
                <div className="text-[13.5px] font-semibold text-slate-800">
                  {rec.title}
                </div>
                <div className="text-[11.5px] text-slate-400">{rec.timestamp}</div>
              </div>
              <div className="text-[14px] font-bold text-emerald-600 tabular-nums">
                +৳{rec.amount.toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── Official Telegram Group View ────────────────────────── */
export function CommunityView({
  messages,
  settings,
  lang,
  onSendMessage,
  onNavigate,
  onShowToast,
}: {
  messages: CommunityMessage[];
  settings?: AppSettings;
  lang: Language;
  onSendMessage: (text: string) => void;
  onNavigate: (page: AppPage) => void;
  onShowToast?: (msg: string) => void;
}) {
  const t = getCopy(lang);
  const [draft, setDraft] = useState('');
  const telegramUrl = settings?.telegramUrl || 'https://t.me/NextearnOfficial';

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendMessage(draft.trim());
    setDraft('');
  };

  const handleCopyTelegram = async () => {
    try {
      await navigator.clipboard.writeText(telegramUrl);
    } catch {
      // ignore
    }
    onShowToast?.(
      lang === 'bn'
        ? `টেলিগ্রাম গ্রুপ লিংক কপি হয়েছে: ${telegramUrl}`
        : `Telegram group link copied: ${telegramUrl}`
    );
  };

  return (
    <div className="min-h-screen bg-[#f1f5f9] pb-24 lg:pb-12 flex flex-col">
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#067b48] to-[#023820] text-white px-4 sm:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('home')}
            className="w-9 h-9 -ml-2 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <MessagesSquare className="w-5 h-5 text-[#6ee7b7]" />
          <h1 className="text-[16px] font-bold">{t.officialGroupTitle}</h1>
        </div>
        <span className="text-[11.5px] font-semibold text-emerald-200">
          {t.membersCount}
        </span>
      </header>

      <div className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-4 space-y-3">
        <div className="bg-gradient-to-br from-[#067b48] to-[#023820] text-white rounded-2xl p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[12px] font-semibold text-emerald-200">
              {t.officialChannelTag}
            </div>
            <h2 className="text-[18px] font-bold mt-0.5">
              {t.officialGroupHeading}
            </h2>
            <p className="text-[12.5px] text-emerald-100/80 mt-1">
              {t.officialGroupDesc}
            </p>
            <p className="text-[11.5px] text-emerald-200/90 mt-1.5 font-mono-code break-all">
              {telegramUrl}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleCopyTelegram}
              className="px-5 h-[44px] rounded-full bg-[#15df82] hover:bg-[#19e689] text-[#04140d] font-bold text-[13.5px] inline-flex items-center gap-1.5 shadow cursor-pointer"
            >
              <span>{t.joinTelegram}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-2xl p-4 border shadow-xs ${
              msg.isOfficial
                ? 'bg-[#041013] text-white border-emerald-500/30'
                : 'bg-white text-slate-800 border-slate-100'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] font-bold">{msg.author}</span>
                {msg.badge && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      msg.isOfficial
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {msg.badge}
                  </span>
                )}
              </div>
              <span className="text-[11px] opacity-60">{msg.time}</span>
            </div>
            <p className="text-[13.5px] leading-relaxed">{msg.message}</p>
          </div>
        ))}

        <form onSubmit={handleSend} className="pt-2 flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.writeGroupPlaceholder}
            className="flex-1 h-[46px] px-4 rounded-full bg-white border border-slate-200 text-[13.5px] focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            aria-label="Send message"
            className="w-[46px] h-[46px] rounded-full bg-[#067b48] text-white flex items-center justify-center shadow cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

/* ─── Customer Service View ───────────────────────────────── */
export function CustomerServiceView({
  settings,
  lang,
  onNavigate,
  onShowToast,
}: {
  settings?: AppSettings;
  lang: Language;
  onNavigate: (page: AppPage) => void;
  onShowToast?: (msg: string) => void;
}) {
  const t = getCopy(lang);
  const supportUrl = settings?.supportUrl || 'https://t.me/NextearnSupport';
  const supportHandle = settings?.supportHandle || '@NextearnSupport';
  const [ticketMessage, setTicketMessage] = useState('');
  const [chatLog, setChatLog] = useState<
    { id: string; sender: 'agent' | 'user'; text: string; time: string }[]
  >([
    {
      id: 'cs-1',
      sender: 'agent',
      text:
        lang === 'bn'
          ? 'হ্যালো! Nextearn ২৪/৭ কাস্টমার সার্ভিসে স্বাগতম। ডিপোজিট, উত্তোলন বা প্ল্যান সম্পর্কে কোনো প্রশ্ন থাকলে এখানে লিখুন।'
          : 'Hello! Welcome to Nextearn 24/7 Customer Service. Ask any questions about deposits, withdrawals, or plans below.',
      time: 'Online now',
    },
  ]);

  const sendSupportMessage = (text: string) => {
    if (!text.trim()) return;
    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user' as const,
      text: text.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const autoReply = {
      id: `a-${Date.now() + 1}`,
      sender: 'agent' as const,
      text:
        lang === 'bn'
          ? `ধন্যবাদ! আমাদের সাপোর্ট টিম আপনার বার্তাটি পেয়েছে। সরাসরি সহায়তার জন্য ${supportHandle} লিংকে যোগাযোগ করুন।`
          : `Thank you! Our support team received your message. You can also reach us directly at ${supportHandle}.`,
      time: 'Just now',
    };
    setChatLog((prev) => [...prev, userMsg, autoReply]);
    setTicketMessage('');
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] pb-24 lg:pb-12 flex flex-col">
      <header className="bg-gradient-to-br from-[#4d1e9a] to-[#23094a] text-white px-4 sm:px-6 pt-4 pb-8">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => onNavigate('home')}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="flex items-center gap-2">
              <Headset className="w-5 h-5 text-[#d8b4fe]" />
              <h1 className="text-[18px] font-bold">{t.customerService}</h1>
            </div>
            <span className="w-10" />
          </div>
          <p className="text-[13px] text-purple-200/85 text-center">
            {t.csSubtitle}
          </p>
        </div>
      </header>

      <div className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 -mt-4 space-y-4">
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
          <div className="text-[13px] font-bold text-slate-800 mb-2.5">
            {t.quickSupportTopics}
          </div>
          <div className="flex flex-wrap gap-2">
            {(lang === 'bn'
              ? [
                  'রিচার্জ সমস্যা (Deposit Help)',
                  'উত্তোলন স্ট্যাটাস (Withdraw)',
                  'টিম কমিশন (Referral Bonus)',
                ]
              : ['Deposit Help', 'Withdraw Status', 'Team Commission']
            ).map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => sendSupportMessage(topic)}
                className="px-3.5 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#4d1e9a] text-[12px] font-semibold transition-colors cursor-pointer"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
          {chatLog.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col ${
                item.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed ${
                  item.sender === 'user'
                    ? 'bg-[#4d1e9a] text-white'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                {item.text}
              </div>
              <span className="text-[10.5px] text-slate-400 mt-1 px-1">
                {item.time}
              </span>
            </div>
          ))}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendSupportMessage(ticketMessage);
            }}
            className="pt-2 flex gap-2"
          >
            <input
              type="text"
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              placeholder={t.writeProblemPlaceholder}
              className="flex-1 h-[46px] px-4 rounded-full bg-slate-50 border border-slate-200 text-[13.5px] focus:outline-none focus:border-[#4d1e9a]"
            />
            <button
              type="submit"
              aria-label="Send support message"
              className="w-[46px] h-[46px] rounded-full bg-[#4d1e9a] text-white flex items-center justify-center shadow cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(supportUrl);
              } catch {
                // ignore
              }
              onShowToast?.(
                lang === 'bn'
                  ? `সাপোর্ট লিংক কপি হয়েছে: ${supportUrl}`
                  : `Support link copied: ${supportUrl}`
              );
            }}
            className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#4d1e9a] flex items-center justify-center shrink-0">
              <Headset className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-slate-900 truncate">
                {t.telegramSupportDesk}
              </div>
              <div className="text-[12px] text-slate-500 truncate">
                {supportHandle} · {supportUrl}
              </div>
            </div>
          </button>

          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 h-9 rounded-full bg-[#4d1e9a] text-white text-[12px] font-bold inline-flex items-center gap-1 shrink-0"
          >
            <span>Open</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

/* ─── Add Bank View ───────────────────────────────────────── */
export function AddBankView({
  wallets,
  lang,
  onAddWallet,
  onDeleteWallet,
  onNavigate,
}: {
  wallets: BankWallet[];
  lang: Language;
  onAddWallet: (wallet: Omit<BankWallet, 'id' | 'addedAt'>) => void;
  onDeleteWallet: (id: string) => void;
  onNavigate: (page: AppPage) => void;
}) {
  const t = getCopy(lang);
  const [provider, setProvider] = useState<'bKash' | 'Nagad' | 'Rocket' | 'Bank'>('bKash');
  const [accountName, setAccountName] = useState('Nayem Hasan');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankName, setBankName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim() || !accountNumber.trim()) return;
    onAddWallet({
      provider,
      accountName: accountName.trim(),
      accountNumber: accountNumber.trim(),
      bankName: provider === 'Bank' ? bankName.trim() : undefined,
    });
    setAccountNumber('');
    setBankName('');
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] pb-24 lg:pb-12">
      <header className="bg-gradient-to-br from-[#4d1e9a] to-[#23094a] text-white px-4 sm:px-6 pt-4 pb-10">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => onNavigate('home')}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-[18px] font-bold">{t.addBankTitle}</h1>
            <span className="w-10" />
          </div>
          <p className="text-[13px] text-purple-200/85">
            {t.addBankDesc}
          </p>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-5 space-y-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl p-5 sm:p-6 shadow-md border border-slate-100 space-y-4"
        >
          <div className="grid grid-cols-4 gap-2">
            {(['bKash', 'Nagad', 'Rocket', 'Bank'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setProvider(item)}
                className={`h-[42px] rounded-xl text-[13px] font-bold border transition-all cursor-pointer ${
                  provider === item
                    ? 'bg-[#4d1e9a] text-white border-[#4d1e9a]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          {provider === 'Bank' && (
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="Bank Name (e.g., Dutch-Bangla Bank)"
              className="w-full h-[48px] px-4 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-purple-600"
            />
          )}

          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder={t.fullName}
            className="w-full h-[48px] px-4 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-purple-600"
          />

          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder={provider === 'Bank' ? 'Account Number' : 'Wallet Number (01XXXXXXXXX)'}
            className="w-full h-[48px] px-4 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-purple-600 tabular-nums"
          />

          <button
            type="submit"
            className="w-full h-[48px] rounded-full bg-gradient-to-r from-[#4d1e9a] to-[#6d28d9] text-white font-bold text-[14.5px] flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {t.linkAccountBtn} ({provider})
            </span>
          </button>
        </form>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
          <h2 className="text-[14.5px] font-bold text-slate-900">
            {t.linkedWallets} ({wallets.length})
          </h2>
          {wallets.length === 0 ? (
            <p className="text-[13px] text-slate-500">{t.noLinkedWallets}</p>
          ) : (
            wallets.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-[#4d1e9a] flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-slate-900 truncate">
                      {w.provider} {w.bankName ? `· ${w.bankName}` : ''}
                    </div>
                    <div className="text-[12.5px] text-slate-600 tabular-nums truncate">
                      {w.accountNumber} · {w.accountName}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteWallet(w.id)}
                  aria-label="Remove account"
                  className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
