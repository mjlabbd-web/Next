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
  const siteOrigin =
    typeof window !== 'undefined' &&
    window.location?.origin &&
    /^https?:\/\//i.test(window.location.origin)
      ? window.location.origin
      : 'https://nextearn.click';
  const inviteUrl = `${siteOrigin}/register?inviteCode=${encodeURIComponent(user.inviteCode)}`;

  const handleCopy = async () => {
    let copiedOk = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(inviteUrl);
        copiedOk = true;
      } catch {
        // fallback below
      }
    }
    if (!copiedOk && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = inviteUrl;
        ta.setAttribute('readonly', '');
        ta.setAttribute('data-allow-copy', 'true');
        ta.className = 'fixed left-0 top-0 w-px h-px opacity-0';
        document.body.appendChild(ta);
        ta.focus({ preventScroll: true });
        ta.select();
        ta.setSelectionRange(0, inviteUrl.length);
        copiedOk = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copiedOk = false;
      }
    }
    if (copiedOk) {
      setCopied(true);
      onShowToast(
        lang === 'bn'
          ? 'ইনভাইট লিংক কপি হয়েছে!'
          : 'Invite link copied to clipboard!'
      );
      setTimeout(() => setCopied(false), 1800);
    } else {
      onShowToast(
        lang === 'bn'
          ? 'কপি করা যায়নি — অনুগ্রহ করে শেয়ার বাটন ব্যবহার করুন।'
          : 'Copy blocked by browser — please use the Share button.'
      );
    }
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
    <div className="min-h-screen bg-gradient-to-b from-[#f1f5f9] via-[#f1f5f9] to-[#e4f9f1] pb-24 lg:pb-12">
      {/* Dark Emerald-Obsidian Hero Section */}
      <section className="bg-gradient-to-br from-[#041013] via-[#051d17] to-[#063925] text-white pt-5 pb-16 px-4 sm:px-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 top-6 w-64 h-64 rounded-full bg-emerald-500/20 blur-3xl"
        />
        <div className="max-w-4xl mx-auto relative z-10">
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
        <div className="bg-white rounded-[24px] shadow-[0_10px_30px_rgba(6,123,72,0.08)] p-5 sm:p-6 border border-[#067b48]/20">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium text-slate-500">
              {t.yourInviteCode}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] text-[10.5px] font-bold tracking-wide">
              {t.activeBadge}
            </span>
          </div>

          <div className="text-[28px] font-extrabold text-[#041013] tracking-[0.14em] font-mono-code mt-1.5 tabular-nums">
            {user.inviteCode}
          </div>

          {/* Invite Link Pill */}
          <div className="mt-4 bg-[#f0fdf7] border border-emerald-200/80 rounded-xl px-3.5 py-3 flex items-center gap-2.5">
            <Link2 className="w-4 h-4 text-[#067b48] shrink-0" />
            <span className="text-[13px] text-slate-700 truncate">
              {inviteUrl}
            </span>
          </div>

          {/* Copy & Share Buttons */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button
              onClick={handleCopy}
              className="h-[46px] rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50/60 active:scale-[0.98] text-[#041013] font-semibold text-[14px] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#067b48]" />
                  <span className="text-[#067b48]">{t.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#067b48]" />
                  <span>{t.copy}</span>
                </>
              )}
            </button>

            <button
              onClick={handleShare}
              className="h-[46px] rounded-xl bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] hover:brightness-110 active:scale-[0.98] text-white font-semibold text-[14px] flex items-center justify-center gap-2 transition-all shadow-[0_4px_14px_rgba(6,123,72,0.28)] cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{t.shareInvite}</span>
            </button>
          </div>
        </div>

        {/* 3 Stat Cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#067b48]/15">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#067b48] flex items-center justify-center mb-3">
              <Users className="w-4 h-4" />
            </div>
            <div className="text-[20px] font-extrabold text-[#0f172a] tabular-nums">
              {user.invitesCount}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">{t.invites}</div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#067b48]/15">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#067b48] flex items-center justify-center mb-3">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="text-[20px] font-extrabold text-[#0f172a] tabular-nums truncate">
              ৳{user.teamEarned.toFixed(2)}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">{t.earned}</div>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#067b48]/15">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#067b48] flex items-center justify-center mb-3">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="text-[20px] font-extrabold text-[#0f172a] tabular-nums truncate">
              ৳{user.teamEarnedToday.toFixed(2)}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">{t.today}</div>
          </div>
        </div>

        {/* 3-Level Commission Structure: 21% / 3% / 1% */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-[#067b48]/15">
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
