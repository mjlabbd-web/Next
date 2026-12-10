import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  Copy,
  Gift,
  Link2,
  Share2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { AppPage, Language, UserAccount } from '../types';
import { getCopy } from '../i18n';

interface TeamPageProps {
  user: UserAccount;
  lang: Language;
  onNavigate: (page: AppPage) => void;
  onShowToast: (msg: string) => void;
}

export function TeamPage({ user, lang, onNavigate, onShowToast }: TeamPageProps) {
  const t = getCopy(lang);
  const [copied, setCopied] = useState(false);
  const inviteUrl = `https://nextearn.app/register?inviteCode=${user.inviteCode}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
    } catch {
      // ignore clipboard errors in restricted frames
    }
    setCopied(true);
    onShowToast(
      lang === 'bn'
        ? 'ইনভাইট লিংক কপি হয়েছে!'
        : 'Invite link copied to clipboard!'
    );
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${t.brandName}`,
          text: `Use my invite code ${user.inviteCode} to join ${t.brandName} and get 60 Tk registration bonus!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    handleCopy();
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] pb-24 lg:pb-12">
      {/* Dark Hero Section */}
      <section className="bg-[#070a0d] text-white pt-5 pb-16 px-4 sm:px-6 relative">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            <button
              onClick={() => onNavigate('home')}
              aria-label="Back to Home"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
          </div>

          <div className="flex flex-col items-center text-center mt-1">
            <div className="w-14 h-14 rounded-full bg-[#062e1e] border border-emerald-500/20 flex items-center justify-center mb-3.5">
              <Gift className="w-7 h-7 text-[#15df82]" strokeWidth={2} />
            </div>

            <h1 className="text-[24px] font-bold text-white tracking-tight">
              {t.inviteAndEarn}
            </h1>
            <p className="text-[13px] text-[#34d399]/85 mt-1.5 max-w-xs">
              {t.inviteSubtitle}
            </p>

            {/* 3 Colored Feature Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#06281c] border border-[#0f5132] text-[#22c55e] text-[11.5px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
                {t.upTo25}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2a1d06] border border-[#5c3d0b] text-[#f59e0b] text-[11.5px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
                {t.threeLevels}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0b1f3a] border border-[#1d4ed8]/40 text-[#60a5fa] text-[11.5px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#60a5fa]" />
                {t.instantPay}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 -mt-8 relative z-10 space-y-4">
        {/* Invite Code Card */}
        <div className="bg-white rounded-[24px] shadow-[0_10px_30px_rgba(15,23,42,0.08)] p-5 sm:p-6 border border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-slate-500">
              {t.yourInviteCode}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10.5px] font-bold tracking-wide">
              {t.activeBadge}
            </span>
          </div>

          <div className="text-[28px] font-extrabold text-[#0f172a] tracking-[0.14em] font-mono-code mt-1.5 tabular-nums">
            {user.inviteCode}
          </div>

          {/* Invite Link Pill */}
          <div className="mt-4 bg-[#f4f6f9] border border-slate-200/70 rounded-xl px-3.5 py-3 flex items-center gap-2.5">
            <Link2 className="w-4 h-4 text-[#0088cc] shrink-0" />
            <span className="text-[13px] text-slate-600 truncate">
              {inviteUrl}
            </span>
          </div>

          {/* Copy & Share Buttons */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button
              onClick={handleCopy}
              className="h-[46px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 font-semibold text-[14px] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-600">{t.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-600" />
                  <span>{t.copy}</span>
                </>
              )}
            </button>

            <button
              onClick={handleShare}
              className="h-[46px] rounded-xl bg-[#070a0d] hover:bg-slate-900 active:scale-[0.98] text-white font-semibold text-[14px] flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{t.shareInvite}</span>
            </button>
          </div>
        </div>

        {/* 3 Stat Cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-[#f3e8ff] text-[#9333ea] flex items-center justify-center mb-3">
              <Users className="w-4 h-4" />
            </div>
            <div className="text-[20px] font-extrabold text-[#0f172a] tabular-nums">
              {user.invitesCount}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">{t.invites}</div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-[#f3e8ff] text-[#9333ea] flex items-center justify-center mb-3">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="text-[20px] font-extrabold text-[#0f172a] tabular-nums truncate">
              ৳{user.teamEarned.toFixed(2)}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">{t.earned}</div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-[#f3e8ff] text-[#9333ea] flex items-center justify-center mb-3">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-[20px] font-extrabold text-[#0f172a] tabular-nums truncate">
              ৳{user.teamEarnedToday.toFixed(2)}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">{t.today}</div>
          </div>
        </div>

        {/* 3-Level Commission Structure: 21% / 3% / 1% */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100">
          <h2 className="text-[15px] font-bold text-[#0f172a] mb-3">
            {t.commissionTiers}
          </h2>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-emerald-700">
                {t.level1}
              </div>
              <div className="text-[18px] font-extrabold text-emerald-600 tabular-nums mt-0.5">
                21%
              </div>
            </div>
            <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-amber-700">
                {t.level2}
              </div>
              <div className="text-[18px] font-extrabold text-amber-600 tabular-nums mt-0.5">
                3%
              </div>
            </div>
            <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-blue-700">
                {t.level3}
              </div>
              <div className="text-[18px] font-extrabold text-blue-600 tabular-nums mt-0.5">
                1%
              </div>
            </div>
          </div>
          <p className="text-[12px] text-slate-500 leading-relaxed mt-3">
            {t.commissionRuleNote}
          </p>
        </div>
      </div>
    </div>
  );
}
