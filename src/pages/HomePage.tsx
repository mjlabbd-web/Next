import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Check,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Gift,
  Globe,
  Headset,
  PackageCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AppPage,
  AppSettings,
  InvestmentPlan,
  Language,
  LiveActivityEntry,
  NoticeItem,
  TransactionRecord,
  UserAccount,
} from '../types';
import { getCopy } from '../i18n';
import { NexasLogo } from '../components/BrandLogo';

const LIVE_FEED_POOL: Omit<LiveActivityEntry, 'id'>[] = [
  {
    userLabel: '017****842',
    category: 'Deposit',
    detail: 'bKash Recharge',
    amount: 1950,
    timeAgo: 'Just now',
  },
  {
    userLabel: '018****319',
    category: 'Withdraw',
    detail: 'Nagad Payout',
    amount: 1200,
    timeAgo: '14s ago',
  },
  {
    userLabel: '019****504',
    category: 'Team Commission',
    detail: 'Level 1 (21%)',
    amount: 409.5,
    timeAgo: '32s ago',
  },
  {
    userLabel: '016****771',
    category: 'Deposit',
    detail: 'Nagad Recharge',
    amount: 5000,
    timeAgo: '1m ago',
  },
  {
    userLabel: '017****109',
    category: 'Withdraw',
    detail: 'bKash Payout',
    amount: 850,
    timeAgo: '2m ago',
  },
  {
    userLabel: '013****628',
    category: 'Team Commission',
    detail: 'Level 2 (3%)',
    amount: 156,
    timeAgo: '3m ago',
  },
  {
    userLabel: '015****934',
    category: 'Deposit',
    detail: 'bKash Recharge',
    amount: 600,
    timeAgo: '4m ago',
  },
  {
    userLabel: '014****218',
    category: 'Withdraw',
    detail: 'Nagad Payout',
    amount: 1650,
    timeAgo: '5m ago',
  },
  {
    userLabel: '018****945',
    category: 'Team Commission',
    detail: 'Level 1 (21%)',
    amount: 734.79,
    timeAgo: '6m ago',
  },
  {
    userLabel: '019****412',
    category: 'Deposit',
    detail: 'Nagad Recharge',
    amount: 3499,
    timeAgo: '7m ago',
  },
  {
    userLabel: '017****663',
    category: 'Withdraw',
    detail: 'bKash Payout',
    amount: 2400,
    timeAgo: '8m ago',
  },
  {
    userLabel: '016****802',
    category: 'Team Commission',
    detail: 'Level 3 (1%)',
    amount: 86.99,
    timeAgo: '9m ago',
  },
];

const CARTOON_AVATAR = '/src/assets/images/cartoon_member_avatar_1796918562954.jpg';
const HERO_BANNER = '/src/assets/images/nextearn_hero_banner_1796930979656.jpg';

function toSafeExternalUrl(rawValue: string | undefined, fallback: string): string {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return fallback;
  const normalized = trimmed.startsWith('@')
    ? `https://t.me/${trimmed.slice(1)}`
    : /^t\.me\//i.test(trimmed)
    ? `https://${trimmed}`
    : trimmed;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // fallback if invalid URL
  }
  return fallback;
}

interface HomePageProps {
  user: UserAccount;
  plans?: InvestmentPlan[];
  notices: NoticeItem[];
  records?: TransactionRecord[];
  liveActivity?: LiveActivityEntry[];
  settings?: AppSettings;
  lang: Language;
  onChangeLanguage: (lang: Language) => void;
  onNavigate: (page: AppPage) => void;
  onOpenNotices: () => void;
  onAppDownload?: () => void;
  onShowToast?: (msg: string) => void;
}

export function HomePage({
  user,
  plans = [],
  notices,
  records = [],
  liveActivity = [],
  settings,
  lang,
  onChangeLanguage,
  onNavigate,
  onOpenNotices,
  onAppDownload,
  onShowToast,
}: HomePageProps) {
  const t = getCopy(lang);
  const [hideBalance, setHideBalance] = useState(false);
  const [uidCopied, setUidCopied] = useState(false);
  const [feedItems, setFeedItems] = useState<LiveActivityEntry[]>(() =>
    LIVE_FEED_POOL.slice(0, 4).map((item, idx) => ({
      ...item,
      id: `live-init-${idx}`,
    }))
  );
  const [liveFilter, setLiveFilter] = useState<
    'All' | 'Deposit' | 'Withdraw' | 'Team Commission'
  >('All');

  useEffect(() => {
    let cursor = 4;
    const interval = setInterval(() => {
      const nextTemplate = LIVE_FEED_POOL[cursor % LIVE_FEED_POOL.length];
      cursor += 1;
      const newEntry: LiveActivityEntry = {
        ...nextTemplate,
        id: `live-${Date.now()}-${cursor}`,
        timeAgo: 'Just now',
      };
      setFeedItems((prev) => [newEntry, ...prev].slice(0, 12));
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  const userLiveRecords: LiveActivityEntry[] = records
    .filter((r) => r.type === 'deposit' || r.type === 'withdraw' || r.type === 'bonus')
    .slice(0, 3)
    .map((r) => ({
      id: `usr-${r.id}`,
      userLabel: user.maskedPhone,
      category:
        r.type === 'deposit'
          ? 'Deposit'
          : r.type === 'withdraw'
          ? 'Withdraw'
          : 'Team Commission',
      detail: r.method || r.title,
      amount: r.amount,
      timeAgo: r.timestamp,
    }));

  const combinedMap = new Map<string, LiveActivityEntry>();
  for (const entry of [...liveActivity, ...userLiveRecords, ...feedItems]) {
    if (!combinedMap.has(entry.id)) {
      combinedMap.set(entry.id, entry);
    }
  }
  const combinedFeed = Array.from(combinedMap.values()).filter((item) =>
    liveFilter === 'All' ? true : item.category === liveFilter
  );

  const totalBalance =
    user.mainBalance + user.profitBalance + user.bonusBalance;
  const unreadCount = notices.filter((n) => n.unread).length;
  const featuredPlans = plans.slice(0, 4);

  const formatMoney = (val: number) =>
    hideBalance ? '••••••' : val.toFixed(2);

  const categoryLabel = (cat: LiveActivityEntry['category']) => {
    if (lang === 'en') return cat;
    if (cat === 'Deposit') return t.deposit;
    if (cat === 'Withdraw') return t.withdraw;
    return t.teamCommission;
  };

  const telegramHref = toSafeExternalUrl(
    settings?.telegramUrl,
    'https://t.me/NextearnOfficial'
  );
  const supportHref = toSafeExternalUrl(
    settings?.supportUrl || settings?.supportHandle,
    'https://t.me/NextearnSupport'
  );

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
    } catch {
      // ignore clipboard errors
    }
    setUidCopied(true);
    onShowToast?.(
      lang === 'bn' ? `UID কপি হয়েছে: ${user.id}` : `UID copied: ${user.id}`
    );
    setTimeout(() => setUidCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f1f5f9] via-[#f1f5f9] to-[#e4f9f1] pb-24 lg:pb-10">
      {/* Dark Emerald-Obsidian Hero Section with Nextearn Branding Banner */}
      <section className="relative bg-[#041013] text-white px-4 sm:px-6 pt-5 pb-14 lg:rounded-b-3xl overflow-hidden">
        <img
          src={HERO_BANNER}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-right opacity-85"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#041013]/85 via-[#041013]/55 to-[#041013]/30"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 top-10 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-10 -bottom-16 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl"
        />

        <div className="max-w-5xl mx-auto relative z-10">
          {/* Top Brand + Language Selector + Bell Header */}
          <header className="flex items-center justify-between gap-2 mb-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <NexasLogo className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <h1 className="text-[19px] font-bold tracking-tight text-white leading-none truncate">
                  {t.brandName}
                </h1>
                <p className="text-[11px] text-slate-300/80 mt-0.5 leading-none truncate">
                  {t.tagline}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div
                role="group"
                aria-label="Select Language"
                className="inline-flex items-center bg-white/10 border border-white/15 rounded-full p-0.5"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-300 ml-1.5 mr-1 hidden sm:block" />
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`px-2 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                    lang === 'en'
                      ? 'bg-[#15df82] text-[#04140d]'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('bn')}
                  className={`px-2 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                    lang === 'bn'
                      ? 'bg-[#15df82] text-[#04140d]'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  বাংলা
                </button>
              </div>

              <button
                onClick={onOpenNotices}
                aria-label="Notifications"
                className="relative w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5 text-white" strokeWidth={2} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center shadow">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* User Animated 3D Cartoon Avatar, UID Copy & Active Badge Row */}
          <div className="flex items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                onClick={() => onNavigate('profile')}
                className="w-[60px] h-[60px] rounded-full border-2 border-[#15df82]/80 overflow-hidden shrink-0 cursor-pointer bg-[#061c20] animate-avatar-3d"
              >
                <img
                  src={CARTOON_AVATAR}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
              <div className="min-w-0">
                <p className="text-[12px] text-slate-400 leading-tight">
                  {t.welcomeBack}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[17px] font-bold text-white truncate">
                    {user.name}
                  </span>
                  {user.verified && (
                    <BadgeCheck className="w-[18px] h-[18px] text-[#38bdf8] fill-[#0284c7] shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-[12px] text-slate-200 font-semibold tabular-nums font-mono-code">
                    ID: {user.id}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    aria-label="Copy UID"
                    title="Copy UID"
                    className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-emerald-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    {uidCopied ? (
                      <Check className="w-3.5 h-3.5 text-[#15df82]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#16c465] text-white text-[12px] font-semibold shadow-sm shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#a7f3d0]" />
              {t.active}
            </span>
          </div>

          {/* Total Balance */}
          <div className="mb-5">
            <div className="flex items-center gap-2 text-slate-300 text-[13px] font-medium">
              <span>{t.totalBalance}</span>
              <button
                onClick={() => setHideBalance((prev) => !prev)}
                aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                className="p-1 rounded-full hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
              >
                {hideBalance ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            <div className="text-[32px] sm:text-[36px] font-extrabold text-white tracking-tight tabular-nums mt-0.5 leading-tight">
              ৳ {formatMoney(totalBalance)}
            </div>
          </div>

          {/* 4-Column Glass Stats Strip */}
          <div className="bg-white/[0.06] backdrop-blur-md border border-white/10 rounded-2xl py-3 px-2 grid grid-cols-4 divide-x divide-white/10">
            <div className="text-center px-1">
              <div className="text-[11px] text-slate-400">{t.main}</div>
              <div className="text-[13px] sm:text-[14px] font-bold text-white mt-0.5 tabular-nums truncate">
                ৳{formatMoney(user.mainBalance)}
              </div>
            </div>
            <div className="text-center px-1">
              <div className="text-[11px] text-slate-400">{t.profit}</div>
              <div className="text-[13px] sm:text-[14px] font-bold text-white mt-0.5 tabular-nums truncate">
                ৳{formatMoney(user.profitBalance)}
              </div>
            </div>
            <div className="text-center px-1">
              <div className="text-[11px] text-slate-400">{t.bonus}</div>
              <div className="text-[13px] sm:text-[14px] font-bold text-white mt-0.5 tabular-nums truncate">
                ৳{formatMoney(user.bonusBalance)}
              </div>
            </div>
            <div className="text-center px-1">
              <div className="text-[11px] text-slate-400">{t.invested}</div>
              <div className="text-[13px] sm:text-[14px] font-bold text-white mt-0.5 tabular-nums truncate">
                ৳{formatMoney(user.investedBalance)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 -mt-8 relative z-20 space-y-4">
        {/* White Floating Quick Actions Card: Deposit, Withdraw, Gift Code, App Download */}
        <div className="bg-white rounded-[20px] shadow-[0_8px_28px_rgba(15,23,42,0.08)] py-4 px-1.5 grid grid-cols-4 divide-x divide-slate-200/80 border border-slate-100">
          <button
            onClick={() => onNavigate('deposit')}
            className="flex flex-col items-center justify-center gap-2 py-1 px-1 group cursor-pointer"
          >
            <div className="w-[44px] h-[44px] rounded-[14px] bg-[#1668ff] text-white flex items-center justify-center shadow-sm shadow-blue-500/25 group-active:scale-95 transition-transform">
              <Wallet className="w-[20px] h-[20px]" strokeWidth={2} />
            </div>
            <span className="text-[11px] sm:text-[12px] font-bold text-[#0f172a] text-center leading-tight">
              {t.deposit}
            </span>
          </button>

          <button
            onClick={() => onNavigate('withdraw')}
            className="flex flex-col items-center justify-center gap-2 py-1 px-1 group cursor-pointer"
          >
            <div className="w-[44px] h-[44px] rounded-[14px] bg-[#f42b4c] text-white flex items-center justify-center shadow-sm shadow-rose-500/25 group-active:scale-95 transition-transform">
              <CreditCard className="w-[20px] h-[20px]" strokeWidth={2} />
            </div>
            <span className="text-[11px] sm:text-[12px] font-bold text-[#0f172a] text-center leading-tight">
              {t.withdraw}
            </span>
          </button>

          <button
            onClick={() => onNavigate('gift-code')}
            className="flex flex-col items-center justify-center gap-2 py-1 px-1 group cursor-pointer"
          >
            <div className="w-[44px] h-[44px] rounded-[14px] bg-[#067b48] text-white flex items-center justify-center shadow-sm shadow-emerald-600/25 group-active:scale-95 transition-transform">
              <Gift className="w-[20px] h-[20px]" strokeWidth={2} />
            </div>
            <span className="text-[11px] sm:text-[12px] font-bold text-[#0f172a] text-center leading-tight">
              {t.giftCode}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onAppDownload?.()}
            className="flex flex-col items-center justify-center gap-2 py-1 px-1 group cursor-pointer"
          >
            <div className="relative w-[44px] h-[44px] rounded-[14px] bg-gradient-to-br from-[#041013] via-[#067b48] to-[#15df82] text-white flex items-center justify-center shadow-md shadow-emerald-500/35 ring-2 ring-[#15df82]/50 group-active:scale-95 transition-transform">
              <Download className="w-[20px] h-[20px]" strokeWidth={2.3} />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#15df82] border-2 border-white animate-pulse" />
            </div>
            <span className="text-[11px] sm:text-[12px] font-extrabold text-[#067b48] text-center leading-tight">
              {t.appDownload}
            </span>
          </button>
        </div>

        {/* Two Large Gradient Feature Cards Side-by-Side: Direct Telegram Group & Telegram Customer Service */}
        <div className="grid grid-cols-2 gap-3.5">
          {/* Join Official Group (Direct Telegram Group Link) */}
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-left rounded-[20px] p-4 sm:p-5 bg-gradient-to-br from-[#067b48] to-[#023820] text-white shadow-md relative overflow-hidden min-h-[154px] flex flex-col justify-between group cursor-pointer active:scale-[0.98] transition-transform"
          >
            <div
              aria-hidden="true"
              className="absolute -bottom-8 -right-8 w-28 h-28 rounded-full bg-white/5"
            />
            <div className="w-11 h-11 rounded-full bg-[#229ED9]/25 border border-[#38bdf8]/30 flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 text-[#6ee7b7] fill-current -ml-0.5"
                aria-hidden="true"
              >
                <path d="M21.9 3.6a1.4 1.4 0 0 0-1.5-.2L2.8 10.6a1.3 1.3 0 0 0 .1 2.4l4.5 1.5 1.7 5.2a1 1 0 0 0 1.7.4l2.7-2.6 4.4 3.3a1.3 1.3 0 0 0 2-.8l2.5-15a1.4 1.4 0 0 0-.5-1.4ZM9.7 14.3l7.7-6.8-6.2 7.9-.4 2.7-1.1-3.8Z" />
              </svg>
            </div>

            <div className="mt-3 pr-7">
              <h2 className="text-[15.5px] sm:text-[17px] font-bold text-white leading-tight">
                {t.joinOfficialGroup}
              </h2>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#16a34a]/40 border border-[#4ade80]/30 text-[10px] font-bold text-[#86efac] mt-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ade80]" />
                {t.telegramBadge}
              </div>
              <p className="text-[12px] text-emerald-100/80 mt-1.5">
                {t.officialChannel}
              </p>
            </div>

            <span className="absolute bottom-3.5 right-3.5 w-9 h-9 rounded-full bg-white/15 group-hover:bg-white/25 flex items-center justify-center transition-colors">
              <ArrowRight className="w-4 h-4 text-white/90" />
            </span>
          </a>

          {/* Customer Service (Direct Telegram Support ID Link) */}
          <a
            href={supportHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-left rounded-[20px] p-4 sm:p-5 bg-gradient-to-br from-[#4d1e9a] to-[#23094a] text-white shadow-md relative overflow-hidden min-h-[154px] flex flex-col justify-between group cursor-pointer active:scale-[0.98] transition-transform"
          >
            <div
              aria-hidden="true"
              className="absolute -bottom-8 -right-8 w-28 h-28 rounded-full bg-white/5"
            />
            <div className="w-11 h-11 rounded-full bg-white/10 border border-purple-300/20 flex items-center justify-center">
              <Headset className="w-5 h-5 text-[#d8b4fe]" strokeWidth={2.1} />
            </div>

            <div className="mt-3 pr-7">
              <h2 className="text-[15.5px] sm:text-[17px] font-bold text-white leading-tight">
                {t.customerService}
              </h2>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-400/20 border border-purple-300/30 text-[10px] font-bold text-purple-200 mt-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {t.online247}
              </div>
              <p className="text-[12px] text-purple-200/80 mt-1.5">
                {t.supportHelp}
              </p>
            </div>

            <span className="absolute bottom-3.5 right-3.5 w-9 h-9 rounded-full bg-white/15 group-hover:bg-white/25 flex items-center justify-center transition-colors">
              <ArrowRight className="w-4 h-4 text-white/90" />
            </span>
          </a>
        </div>

        {/* 4 Compact Investment Plan Packages (2x2 Grid) above Live Activity */}
        {featuredPlans.length > 0 && (
          <section className="bg-white rounded-[20px] p-3.5 sm:p-4 shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-emerald-50 text-[#067b48] flex items-center justify-center">
                  <PackageCheck className="w-4 h-4" />
                </span>
                <h3 className="text-[15px] font-bold text-[#0f172a]">
                  {t.investmentPlans}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('plan')}
                className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#067b48] hover:underline cursor-pointer"
              >
                <span>{t.more}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {featuredPlans.map((plan) => (
                <div
                  key={plan.id}
                  onClick={() => onNavigate('plan')}
                  className="rounded-[15px] border border-[#067b48]/35 bg-gradient-to-b from-white to-[#f6fef9] p-2.5 shadow-xs hover:border-[#067b48] transition-all flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="w-full h-[88px] rounded-xl bg-white border border-slate-100 overflow-hidden mb-2 flex items-center justify-center">
                      <img
                        src={plan.image}
                        alt={plan.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <h4 className="text-[13px] font-extrabold text-[#0f172a] truncate text-center">
                      {plan.title}
                    </h4>
                  </div>

                  <div className="mt-2 space-y-1 text-[11.5px] border-t border-dashed border-slate-200 pt-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-500">{t.priceLabel}</span>
                      <span className="font-extrabold text-[#0f172a] tabular-nums">
                        ৳{plan.price}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-500">{t.dailyLabel}</span>
                      <span className="font-extrabold text-[#067b48] tabular-nums">
                        ৳{plan.dailyIncome}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate('plan');
                    }}
                    className="w-full mt-2.5 h-[32px] rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[11.5px] tracking-wide shadow-xs hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    {t.buyNow}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Live Deposit, Withdraw & Team Commission Movement */}
        <section className="bg-white rounded-[20px] p-4 shadow-sm border border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[15px] font-bold text-[#0f172a] leading-tight">
                  {t.liveActivity}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {t.liveSub}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {t.live}
            </span>
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2">
            {([
              { id: 'All', label: t.all },
              { id: 'Deposit', label: t.deposit },
              { id: 'Withdraw', label: t.withdraw },
              { id: 'Team Commission', label: t.teamCommission },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLiveFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  liveFilter === tab.id
                    ? 'bg-[#041013] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Live Upward Scrolling Movement List with Anime Profile Avatars */}
          <div className="relative h-[264px] overflow-hidden pr-0.5">
            {(() => {
              const displayFeed = combinedFeed.slice(0, 8);
              const scrollingItems =
                displayFeed.length > 0 ? [...displayFeed, ...displayFeed] : [];
              return (
                <div className="animate-live-up divide-y divide-slate-100">
                  {scrollingItems.map((entry, idx) => {
                    const isDeposit = entry.category === 'Deposit';
                    const isWithdraw = entry.category === 'Withdraw';
                    return (
                      <div
                        key={`${entry.id}-${idx}`}
                        className="py-2.5 flex items-center justify-between gap-3 transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-10 h-10 shrink-0">
                            <img
                              src={CARTOON_AVATAR}
                              alt={entry.userLabel}
                              referrerPolicy="no-referrer"
                              className={`w-10 h-10 rounded-full object-cover border-2 bg-[#061c20] ${
                                isDeposit
                                  ? 'border-emerald-400'
                                  : isWithdraw
                                  ? 'border-rose-400'
                                  : 'border-purple-400'
                              }`}
                            />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border border-white flex items-center justify-center shadow-xs ${
                                isDeposit
                                  ? 'bg-emerald-500 text-white'
                                  : isWithdraw
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-purple-600 text-white'
                              }`}
                            >
                              {isDeposit ? (
                                <ArrowDownLeft className="w-2.5 h-2.5" strokeWidth={2.8} />
                              ) : isWithdraw ? (
                                <ArrowUpRight className="w-2.5 h-2.5" strokeWidth={2.8} />
                              ) : (
                                <Users className="w-2.5 h-2.5" strokeWidth={2.6} />
                              )}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-slate-900 truncate tabular-nums">
                              {entry.userLabel} · {categoryLabel(entry.category)}
                            </div>
                            <div className="text-[11.5px] text-slate-500 truncate">
                              {entry.detail} · {entry.timeAgo}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`text-[13.5px] font-extrabold tabular-nums ${
                              isWithdraw ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            {isWithdraw ? '-' : '+'}৳{entry.amount.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-2.5 bg-gradient-to-b from-white to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-white to-transparent"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
