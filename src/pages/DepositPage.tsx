import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  Clock,
  Copy,
  FileClock,
  ShieldCheck,
} from 'lucide-react';
import { AppPage, AppSettings, Language, UserAccount } from '../types';
import { MIN_DEPOSIT } from '../data/mockData';
import { getCopy } from '../i18n';
import { CitiMiniBadge } from '../components/BrandLogo';

interface DepositPageProps {
  user: UserAccount;
  settings: AppSettings;
  lang: Language;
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

export function DepositPage({
  user,
  settings,
  lang,
  onNavigate,
  onDeposit,
  onShowToast,
}: DepositPageProps) {
  const t = getCopy(lang);
  const minDeposit = settings?.minDeposit || MIN_DEPOSIT;
  const [amount, setAmount] = useState(String(minDeposit));
  const [method, setMethod] = useState<'BKASH' | 'NAGAD'>('BKASH');
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [trxId, setTrxId] = useState('');
  const [error, setError] = useState('');
  const [trxError, setTrxError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(14 * 60 + 59);

  const orderNumber = useMemo(
    () => `GP${Math.floor(1000000000 + Math.random() * 8999999999)}`,
    [gatewayOpen]
  );

  useEffect(() => {
    if (!gatewayOpen) return;
    setSecondsLeft(14 * 60 + 59);
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [gatewayOpen]);

  const formatCountdown = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
  };

  const totalBalance = user.mainBalance + user.profitBalance + user.bonusBalance;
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

  const handleProceed = () => {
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
    setTrxError('');
    setGatewayOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanedTrx = trxId.trim().toUpperCase();
    if (cleanedTrx.length < 4) {
      setTrxError(t.trxError);
      return;
    }
    const val = Number(amount);
    setSubmitting(true);
    try {
      const res = await onDeposit(val, method, cleanedTrx);
      if (res && !res.ok) {
        setTrxError(res.message || t.trxError);
        return;
      }
      setGatewayOpen(false);
      setTrxId('');
      setTrxError('');
      onShowToast(
        lang === 'bn'
          ? `BDT ${val.toFixed(2)} রিচার্জ জমা হয়েছে! অ্যাডমিন অনুমোদনের পর ব্যালেন্স যুক্ত হবে।`
          : `BDT ${val.toFixed(2)} recharge submitted! Pending admin approval.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(merchantNumber.replace(/-/g, ''));
    } catch {
      // ignore
    }
    onShowToast(
      lang === 'bn'
        ? `${methodLabel} নম্বর কপি করা হয়েছে`
        : `${methodLabel} number copied`
    );
  };

  /* ─── GoPay Payment Gateway Page ─── */
  if (gatewayOpen) {
    const numericAmount = Number(amount) || 0;

    return (
      <div
        className={`min-h-screen pb-24 lg:pb-12 ${
          isBkash ? 'bg-[#fdf2f7]' : 'bg-[#fff5f0]'
        }`}
      >
        <section
          className={`px-4 sm:px-6 pt-4 pb-12 text-white ${
            isBkash
              ? 'bg-gradient-to-br from-[#e2136e] via-[#cc0d5e] to-[#a8074d]'
              : 'bg-gradient-to-br from-[#f36522] via-[#e83c17] to-[#c9191f]'
          }`}
        >
          <div className="max-w-xl mx-auto">
            <div className="flex items-center justify-between gap-2 mb-6">
              <button
                type="button"
                onClick={() => setGatewayOpen(false)}
                aria-label="Back to Recharge"
                className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5 text-white" />
              </button>

              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white shadow-sm">
                <span
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${
                    isBkash
                      ? 'border-[#e2136e] text-[#e2136e]'
                      : 'border-[#e83c17] text-[#e83c17]'
                  }`}
                >
                  G
                </span>
                <span
                  className={`text-[14px] font-extrabold tracking-tight ${
                    isBkash ? 'text-[#e2136e]' : 'text-[#e83c17]'
                  }`}
                >
                  GoPay
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 border border-white/20 text-[12.5px] font-semibold tabular-nums shrink-0">
                <Clock className="w-3.5 h-3.5" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>
            </div>

            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-[12px] text-white/85 font-medium tabular-nums">
                  {t.orderNumber} {orderNumber}
                </div>
                <div className="text-[32px] font-extrabold text-white tabular-nums leading-tight mt-1">
                  ৳{numericAmount.toFixed(2)}
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11.5px] text-white/80">{t.paymentMethodLabel}</div>
                <div className="text-[15px] font-bold text-white mt-0.5">
                  {methodLabel}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-xl mx-auto px-4 sm:px-6 -mt-6 space-y-4">
          <div className="bg-white rounded-2xl shadow-[0_6px_22px_rgba(15,23,42,0.08)] p-3.5 flex items-center justify-between gap-3 border border-white">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center bg-white border p-1 shrink-0 overflow-hidden ${
                isBkash ? 'border-[#e2136e]/25' : 'border-[#e83c17]/25'
              }`}
            >
              <img
                src={isBkash ? BKASH_LOGO : NAGAD_LOGO}
                alt={methodLabel}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-lg"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-[11.5px] text-slate-500">
                {t.selectedGateway}
              </div>
              <div
                className={`text-[15px] font-extrabold mt-0.5 ${
                  isBkash ? 'text-[#e2136e]' : 'text-[#e83c17]'
                }`}
              >
                {methodLabel}
              </div>
            </div>

            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center bg-white border p-1 shrink-0 overflow-hidden ${
                isBkash ? 'border-[#e2136e]/25' : 'border-[#e83c17]/25'
              }`}
            >
              <img
                src={isBkash ? BKASH_LOGO : NAGAD_LOGO}
                alt={methodLabel}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-lg"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-[0_4px_18px_rgba(15,23,42,0.05)] p-4 sm:p-5 border border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[13px] font-semibold text-slate-600">
                {methodLabel} {t.merchantNumberLabel}
              </span>
              <span
                className={`text-[13px] font-bold shrink-0 ${
                  isBkash ? 'text-[#e2136e]' : 'text-[#e83c17]'
                }`}
              >
                {t.sendMoneyAction}
              </span>
            </div>

            <div className="bg-[#f5f6f8] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[20px] sm:text-[22px] font-extrabold text-slate-900 tracking-wide tabular-nums font-mono-code">
                {merchantNumber}
              </span>
              <button
                type="button"
                onClick={handleCopyNumber}
                className={`px-4 h-[38px] rounded-xl text-white font-bold text-[12.5px] flex items-center gap-1.5 shadow-sm active:scale-95 transition-transform cursor-pointer shrink-0 ${
                  isBkash
                    ? 'bg-[#d81067] hover:bg-[#c00d5b]'
                    : 'bg-[#e83c17] hover:bg-[#c92a0f]'
                }`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t.copyBtn}</span>
              </button>
            </div>

            <ol className="mt-4 space-y-2.5 text-[12.5px] text-slate-600 leading-relaxed">
              <li>
                <span className="font-bold text-slate-800">1.</span> {t.step1Prefix}{' '}
                {methodLabel} {t.step1Mid}{' '}
                <span className="font-bold text-slate-900 tabular-nums">
                  ৳{numericAmount.toFixed(2)}
                </span>{' '}
                {t.step1Suffix}
              </li>
              <li>
                <span className="font-bold text-slate-800">2.</span> {t.step2}
              </li>
              <li>
                <span className="font-bold text-slate-800">3.</span> {t.step3}
              </li>
            </ol>
          </div>

          <form
            onSubmit={handleConfirmPayment}
            className="bg-white rounded-2xl shadow-[0_4px_18px_rgba(15,23,42,0.05)] p-4 sm:p-5 border border-slate-100 space-y-4"
          >
            <div>
              <label
                htmlFor="trx-id-input"
                className="block text-[13.5px] font-bold text-slate-900 mb-2"
              >
                {t.trxLabel}
              </label>
              <input
                id="trx-id-input"
                type="text"
                value={trxId}
                onChange={(e) => {
                  setTrxId(e.target.value);
                  setTrxError('');
                }}
                placeholder={isBkash ? t.trxPlaceholderBkash : t.trxPlaceholderNagad}
                className={`w-full h-[50px] px-4 rounded-xl bg-[#f5f6f8] border border-slate-200 text-[14.5px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none uppercase ${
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
              className={`w-full h-[50px] rounded-full text-white font-bold text-[15px] flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 ${
                isBkash
                  ? 'bg-gradient-to-r from-[#e2136e] to-[#c80c5c] shadow-[#e2136e]/30'
                  : 'bg-gradient-to-r from-[#f36522] to-[#d41f1f] shadow-[#e83c17]/30'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span>{t.confirmPaymentBtn}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* ─── Recharge Amount & Method Selection Page ─── */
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
            <CitiMiniBadge className="w-12 h-12" />
            <span className="text-[16px] font-semibold text-[#061b3a] tracking-wide tabular-nums">
              {user.maskedPhone}
            </span>
          </div>

          <div>
            <div className="text-[22px] font-bold text-[#061b3a] tabular-nums leading-tight">
              BDT {totalBalance.toFixed(2)}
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
            type="number"
            min={minDeposit}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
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
          className="w-full h-[50px] mt-6 rounded-full bg-gradient-to-r from-[#0088ff] to-[#00b4ff] hover:brightness-105 active:scale-[0.99] text-white font-bold text-[15px] shadow-[0_6px_18px_rgba(0,140,255,0.3)] transition-all cursor-pointer"
        >
          {t.confirmRecharge}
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
