import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  FileClock,
  Home,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { AppPage, AppSettings, Language, UserAccount } from '../types';
import { MIN_DEPOSIT } from '../data/mockData';
import { getCopy } from '../i18n';

interface DepositPageProps {
  user: UserAccount;
  settings: AppSettings;
  lang: Language;
  initialAmount?: number;
  initialMethod?: 'BKASH' | 'NAGAD';
  onNavigate: (page: AppPage) => void;
  onOpenGateway: (amount: number, method: 'BKASH' | 'NAGAD') => void;
}

interface DepositGatewayPageProps {
  amount: number;
  method: 'BKASH' | 'NAGAD';
  settings: AppSettings;
  lang: Language;
  onBack: () => void;
  onNavigate: (page: AppPage) => void;
  onDeposit: (
    amount: number,
    method: 'BKASH' | 'NAGAD',
    trxId: string
  ) => Promise<{ ok: boolean; message?: string }> | void;
  onShowToast: (msg: string) => void;
}

const BKASH_LOGO = '/assets/aistudio/images__1___3__e2d7830b.jpeg';
const NAGAD_LOGO =
  '/assets/aistudio/nagan-logo-mobile-banking-app-icon-transparent-background-free-png_b09158e0.png';

function formatBasicPhone(phone?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '01000000000';
  if (digits.startsWith('880') && digits.length >= 13) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('0')) return digits;
  return `0${digits}`;
}

export function DepositPage({
  user,
  settings,
  lang,
  initialAmount,
  initialMethod,
  onNavigate,
  onOpenGateway,
}: DepositPageProps) {
  const t = getCopy(lang);
  const minDeposit = settings?.minDeposit || MIN_DEPOSIT;
  const [amount, setAmount] = useState(
    String(Math.round(initialAmount || minDeposit))
  );
  const [method, setMethod] = useState<'BKASH' | 'NAGAD'>(initialMethod || 'BKASH');
  const [error, setError] = useState('');
  const [proceeding, setProceeding] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const totalBalance = Math.round(
    user.mainBalance + user.profitBalance + user.bonusBalance
  );
  const displayPhone = formatBasicPhone(user.phone);
  const isBkash = method === 'BKASH';

  const handleProceed = () => {
    if (proceeding) return;
    const val = Number(amount);
    if (!Number.isFinite(val) || val < minDeposit) {
      setError(
        lang === 'bn'
          ? `ন্যূনতম রিচার্জ ${minDeposit} টাকা`
          : `Minimum recharge is ${minDeposit} Tk`
      );
      return;
    }
    setError('');
    setProceeding(true);
    timerRef.current = window.setTimeout(() => {
      setProceeding(false);
      onOpenGateway(Math.round(val), method);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-white pb-24 lg:pb-12">
      <section className="bg-gradient-to-b from-[#0095ff] via-[#0082f0] to-[#006be6] px-4 sm:px-6 pt-4 pb-10 text-white">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={() => onNavigate('home')}
              aria-label="Back"
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6 text-white" />
            </button>
            <h1 className="text-[18px] font-bold text-white">{t.rechargeTitle}</h1>
            <button
              onClick={() => onNavigate('records')}
              aria-label="Recharge Records"
              className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center hover:bg-white/15 transition-colors cursor-pointer"
            >
              <FileClock className="w-5 h-5 text-white" />
            </button>
          </div>

          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-2xl bg-white p-1 shadow-sm flex items-center justify-center overflow-hidden shrink-0 border border-white/70">
              <img
                src={isBkash ? BKASH_LOGO : NAGAD_LOGO}
                alt={isBkash ? 'bKash' : 'Nagad'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <span className="text-[16px] font-semibold text-[#061b3a] tracking-wide tabular-nums">
              {displayPhone}
            </span>
          </div>

          <div>
            <div className="text-[22px] font-bold text-[#061b3a] tabular-nums leading-tight">
              BDT {totalBalance}
            </div>
            <div className="text-[11.5px] font-medium text-[#0b2a54] mt-0.5">
              {t.currentBalance}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-3xl mx-auto bg-white rounded-t-[26px] -mt-5 px-5 sm:px-6 pt-6 pb-8">
        <div>
          <label
            htmlFor="recharge-amount"
            className="block text-[15px] font-bold text-[#026aa7] mb-2.5"
          >
            {t.rechargeAmount}
          </label>
          <input
            id="recharge-amount"
            type="text"
            inputMode="numeric"
            value={amount}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/\D/g, '');
              setAmount(digitsOnly);
              setError('');
            }}
            placeholder={String(minDeposit)}
            className="w-full h-[52px] px-4 rounded-xl border-[1.5px] border-[#3897d3] text-[16px] font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0095ff]/25 tabular-nums bg-white"
          />
          {error && (
            <p className="text-[12px] font-medium text-rose-600 mt-1.5">{error}</p>
          )}
        </div>

        <div className="mt-6">
          <div className="text-[15px] font-bold text-[#026aa7] mb-3">
            {t.selectPaymentMethod}
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setMethod('BKASH')}
              disabled={proceeding}
              className={`w-full h-[54px] px-3.5 rounded-full flex items-center justify-between transition-all cursor-pointer ${
                method === 'BKASH'
                  ? 'border-[1.5px] border-[#e2136e] bg-[#fdf2f7]/50 shadow-[0_2px_10px_rgba(226,19,110,0.12)]'
                  : 'border border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-white border border-slate-100 p-0.5 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src={BKASH_LOGO}
                  alt="bKash"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <span className="text-[14px] font-semibold text-slate-800">
                {t.rechargeBkash}
              </span>
              <span
                className={`w-[22px] h-[22px] rounded-full flex items-center justify-center shrink-0 ${
                  method === 'BKASH'
                    ? 'border-[5px] border-[#e2136e] bg-white'
                    : 'border-[1.5px] border-slate-300 bg-white'
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => setMethod('NAGAD')}
              disabled={proceeding}
              className={`w-full h-[54px] px-3.5 rounded-full flex items-center justify-between transition-all cursor-pointer ${
                method === 'NAGAD'
                  ? 'border-[1.5px] border-[#e83c17] bg-[#fff5f0]/60 shadow-[0_2px_10px_rgba(232,60,23,0.12)]'
                  : 'border border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="w-8 h-8 rounded-full bg-white border border-slate-100 p-0.5 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src={NAGAD_LOGO}
                  alt="Nagad"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-full"
                />
              </div>
              <span className="text-[14px] font-semibold text-slate-800">
                {t.rechargeNagad}
              </span>
              <span
                className={`w-[22px] h-[22px] rounded-full flex items-center justify-center shrink-0 ${
                  method === 'NAGAD'
                    ? 'border-[5px] border-[#e83c17] bg-white'
                    : 'border-[1.5px] border-slate-300 bg-white'
                }`}
              />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleProceed}
          disabled={proceeding}
          className="w-full h-[50px] mt-6 rounded-full bg-gradient-to-r from-[#0088ff] to-[#00b4ff] hover:brightness-105 active:scale-[0.99] text-white font-bold text-[15px] shadow-[0_6px_18px_rgba(0,140,255,0.3)] transition-all cursor-pointer disabled:opacity-80 flex items-center justify-center gap-2"
        >
          {proceeding ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>{lang === 'bn' ? 'গেটওয়ে লোড হচ্ছে...' : 'Loading Gateway...'}</span>
            </>
          ) : (
            <span>{t.confirmRecharge}</span>
          )}
        </button>

        <div className="mt-7">
          <h2 className="text-[15px] font-bold text-[#026aa7] mb-3">
            {t.rechargeRules}
          </h2>
          <div className="bg-[#f4f8fc] border border-[#e3eef8] rounded-2xl p-4 space-y-2.5 text-[12.5px] text-slate-600 leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7] mt-2 shrink-0" />
              <p>{t.rule1}</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7] mt-2 shrink-0" />
              <p>{t.rule2}</p>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7] mt-2 shrink-0" />
              <p>
                {lang === 'bn'
                  ? `ন্যূনতম রিচার্জ ${minDeposit} টাকা`
                  : `Minimum recharge is ${minDeposit} Tk`}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Separate Standalone GoPay Payment Gateway Page ─── */
export function DepositGatewayPage({
  amount,
  method,
  settings,
  lang,
  onBack,
  onNavigate,
  onDeposit,
  onShowToast,
}: DepositGatewayPageProps) {
  const t = getCopy(lang);
  const [trxId, setTrxId] = useState('');
  const [trxError, setTrxError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(14 * 60 + 59);

  const orderNumber = useMemo(
    () => `GP${Math.floor(1000000000 + Math.random() * 8999999999)}`,
    []
  );

  useEffect(() => {
    setSecondsLeft(14 * 60 + 59);
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCountdown = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
  };

  const merchantNumber =
    method === 'BKASH'
      ? settings.bkashNumber || '01789-083100'
      : settings.nagadNumber || '01852-994310';
  const methodLabel =
    lang === 'bn'
      ? method === 'BKASH'
        ? 'বিকাশ (bKash)'
        : 'নগদ (Nagad)'
      : method === 'BKASH'
      ? 'bKash'
      : 'Nagad';
  const isBkash = method === 'BKASH';
  const numericAmount = Number(amount) || 0;

  const handleCopyNumber = async () => {
    const cleanNum = merchantNumber.replace(/-/g, '');
    try {
      await navigator.clipboard.writeText(cleanNum);
    } catch {
      // ignore
    }
    onShowToast(
      lang === 'bn'
        ? `${methodLabel} নম্বর কপি করা হয়েছে`
        : `${methodLabel} number copied`
    );
  };

  const handleCopyAmount = async () => {
    const cleanAmt = String(Math.round(numericAmount));
    try {
      await navigator.clipboard.writeText(cleanAmt);
    } catch {
      // ignore
    }
    onShowToast(
      lang === 'bn'
        ? `পরিমাণ ${cleanAmt} টাকা কপি করা হয়েছে`
        : `Amount ${cleanAmt} copied`
    );
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || successOpen) return;
    const cleanedTrx = trxId.trim().toUpperCase();
    if (cleanedTrx.length < 4) {
      setTrxError(t.trxError);
      return;
    }
    setSubmitting(true);
    try {
      const res = await onDeposit(numericAmount, method, cleanedTrx);
      if (res && !res.ok) {
        setTrxError(res.message || t.trxError);
        return;
      }
      setTrxId('');
      setTrxError('');
      setSuccessOpen(true);
    } finally {
      setSubmitting(false);
    }
  };

  const cleanNumber = merchantNumber.replace(/-/g, '');
  const formattedAmount = Math.round(numericAmount).toLocaleString('en-US');

  return (
    <div
      className={`min-h-screen pb-10 ${
        isBkash ? 'bg-[#fdf2f7]' : 'bg-[#fff5f0]'
      }`}
    >
      {/* Top GoPay Cashier Header Bar */}
      <header
        className={`sticky top-0 z-30 text-white px-4 h-14 flex items-center justify-between shadow-sm ${
          isBkash
            ? 'bg-gradient-to-r from-[#2c1223] via-[#590a32] to-[#980b4c]'
            : 'bg-gradient-to-r from-[#2b1712] via-[#6b1f0d] to-[#b7280d]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Recharge"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-white" />
          </button>
          <ShieldCheck className="w-5 h-5 text-[#15df82] shrink-0" />
          <div className="min-w-0">
            <div className="text-[14px] font-bold leading-tight text-white">
              GoPay
            </div>
            <div className="text-[11px] text-white/75 truncate leading-tight">
              cashier.go-go-pay.com
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[11.5px] font-semibold tabular-nums shrink-0">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatCountdown(secondsLeft)}</span>
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 pt-4 space-y-3.5">
        {/* Payment Channel Selection Strip */}
        <div>
          <div className="text-[13.5px] font-bold text-slate-800 mb-2">
            {lang === 'bn' ? 'পেমেন্ট চ্যানেল' : 'Payment Channel'}
          </div>
          <div
            className={`inline-flex items-center gap-3 bg-white rounded-xl px-3.5 py-2.5 border-[1.5px] shadow-xs min-w-[205px] ${
              isBkash ? 'border-[#e2136e]' : 'border-[#e83c17]'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full border-[5px] bg-white shrink-0 ${
                isBkash ? 'border-[#e2136e]' : 'border-[#e83c17]'
              }`}
            />
            <div className="w-7 h-7 rounded-md overflow-hidden border border-slate-100 bg-white flex items-center justify-center shrink-0">
              <img
                src={isBkash ? BKASH_LOGO : NAGAD_LOGO}
                alt={methodLabel}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <span className="text-[14.5px] font-bold text-slate-900">
              {method === 'BKASH' ? 'bKash' : 'Nagad'}
            </span>
          </div>
        </div>

        {/* Step 1 Card */}
        <div className="bg-white rounded-2xl p-4 shadow-[0_3px_14px_rgba(15,23,42,0.06)] border border-slate-200/70">
          <div
            className={`text-[15px] font-extrabold ${
              isBkash ? 'text-[#e2136e]' : 'text-[#e83c17]'
            }`}
          >
            {lang === 'bn' ? 'ধাপ 1.' : 'Step 1.'}
          </div>
          <h2 className="text-[14.5px] font-bold text-slate-900 mt-1">
            {lang === 'bn'
              ? 'সুবিধাভোগী অ্যাকাউন্ট নম্বরটি কপি করুন'
              : 'Copy the beneficiary account number'}
          </h2>

          <div className="mt-3.5 space-y-2.5 text-[14px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium">
                {lang === 'bn' ? 'সংখ্যা' : 'Number'}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[17px] font-extrabold text-slate-900 tracking-wide tabular-nums font-mono-code">
                  {cleanNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyNumber}
                  aria-label="Copy Number"
                  className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                    isBkash
                      ? 'bg-[#fdf2f7] text-[#e2136e] hover:bg-[#fce7f3]'
                      : 'bg-[#fff5f0] text-[#e83c17] hover:bg-[#ffedd5]'
                  }`}
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-medium">
                {lang === 'bn' ? 'পরিমাণ' : 'Amount'}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[17px] font-extrabold text-slate-900 tabular-nums">
                  {formattedAmount}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAmount}
                  aria-label="Copy Amount"
                  className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                    isBkash
                      ? 'bg-[#fdf2f7] text-[#e2136e] hover:bg-[#fce7f3]'
                      : 'bg-[#fff5f0] text-[#e83c17] hover:bg-[#ffedd5]'
                  }`}
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Highlighted Send Money Notice Strip */}
          <div
            className={`mt-3.5 rounded-lg px-3 py-2 text-center text-[11.5px] font-medium leading-relaxed ${
              isBkash
                ? 'bg-[#fdf2f7] text-[#9d174d] border border-[#fbcfe8]'
                : 'bg-[#fff5f0] text-[#9a3412] border border-[#fed7aa]'
            }`}
          >
            <span>
              {lang === 'bn'
                ? isBkash
                  ? 'এই বিকাশ অ্যাকাউন্টে অর্থ প্রদান করতে '
                  : 'এই নগদ অ্যাকাউন্টে অর্থ প্রদান করতে '
                : `To pay into this ${method === 'BKASH' ? 'bKash' : 'Nagad'} account use `}
            </span>
            <span
              className={`inline-block px-2 py-0.5 rounded font-bold text-white mx-0.5 ${
                isBkash ? 'bg-[#e2136e]' : 'bg-[#e83c17]'
              }`}
            >
              {lang === 'bn' ? 'সেন্ড মানি ৳' : 'Send Money ৳'}
            </span>
            <span>{lang === 'bn' ? ' ব্যবহার করুন' : ''}</span>
          </div>

          {/* 8-Action 2x4 Grid (Send Money highlighted with green checkmark) */}
          <div className="mt-4 grid grid-cols-4 gap-2 text-center">
            {[
              {
                label: lang === 'bn' ? 'সেন্ড মানি' : 'Send Money',
                active: true,
                color: isBkash ? 'text-[#e2136e]' : 'text-[#e83c17]',
                bg: isBkash ? 'bg-[#fdf2f7]' : 'bg-[#fff5f0]',
                symbol: '৳→',
              },
              {
                label: lang === 'bn' ? 'মোবাইল রিচার্জ' : 'Recharge',
                active: false,
                color: 'text-emerald-600',
                bg: 'bg-emerald-50',
                symbol: '📱',
              },
              {
                label: lang === 'bn' ? 'ক্যাশ আউট' : 'Cash Out',
                active: false,
                color: 'text-cyan-600',
                bg: 'bg-cyan-50',
                symbol: '💵',
              },
              {
                label: lang === 'bn' ? 'পেমেন্ট' : 'Payment',
                active: false,
                color: 'text-amber-600',
                bg: 'bg-amber-50',
                symbol: '🛍️',
              },
              {
                label: lang === 'bn' ? 'অ্যাড মানি' : 'Add Money',
                active: false,
                color: 'text-purple-600',
                bg: 'bg-purple-50',
                symbol: '💳',
              },
              {
                label: lang === 'bn' ? 'পে বিল' : 'Pay Bill',
                active: false,
                color: 'text-lime-600',
                bg: 'bg-lime-50',
                symbol: '💡',
              },
              {
                label: lang === 'bn' ? 'সেভিংস' : 'Savings',
                active: false,
                color: 'text-pink-600',
                bg: 'bg-pink-50',
                symbol: '🏦',
              },
              {
                label: lang === 'bn' ? 'ডোনেশন' : 'Donation',
                active: false,
                color: 'text-rose-500',
                bg: 'bg-rose-50',
                symbol: '🤝',
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`relative rounded-xl py-2 px-1 flex flex-col items-center justify-center gap-1 ${
                  item.active
                    ? 'border-[1.5px] border-[#16a34a] bg-emerald-50/40'
                    : 'bg-slate-50/60'
                }`}
              >
                {item.active && (
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#16a34a] text-white flex items-center justify-center shadow">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                )}
                <div
                  className={`w-9 h-9 rounded-full ${item.bg} ${item.color} flex items-center justify-center text-[14px] font-extrabold`}
                >
                  {item.symbol}
                </div>
                <span className="text-[10.5px] font-semibold text-slate-700 leading-tight">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Step 2 Card + Confirm Button */}
        <form onSubmit={handleConfirmPayment} className="space-y-3.5">
          <div className="bg-white rounded-2xl p-4 shadow-[0_3px_14px_rgba(15,23,42,0.06)] border border-slate-200/70">
            <div
              className={`text-[15px] font-extrabold ${
                isBkash ? 'text-[#e2136e]' : 'text-[#e83c17]'
              }`}
            >
              {lang === 'bn' ? 'ধাপ 2.' : 'Step 2.'}
            </div>
            <label
              htmlFor="trx-id-input"
              className="block text-[14px] font-bold text-slate-900 mt-1 mb-3"
            >
              {lang === 'bn'
                ? 'রিচার্জ সম্পূর্ণ করতে অনুগ্রহ করে লেনদেন আইডি লিখুন'
                : 'Please enter the Transaction ID to complete recharge'}
            </label>

            <input
              id="trx-id-input"
              type="text"
              value={trxId}
              onChange={(e) => {
                setTrxId(e.target.value);
                setTrxError('');
              }}
              placeholder={
                lang === 'bn'
                  ? '10-সংখ্যার লেনদেন আইডি'
                  : '10-digit Transaction ID'
              }
              className={`w-full h-[46px] px-4 rounded-xl bg-white border border-slate-300 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none uppercase ${
                isBkash ? 'focus:border-[#e2136e]' : 'focus:border-[#e83c17]'
              }`}
            />
            {trxError && (
              <p className="text-[12px] font-medium text-rose-600 mt-1.5">
                {trxError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full h-[48px] rounded-xl text-white font-bold text-[15px] flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 ${
              isBkash
                ? 'bg-gradient-to-r from-[#e2136e] to-[#c80c5c] shadow-[#e2136e]/30'
                : 'bg-gradient-to-r from-[#f36522] to-[#d41f1f] shadow-[#e83c17]/30'
            }`}
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ShieldCheck className="w-5 h-5" />
            )}
            <span>
              {lang === 'bn' ? 'পেমেন্ট নিশ্চিত করুন' : t.confirmPaymentBtn}
            </span>
          </button>
        </form>

        {/* Bottom Notes Box */}
        <div className="bg-white/85 rounded-2xl p-4 border border-slate-200/70 text-[11.5px] text-slate-500 space-y-1.5 leading-relaxed">
          <p>
            {lang === 'bn'
              ? `১. উপরের নম্বরে ঠিক ৳${formattedAmount} সেন্ড মানি করার পর এসএমএস বা অ্যাপ থেকে পাওয়া ট্রানজেকশন আইডি (TrxID) লিখুন।`
              : `1. Send Money exactly ৳${formattedAmount} to the account above, then enter the Transaction ID (TrxID).`}
          </p>
          <p>
            {lang === 'bn'
              ? '২. আপনার সকল তথ্য ঠিক থাকলে ১ থেকে ৫ মিনিটের মধ্যে আপনার রিচার্জ কৃত ব্যালেন্সটি যোগ হবে।'
              : '2. If all your details are correct, your recharged balance will be added within 1 to 5 minutes.'}
          </p>
        </div>
      </div>

      {/* Centered Green Success Notification Modal */}
      {successOpen && (
        <div className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-gradient-to-b from-[#ecfdf5] via-white to-white border-2 border-[#10b981] rounded-3xl shadow-2xl max-w-sm w-full p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-[#10b981] text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/35">
              <Check className="w-9 h-9" strokeWidth={3} />
            </div>

            <h2 className="text-[20px] font-extrabold text-[#065f46] mt-4">
              {lang === 'bn' ? 'রিচার্জ সফল হয়েছে' : 'Recharge Successful'}
            </h2>

            <p className="text-[13.5px] font-medium text-[#047857] leading-relaxed mt-2">
              {lang === 'bn'
                ? '1 থেকে 5 মিনিটের মধ্যে আপনার একাউন্টে রিচার্জের টাকা জমা হয়ে যাবে'
                : 'Your recharge amount will be credited to your account within 1 to 5 minutes.'}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSuccessOpen(false);
                  onNavigate('records');
                }}
                className="h-[46px] px-3 rounded-full bg-[#10b981] hover:bg-[#059669] text-white font-bold text-[13px] flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/25 cursor-pointer transition-colors"
              >
                <FileClock className="w-4 h-4 shrink-0" />
                <span>{lang === 'bn' ? 'হিস্ট্রি দেখুন' : 'View History'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSuccessOpen(false);
                  onNavigate('home');
                }}
                className="h-[46px] px-3 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-[#065f46] font-bold text-[13px] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>{lang === 'bn' ? 'হোমে ফিরুন' : 'Back Home'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
