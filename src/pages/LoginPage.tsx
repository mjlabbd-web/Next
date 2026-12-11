import React, { useState } from 'react';
import {
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { Language } from '../types';
import { getCopy } from '../i18n';
import { NexasLogo } from '../components/BrandLogo';

interface LoginPageProps {
  lang: Language;
  externalError?: string;
  loading?: boolean;
  onClearError?: () => void;
  onLogin: (payload: {
    phone: string;
    countryCode: string;
    password: string;
    isSignup: boolean;
    inviteCode?: string;
  }) => Promise<void> | void;
}

function generateOtpCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function readInitialReferral(): { isRegister: boolean; code: string } {
  if (typeof window === 'undefined') {
    return { isRegister: false, code: '' };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const urlCode =
      params.get('inviteCode') || params.get('ref') || params.get('code') || '';
    const storedCode = sessionStorage.getItem('nextearn_pending_invite') || '';
    const resolved = (urlCode || storedCode).trim();
    if (resolved) {
      sessionStorage.setItem('nextearn_pending_invite', resolved);
      return { isRegister: true, code: resolved };
    }
    if (window.location.pathname.startsWith('/register')) {
      return { isRegister: true, code: '' };
    }
  } catch {
    // ignore URL parsing errors
  }
  return { isRegister: false, code: '' };
}

export function LoginPage({
  lang,
  externalError,
  loading = false,
  onClearError,
  onLogin,
}: LoginPageProps) {
  const t = getCopy(lang);
  const [initialReferral] = useState(readInitialReferral);
  const [isSignup, setIsSignup] = useState(initialReferral.isRegister);
  const [countryCode, setCountryCode] = useState('+880');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(initialReferral.code);
  const [otpCode, setOtpCode] = useState<string>(() => generateOtpCode());
  const [otpInput, setOtpInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');

  const refreshOtp = () => {
    setOtpCode(generateOtpCode());
    setOtpInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 6) {
      setError(
        lang === 'bn'
          ? 'অনুগ্রহ করে সঠিক ফোন নাম্বার দিন।'
          : 'Please enter a valid phone number.'
      );
      return;
    }
    if (!password || password.length < 4) {
      setError(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।'
          : 'Password must be at least 4 characters.'
      );
      return;
    }

    if (isSignup) {
      if (password !== confirmPassword) {
        setError(t.passwordMismatch);
        return;
      }
      if (otpInput.trim() !== otpCode) {
        setError(t.otpMismatch);
        return;
      }
    }

    setError('');
    void onLogin({
      phone: cleaned,
      countryCode,
      password,
      isSignup,
      inviteCode: inviteCode.trim() || undefined,
    });
  };

  const displayError = error || externalError;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      {/* Dark Hero Top Section */}
      <div className="bg-[#050709] text-white pt-12 pb-20 px-6 flex flex-col items-center justify-center relative z-0">
        <div className="w-[74px] h-[74px] rounded-full bg-[#06181c] border border-[#134249] shadow-[0_0_24px_rgba(20,212,123,0.16)] flex items-center justify-center mb-4">
          <NexasLogo className="w-11 h-11" />
        </div>
        <h1 className="text-[24px] font-bold tracking-tight text-white">
          {t.brandName}
        </h1>
        <p className="text-[13px] text-slate-400 mt-1">
          {t.tagline}
        </p>
      </div>

      {/* Overlapping White Form Card */}
      <div className="flex-1 px-5 -mt-10 pb-10 flex justify-center items-start relative z-10">
        <div className="w-full max-w-[420px] bg-white rounded-[26px] shadow-[0_12px_40px_rgba(15,23,42,0.1)] p-6 sm:p-8 border border-slate-100">
          <h2 className="text-[22px] font-bold text-[#0f172a] tracking-tight">
            {isSignup ? t.createAccount : t.welcomeBack}
          </h2>
          <p className="text-[13px] text-slate-500 mt-1 mb-6">
            {isSignup ? t.signupDesc : t.loginDesc}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Mobile Number Input with Country Code */}
            <div className="bg-[#f4f6f8] border border-slate-200/80 rounded-xl flex items-center h-[52px] overflow-hidden focus-within:border-emerald-500 transition-colors">
              <div className="flex items-center gap-1.5 pl-3.5 pr-2.5 h-full border-r border-slate-200 shrink-0 relative">
                <Smartphone className="w-[18px] h-[18px] text-[#10b981] shrink-0" />
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="bg-transparent text-[14px] font-semibold text-slate-800 pr-4 appearance-none focus:outline-none cursor-pointer"
                >
                  <option value="+880">+880</option>
                  <option value="+92">+92</option>
                  <option value="+91">+91</option>
                  <option value="+1">+1</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2" />
              </div>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.phoneNumber}
                className="w-full bg-transparent px-3.5 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none tabular-nums"
              />
            </div>

            {/* Password Input */}
            <div className="bg-[#f4f6f8] border border-slate-200/80 rounded-xl flex items-center px-3.5 h-[52px] focus-within:border-emerald-500 transition-colors">
              <Lock className="w-[18px] h-[18px] text-[#10b981] shrink-0 mr-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.password}
                className="w-full bg-transparent text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="p-2 -mr-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? (
                  <Eye className="w-[18px] h-[18px]" />
                ) : (
                  <EyeOff className="w-[18px] h-[18px]" />
                )}
              </button>
            </div>

            {/* Confirm Password (Registration only) */}
            {isSignup && (
              <div className="bg-[#f4f6f8] border border-slate-200/80 rounded-xl flex items-center px-3.5 h-[52px] focus-within:border-emerald-500 transition-colors">
                <Lock className="w-[18px] h-[18px] text-[#10b981] shrink-0 mr-3" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t.confirmPassword}
                  className="w-full bg-transparent text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                  }
                  className="p-2 -mr-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showConfirmPassword ? (
                    <Eye className="w-[18px] h-[18px]" />
                  ) : (
                    <EyeOff className="w-[18px] h-[18px]" />
                  )}
                </button>
              </div>
            )}

            {/* Invite Code (Optional, Registration only) */}
            {isSignup && (
              <div className="bg-[#f4f6f8] border border-slate-200/80 rounded-xl flex items-center px-3.5 h-[52px] focus-within:border-emerald-500 transition-colors">
                <span className="text-[12px] font-semibold text-emerald-600 mr-2.5 shrink-0">
                  CODE
                </span>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder={t.inviteCodeOptional}
                  className="w-full bg-transparent text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none font-mono-code"
                />
              </div>
            )}

            {/* On-Screen OTP System (Registration only, bottom field) */}
            {isSignup && (
              <div className="bg-[#f4f6f8] border border-slate-200/80 rounded-xl flex items-center pl-3.5 pr-2 h-[54px] gap-2 focus-within:border-emerald-500 transition-colors">
                <KeyRound className="w-[18px] h-[18px] text-[#10b981] shrink-0" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={t.otpPlaceholder}
                  className="flex-1 min-w-0 bg-transparent text-[14px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none tabular-nums"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    aria-label="Verification OTP code"
                    className="px-3 py-1.5 rounded-lg bg-[#041013] text-[#15df82] font-mono-code text-[14px] font-extrabold tracking-[0.18em] select-none shadow-xs"
                  >
                    {otpCode}
                  </span>
                  <button
                    type="button"
                    onClick={refreshOtp}
                    aria-label="Refresh OTP"
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {displayError && (
              <p className="text-[12px] font-medium text-rose-600 px-1">
                {displayError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[50px] bg-[#050709] hover:bg-slate-900 active:scale-[0.99] text-white font-bold text-[14px] tracking-wider rounded-xl transition-all shadow-md cursor-pointer mt-2 disabled:opacity-60"
            >
              {loading ? '...' : isSignup ? t.signupBtn : t.loginBtn}
            </button>
          </form>

          <div className="mt-6 text-center text-[13px] text-slate-500">
            {isSignup ? `${t.alreadyAccount} ` : `${t.newUser} `}
            <button
              type="button"
              onClick={() => {
                const nextMode = !isSignup;
                setIsSignup(nextMode);
                setError('');
                onClearError?.();
                if (nextMode) {
                  refreshOtp();
                }
              }}
              className="font-bold text-[#050709] hover:underline cursor-pointer"
            >
              {isSignup ? t.loginLink : t.signupLink}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
