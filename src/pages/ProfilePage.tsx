import React, { useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronRight,
  ClipboardList,
  Copy,
  CreditCard,
  FileText,
  LogOut,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { AppPage, Language, UserAccount } from '../types';
import { getCopy } from '../i18n';

const CARTOON_AVATAR = '/src/assets/images/cartoon_member_avatar_1796918562954.jpg';

interface ProfilePageProps {
  user: UserAccount;
  lang: Language;
  onNavigate: (page: AppPage) => void;
  onOpenCompanyProfile: () => void;
  onOpenAppDownload: () => void;
  onLogout: () => void;
  onShowToast?: (msg: string) => void;
}

export function ProfilePage({
  user,
  lang,
  onNavigate,
  onOpenCompanyProfile,
  onOpenAppDownload,
  onLogout,
  onShowToast,
}: ProfilePageProps) {
  const t = getCopy(lang);
  const [uidCopied, setUidCopied] = useState(false);
  const totalBalance = user.mainBalance + user.profitBalance + user.bonusBalance;

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
    } catch {
      // ignore clipboard error
    }
    setUidCopied(true);
    onShowToast?.(
      lang === 'bn' ? `UID কপি হয়েছে: ${user.id}` : `UID copied: ${user.id}`
    );
    setTimeout(() => setUidCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] pb-24 lg:pb-12">
      {/* Blue Gradient Header */}
      <section className="bg-gradient-to-br from-[#0073e6] via-[#0090f7] to-[#00abff] text-white pt-8 pb-16 px-5 sm:px-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-10 -right-10 w-44 h-44 rounded-full bg-white/10"
        />

        <div className="max-w-3xl mx-auto flex items-center gap-4 relative z-10">
          <div className="w-[70px] h-[70px] rounded-full border-2 border-white/95 overflow-hidden shrink-0 bg-[#061c20] animate-avatar-3d">
            <img
              src={CARTOON_AVATAR}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-[19px] font-bold text-white leading-snug truncate">
              {t.helloUser} {user.name}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-[14px] font-semibold text-white/95 tabular-nums font-mono-code">
                ID: {user.id}
              </p>
              <button
                type="button"
                onClick={handleCopyUid}
                aria-label="Copy UID"
                title="Copy UID"
                className="w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {uidCopied ? (
                  <Check className="w-3.5 h-3.5 text-[#a7f3d0]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 -mt-9 relative z-20 space-y-3.5">
        <div className="bg-white rounded-[20px] shadow-[0_8px_24px_rgba(15,23,42,0.07)] py-5 px-4 text-center border border-slate-100">
          <div className="text-[13.5px] font-medium text-slate-500">
            {t.yourTotalBalance}
          </div>
          <div className="text-[30px] font-extrabold text-[#0072e5] tabular-nums mt-1 leading-tight">
            ৳ {totalBalance.toFixed(2)}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <button
            onClick={() => onNavigate('deposit')}
            className="bg-white rounded-[18px] p-4 shadow-sm border border-slate-100 flex flex-col items-center text-center hover:border-[#0088ff]/40 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#eef5ff] text-[#2563eb] flex items-center justify-center mb-2.5">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="text-[17px] font-extrabold text-[#0f172a] tabular-nums">
              ৳{user.rechargeBalance.toFixed(2)}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">
              {t.rechargeBalanceLabel}
            </div>
          </button>

          <button
            onClick={() => onNavigate('earnings')}
            className="bg-white rounded-[18px] p-4 shadow-sm border border-slate-100 flex flex-col items-center text-center hover:border-[#0088ff]/40 transition-colors cursor-pointer"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#eef5ff] text-[#2563eb] flex items-center justify-center mb-2.5">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div className="text-[17px] font-extrabold text-[#0f172a] tabular-nums">
              ৳{user.profitBalance.toFixed(2)}
            </div>
            <div className="text-[12px] text-slate-500 mt-0.5">
              {t.totalEarningsLabel}
            </div>
          </button>
        </div>

        <div className="bg-white rounded-[20px] shadow-sm border border-slate-100 divide-y divide-slate-100 overflow-hidden">
          <button
            onClick={onOpenAppDownload}
            className="w-full px-4 py-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#eef5ff] text-[#1d72e8] flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <span className="text-[14.5px] font-semibold text-slate-800">
                {t.appDownload}
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          <button
            onClick={onOpenCompanyProfile}
            className="w-full px-4 py-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#eef5ff] text-[#1d72e8] flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <span className="text-[14.5px] font-semibold text-slate-800">
                {t.companyProfile}
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          <button
            onClick={() => onNavigate('add-bank')}
            className="w-full px-4 py-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#eef5ff] text-[#1d72e8] flex items-center justify-center">
                <CreditCard className="w-5 h-5" />
              </div>
              <span className="text-[14.5px] font-semibold text-slate-800">
                {t.addBankMenu}
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          <button
            onClick={() => onNavigate('records')}
            className="w-full px-4 py-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#eef5ff] text-[#1d72e8] flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-[14.5px] font-semibold text-slate-800">
                {t.recordsMenu}
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          <button
            onClick={() => onNavigate('withdraw')}
            className="w-full px-4 py-4 flex items-center justify-between hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-[#eef5ff] text-[#1d72e8] flex items-center justify-center">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <span className="text-[14.5px] font-semibold text-slate-800">
                {t.withdrawMenu}
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          <button
            onClick={onLogout}
            className="w-full px-4 py-4 flex items-center justify-between hover:bg-rose-50/70 active:bg-rose-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <LogOut className="w-5 h-5" />
              </div>
              <span className="text-[14.5px] font-semibold text-rose-600">
                {t.logoutMenu}
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-rose-300" />
          </button>
        </div>
      </div>
    </div>
  );
}
