import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { AppPage, InvestmentPlan, Language, UserAccount } from '../types';
import { getCopy } from '../i18n';

interface PlanPageProps {
  plans: InvestmentPlan[];
  user: UserAccount;
  lang: Language;
  onBuyPlan: (plan: InvestmentPlan) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  onNavigate: (page: AppPage) => void;
}

export function PlanPage({ plans, user, lang, onBuyPlan, onNavigate }: PlanPageProps) {
  const t = getCopy(lang);
  const [selectedPlan, setSelectedPlan] = useState<InvestmentPlan | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirmPurchase = async () => {
    if (!selectedPlan || submitting) return;
    setSubmitting(true);
    try {
      const res = await onBuyPlan(selectedPlan);
      setFeedback(res);
      if (res.ok) {
        setTimeout(() => {
          setSelectedPlan(null);
          setFeedback(null);
        }, 1000);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f1f5f9] to-[#e9f9f2] pb-24 lg:pb-12">
      {/* Compact Top Header */}
      <header className="sticky top-0 z-30 bg-[#041013] text-white border-b border-emerald-900/40 px-4 sm:px-6 h-14 flex items-center justify-between">
        <h1 className="text-[17px] font-bold text-white">
          {t.investmentPlans}
        </h1>
        <div className="text-[13px] font-semibold text-[#15df82] tabular-nums">
          {t.main}: ৳ {user.mainBalance.toFixed(2)}
        </div>
      </header>

      {/* Plan Cards Grid */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {plans.map((plan) => (
          <article
            key={plan.id}
            className="bg-white rounded-[18px] border-[1.5px] border-[#067b48]/70 p-4 shadow-[0_4px_16px_rgba(6,123,72,0.09)] flex flex-col justify-between"
          >
            {/* Card Title & Subtitle */}
            <div className="text-center mb-3.5">
              <h2 className="text-[16px] font-bold text-[#0f172a] tracking-tight tabular-nums">
                {plan.title} ({plan.purchasedCount}/{plan.maxLimit}) ({plan.purchasedCount}/{plan.maxLimit}) ({plan.purchasedCount}/{plan.maxLimit})
              </h2>
              <p className="text-[12px] font-semibold text-[#e54d38] mt-0.5">
                {t.planSubtitle}
              </p>
            </div>

            {/* Thumbnail + Dotted Specs Table */}
            <div className="flex items-center gap-3.5">
              <div className="w-[118px] sm:w-[136px] h-[88px] sm:h-[96px] rounded-xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200/70">
                <img
                  src={plan.image}
                  alt={plan.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0 divide-y divide-dashed divide-slate-200 text-[13px]">
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-600">{t.priceLabel}</span>
                  <span className="font-bold text-[#0f172a] tabular-nums">
                    {plan.price}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-600">{t.dailyLabel}</span>
                  <span className="font-bold text-[#0f172a] tabular-nums">
                    {plan.dailyIncome}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-600">{t.cycleLabel}</span>
                  <span className="font-bold text-[#0f172a] tabular-nums">
                    {plan.cycleDays} {t.daysUnit}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-600">{t.totalLabel}</span>
                  <span className="font-bold text-[#0f172a] tabular-nums">
                    {plan.totalIncome}
                  </span>
                </div>
              </div>
            </div>

            {/* BUY NOW Gradient Pill Button matching Homepage Emerald Theme */}
            <button
              onClick={() => {
                setSelectedPlan(plan);
                setFeedback(null);
              }}
              className="w-full mt-4 h-[42px] rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] hover:brightness-110 active:scale-[0.99] text-white font-bold text-[13.5px] tracking-wide shadow-[0_4px_14px_rgba(6,123,72,0.3)] transition-all cursor-pointer"
            >
              {t.buyNow}
            </button>
          </article>
        ))}
      </div>

      {/* Purchase Confirmation Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#067b48]" />
                <h3 className="text-[17px] font-bold text-slate-900">
                  {t.confirmPlanPurchase}
                </h3>
              </div>
              <button
                onClick={() => setSelectedPlan(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#f0fdf7] border border-[#cceee0] rounded-2xl p-4 space-y-2 text-[13.5px]">
              <div className="flex justify-between">
                <span className="text-slate-600">{t.selectedPlan}</span>
                <span className="font-bold text-slate-900">{selectedPlan.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t.planPrice}</span>
                <span className="font-bold text-[#067b48] tabular-nums">
                  BDT {selectedPlan.price}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{t.dailyReturn}</span>
                <span className="font-bold text-emerald-600 tabular-nums">
                  BDT {selectedPlan.dailyIncome}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  {t.totalReturn} ({selectedPlan.cycleDays} {t.daysUnit})
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  BDT {selectedPlan.totalIncome}
                </span>
              </div>
              <div className="pt-2 border-t border-emerald-200/70 flex justify-between">
                <span className="text-slate-600">{t.yourMainBalance}</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  BDT {user.mainBalance.toFixed(2)}
                </span>
              </div>
            </div>

            {feedback && (
              <div
                className={`mt-4 rounded-xl px-4 py-3 text-[13px] font-medium flex items-center gap-2 ${
                  feedback.ok
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {feedback.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{feedback.message}</span>
              </div>
            )}

            <div className="mt-5 flex gap-3">
              {user.mainBalance < selectedPlan.price ? (
                <button
                  onClick={() => {
                    setSelectedPlan(null);
                    onNavigate('deposit');
                  }}
                  className="flex-1 h-[46px] rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[14px] shadow-md cursor-pointer"
                >
                  {t.rechargeBalanceBtn}
                </button>
              ) : (
                <button
                  onClick={handleConfirmPurchase}
                  disabled={submitting}
                  className="flex-1 h-[46px] rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[14px] shadow-md cursor-pointer disabled:opacity-60"
                >
                  {t.confirmActivate}
                </button>
              )}
              <button
                onClick={() => setSelectedPlan(null)}
                className="px-5 h-[46px] rounded-full border border-slate-200 text-slate-700 font-semibold text-[14px] hover:bg-slate-50 cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
