import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Ban,
  Bell,
  Building2,
  CheckCircle2,
  Download,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ActivePlan,
  AppPage,
  AppSettings,
  BankWallet,
  CommunityMessage,
  InvestmentPlan,
  Language,
  LiveActivityEntry,
  NoticeItem,
  TransactionRecord,
  UserAccount,
} from './types';
import {
  INITIAL_ACTIVE_PLANS,
  INITIAL_COMMUNITY_MESSAGES,
  INITIAL_NOTICES,
  INITIAL_PLANS,
  INITIAL_RECORDS,
  INITIAL_USER,
  INITIAL_WALLETS,
  MIN_DEPOSIT,
  MIN_WITHDRAW,
  REGISTRATION_BONUS,
} from './data/mockData';
import { getCopy } from './i18n';
import { BottomNav } from './components/BottomNav';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { PlanPage } from './pages/PlanPage';
import { TeamPage } from './pages/TeamPage';
import { DepositGatewayPage, DepositPage } from './pages/DepositPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import { fetchRealtimeConfig, subscribeSupabaseRealtime } from './lib/realtime';
import {
  AddBankView,
  CommunityView,
  CustomerServiceView,
  EarningsView,
  MyPlanView,
  RecordsView,
  WithdrawView,
} from './pages/SecondaryViews';

const LANG_KEY = 'nextearn_lang';

const DEFAULT_SETTINGS: AppSettings = {
  bkashNumber: '01789-083100',
  nagadNumber: '01852-994310',
  telegramUrl: 'https://t.me/NextearnOfficial',
  supportUrl: 'https://t.me/NextearnSupport',
  supportHandle: '@NextearnSupport',
  minDeposit: MIN_DEPOSIT,
  minWithdraw: MIN_WITHDRAW,
  regBonus: REGISTRATION_BONUS,
  latestNotice: 'Welcome to Nextearn! Invest smartly and get daily profit.',
};

interface UserAppState {
  isAuthenticated: boolean;
  bootstrapping: boolean;
  user: UserAccount;
  plans: InvestmentPlan[];
  activePlans: ActivePlan[];
  records: TransactionRecord[];
  wallets: BankWallet[];
  notices: NoticeItem[];
  messages: CommunityMessage[];
  settings: AppSettings;
  liveActivity: LiveActivityEntry[];
}

function loadSavedLang(): Language {
  try {
    const val = localStorage.getItem(LANG_KEY);
    if (val === 'bn' || val === 'en') return val;
  } catch {
    // ignore
  }
  return 'en';
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) {
    if (!res.ok) {
      return { error: `Server error (${res.status}). Please try again.` };
    }
    return {};
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { error: `Unexpected server response (${res.status}).` };
  }
}

export default function App() {
  const isAdminRoute =
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/admin');

  if (isAdminRoute) {
    return <AdminPage />;
  }

  return <UserApp />;
}

function UserApp() {
  const [token, setToken] = useState<string>('');
  const [lang, setLang] = useState<Language>(loadSavedLang);
  const [state, setState] = useState<UserAppState>({
    isAuthenticated: false,
    bootstrapping: true,
    user: INITIAL_USER,
    plans: INITIAL_PLANS,
    activePlans: INITIAL_ACTIVE_PLANS,
    records: INITIAL_RECORDS,
    wallets: INITIAL_WALLETS,
    notices: INITIAL_NOTICES,
    messages: INITIAL_COMMUNITY_MESSAGES,
    settings: DEFAULT_SETTINGS,
    liveActivity: [],
  });
  const [activePage, setActivePage] = useState<AppPage>('login');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [noticesModalOpen, setNoticesModalOpen] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [depositDraft, setDepositDraft] = useState<{
    amount: number;
    method: 'BKASH' | 'NAGAD';
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const t = getCopy(lang);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const applyServerState = useCallback(
    (
      serverState: {
        user: UserAccount;
        activePlans: ActivePlan[];
        records: TransactionRecord[];
        wallets: BankWallet[];
        plans: InvestmentPlan[];
        settings: AppSettings;
        notices: NoticeItem[];
        messages: CommunityMessage[];
        liveActivity?: LiveActivityEntry[];
      },
      nextToken?: string
    ) => {
      if (nextToken) setToken(nextToken);
      setState((prev) => ({
        ...prev,
        isAuthenticated: true,
        bootstrapping: false,
        user: serverState.user,
        activePlans: serverState.activePlans,
        records: serverState.records,
        wallets: serverState.wallets,
        plans: serverState.plans,
        settings: serverState.settings,
        notices: serverState.notices,
        messages: serverState.messages,
        liveActivity: serverState.liveActivity ?? prev.liveActivity,
      }));
    },
    []
  );

  // Check existing HttpOnly cookie session on initial load (no demo auto-login)
  useEffect(() => {
    let cancelled = false;
    const checkSession = async () => {
      try {
        const res = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'include',
        });

        if (cancelled) return;

        if (res.ok) {
          const data = await parseJsonSafe(res);
          if (data.state && data.token) {
            applyServerState(
              data.state as Parameters<typeof applyServerState>[0],
              String(data.token)
            );
            setActivePage('home');
            return;
          }
        }
      } catch {
        // ignore and show login
      }

      if (!cancelled) {
        setState((prev) => ({
          ...prev,
          isAuthenticated: false,
          bootstrapping: false,
        }));
        setActivePage('login');
      }
    };

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, [applyServerState]);

  const refreshUserState = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/user/state', {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await parseJsonSafe(res);
      if (data.state) {
        applyServerState(data.state as Parameters<typeof applyServerState>[0]);
      }
    } catch {
      // ignore transient network errors
    }
  }, [token, applyServerState]);

  // Real-time WebSocket + Supabase Realtime sync from server & Admin Panel
  useEffect(() => {
    if (!state.isAuthenticated || !token) return;

    let ws: WebSocket | null = null;
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws?.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data) as {
            type?: string;
            state?: {
              user: UserAccount;
              activePlans: ActivePlan[];
              records: TransactionRecord[];
              wallets: BankWallet[];
              plans: InvestmentPlan[];
              settings: AppSettings;
              notices: NoticeItem[];
              messages: CommunityMessage[];
              liveActivity?: LiveActivityEntry[];
            };
            settings?: AppSettings;
            plans?: InvestmentPlan[];
            notices?: NoticeItem[];
            messages?: CommunityMessage[];
            activity?: LiveActivityEntry;
            liveActivity?: LiveActivityEntry[];
          };

          if (msg.type === 'user:state' && msg.state) {
            applyServerState(msg.state);
          } else if (msg.type === 'settings:updated' && msg.settings) {
            setState((prev) => ({ ...prev, settings: msg.settings! }));
          } else if (msg.type === 'plans:updated' && msg.plans) {
            setState((prev) => ({ ...prev, plans: msg.plans! }));
          } else if (msg.type === 'notices:updated' && msg.notices) {
            setState((prev) => ({ ...prev, notices: msg.notices! }));
          } else if (msg.type === 'messages:updated' && msg.messages) {
            setState((prev) => ({ ...prev, messages: msg.messages! }));
          } else if (msg.type === 'activity:created' && msg.activity) {
            setState((prev) => ({
              ...prev,
              liveActivity: [msg.activity!, ...prev.liveActivity].slice(0, 12),
            }));
          } else if (msg.type === 'activity:sync' && msg.liveActivity) {
            setState((prev) => ({ ...prev, liveActivity: msg.liveActivity! }));
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        // Ignore WebSocket errors when running on serverless Workers
      };
    } catch {
      ws = null;
    }

    let cancelled = false;
    let cleanupSupabase: (() => void) | null = null;
    let debounceTimer: number | null = null;

    const scheduleRefresh = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void refreshUserState();
      }, 220);
    };

    void fetchRealtimeConfig().then((cfg) => {
      if (cancelled || !cfg) return;
      cleanupSupabase = subscribeSupabaseRealtime(cfg, `user-sync-${state.user.id}`, {
        userUid: state.user.id,
        onAnyChange: scheduleRefresh,
      });
    });

    const triggerVisibleRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      const wsOpen = wsRef.current?.readyState === WebSocket.OPEN;
      if (!wsOpen) {
        void refreshUserState();
      }
    };

    const syncInterval = window.setInterval(triggerVisibleRefresh, 4000);
    window.addEventListener('focus', triggerVisibleRefresh);
    document.addEventListener('visibilitychange', triggerVisibleRefresh);

    return () => {
      cancelled = true;
      window.clearInterval(syncInterval);
      window.removeEventListener('focus', triggerVisibleRefresh);
      document.removeEventListener('visibilitychange', triggerVisibleRefresh);
      if (debounceTimer) window.clearTimeout(debounceTimer);
      cleanupSupabase?.();
      if (ws) {
        ws.close();
      }
      wsRef.current = null;
    };
  }, [state.isAuthenticated, state.user.id, token, applyServerState, refreshUserState]);

  // Prevent manual text/number selection and copying across user site pages
  useEffect(() => {
    const isEditable = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
    };

    const preventCopyAction = (e: Event) => {
      if (isEditable(e.target)) return;
      e.preventDefault();
    };

    document.addEventListener('copy', preventCopyAction);
    document.addEventListener('cut', preventCopyAction);
    document.addEventListener('contextmenu', preventCopyAction);
    document.addEventListener('selectstart', preventCopyAction);

    return () => {
      document.removeEventListener('copy', preventCopyAction);
      document.removeEventListener('cut', preventCopyAction);
      document.removeEventListener('contextmenu', preventCopyAction);
      document.removeEventListener('selectstart', preventCopyAction);
    };
  }, []);

  const handleNavigate = (page: AppPage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeLanguage = (nextLang: Language) => {
    setLang(nextLang);
    try {
      localStorage.setItem(LANG_KEY, nextLang);
    } catch {
      // ignore
    }
  };

  const handleLogin = async (payload: {
    phone: string;
    countryCode: string;
    password: string;
    isSignup: boolean;
    inviteCode?: string;
  }) => {
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = payload.isSignup ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setAuthError(String(data.error || 'Authentication failed.'));
        return;
      }

      if (!data.state || !data.token) {
        setAuthError('Invalid response from server. Please try again.');
        return;
      }

      if (payload.isSignup) {
        handleChangeLanguage('en');
      }

      const nextState = data.state as Parameters<typeof applyServerState>[0];
      applyServerState(nextState, String(data.token));
      setActivePage('home');
      showToast(
        payload.isSignup
          ? `Registration successful! ৳${nextState.settings.regBonus} bonus credited.`
          : lang === 'bn'
          ? `${t.brandName}-এ স্বাগতম!`
          : `Welcome back to ${t.brandName}!`
      );
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message
          ? `Connection error: ${err.message}`
          : 'Unable to reach server. Please refresh and try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => {});
    setToken('');
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    setActivePage('login');
  };

  const handleDeposit = async (
    amount: number,
    method: 'BKASH' | 'NAGAD',
    trxId: string
  ): Promise<{ ok: boolean; message?: string }> => {
    try {
      const res = await fetch('/api/user/deposit', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount, method, trxId }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        return { ok: false, message: String(data.error || 'Deposit failed.') };
      }
      if (data.state) {
        applyServerState(data.state as Parameters<typeof applyServerState>[0]);
      }
      return { ok: true };
    } catch {
      return { ok: false, message: 'Network error.' };
    }
  };

  const handleBuyPlan = async (
    plan: InvestmentPlan
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await fetch('/api/user/plans/buy', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planId: plan.id }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        return { ok: false, message: String(data.error || 'Unable to buy plan.') };
      }
      if (data.state) {
        applyServerState(data.state as Parameters<typeof applyServerState>[0]);
      }
      showToast(
        lang === 'bn'
          ? `${plan.title} সফলভাবে সক্রিয় হয়েছে!`
          : `${plan.title} activated successfully!`
      );
      return {
        ok: true,
        message: lang === 'bn' ? `${plan.title} সক্রিয় হয়েছে!` : `${plan.title} activated!`,
      };
    } catch {
      return { ok: false, message: 'Network error.' };
    }
  };

  const handleClaimDaily = async (planInstanceId: string, silent = false) => {
    try {
      const res = await fetch('/api/user/plans/claim', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ activePlanId: planInstanceId }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        if (silent) {
          void refreshUserState();
        } else {
          showToast(String(data.error || 'Claim failed.'));
        }
        return;
      }
      if (data.state) {
        applyServerState(data.state as Parameters<typeof applyServerState>[0]);
      }
      const amt = (data.record as { amount?: number } | undefined)?.amount ?? 0;
      showToast(
        lang === 'bn'
          ? `+৳${amt} দৈনিক মুনাফা যুক্ত হয়েছে!`
          : `+৳${amt} daily profit credited!`
      );
    } catch {
      if (!silent) {
        showToast('Network error.');
      }
    }
  };

  const handleWithdraw = async (
    amount: number,
    method: string,
    accountNumber: string
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await fetch('/api/user/withdraw', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ amount, method, accountNumber }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        return { ok: false, message: String(data.error || 'Withdraw failed.') };
      }
      if (data.state) {
        applyServerState(data.state as Parameters<typeof applyServerState>[0]);
      }
      showToast(
        lang === 'bn'
          ? `BDT ${amount.toFixed(2)} উত্তোলনের অনুরোধ জমা হয়েছে!`
          : `Withdrawal of BDT ${amount.toFixed(2)} submitted!`
      );
      return {
        ok: true,
        message:
          lang === 'bn'
            ? `BDT ${amount.toFixed(2)} উত্তোলন অনুরোধ (${method} · ${accountNumber}) জমা হয়েছে।`
            : `BDT ${amount.toFixed(2)} withdrawal submitted to ${method} (${accountNumber}).`,
      };
    } catch {
      return { ok: false, message: 'Network error.' };
    }
  };

  const handleAddWallet = async (
    wallet: Omit<BankWallet, 'id' | 'addedAt'>
  ) => {
    try {
      const res = await fetch('/api/user/wallets', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(wallet),
      });
      const data = await parseJsonSafe(res);
      if (res.ok && data.state) {
        applyServerState(data.state as Parameters<typeof applyServerState>[0]);
        showToast(
          lang === 'bn'
            ? `${wallet.provider} অ্যাকাউন্ট যুক্ত হয়েছে!`
            : `${wallet.provider} account linked!`
        );
      }
    } catch {
      showToast('Network error.');
    }
  };

  const handleDeleteWallet = async (id: string) => {
    try {
      const res = await fetch(`/api/user/wallets/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await parseJsonSafe(res);
      if (res.ok && data.state) {
        applyServerState(data.state as Parameters<typeof applyServerState>[0]);
        showToast(lang === 'bn' ? 'অ্যাকাউন্ট সরানো হয়েছে।' : 'Account removed.');
      }
    } catch {
      showToast('Network error.');
    }
  };

  const handleSendCommunityMessage = async (text: string) => {
    try {
      const res = await fetch('/api/user/messages', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: text }),
      });
      const data = await parseJsonSafe(res);
      if (res.ok && Array.isArray(data.messages)) {
        setState((prev) => ({
          ...prev,
          messages: data.messages as CommunityMessage[],
        }));
      }
    } catch {
      showToast('Network error.');
    }
  };

  const handleOpenNotices = () => {
    setNoticesModalOpen(true);
    setState((prev) => ({
      ...prev,
      notices: prev.notices.map((n) => ({ ...n, unread: false })),
    }));
  };

  if (state.bootstrapping) {
    return (
      <div className="min-h-screen bg-[#041013] text-white flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[#15df82] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!state.isAuthenticated || activePage === 'login') {
    return (
      <div className="user-no-copy">
        <LoginPage
          lang={lang}
          externalError={authError}
          loading={authLoading}
          onClearError={() => setAuthError('')}
          onLogin={handleLogin}
        />
      </div>
    );
  }

  if (state.user.isBanned || state.user.status === 'Banned') {
    return (
      <div className="user-no-copy min-h-screen bg-[#041013] flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-white rounded-3xl p-7 text-center shadow-2xl space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <Ban className="w-8 h-8" />
          </div>
          <h1 className="text-[20px] font-extrabold text-slate-900">
            {t.accountBannedTitle}
          </h1>
          <p className="text-[13.5px] text-slate-600 leading-relaxed">
            {t.accountBannedDesc}
          </p>
          <div className="text-[12px] font-mono-code text-slate-500">
            UID: {state.user.id}
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full h-11 rounded-full bg-[#041013] text-white font-bold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    );
  }

  const isStandaloneGateway = activePage === 'deposit-gateway';

  return (
    <div className={`user-no-copy min-h-screen bg-[#f1f5f9] ${isStandaloneGateway ? '' : 'lg:pl-64'}`}>
      <main className="min-h-screen">
        {activePage === 'home' && (
          <HomePage
            user={state.user}
            notices={state.notices}
            records={state.records}
            liveActivity={state.liveActivity}
            settings={state.settings}
            lang={lang}
            onChangeLanguage={handleChangeLanguage}
            onNavigate={handleNavigate}
            onOpenNotices={handleOpenNotices}
            onShowToast={showToast}
          />
        )}
        {activePage === 'plan' && (
          <PlanPage
            plans={state.plans}
            user={state.user}
            lang={lang}
            onBuyPlan={handleBuyPlan}
            onNavigate={handleNavigate}
          />
        )}
        {activePage === 'team' && (
          <TeamPage
            user={state.user}
            lang={lang}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        )}
        {activePage === 'my-plan' && (
          <MyPlanView
            activePlans={state.activePlans}
            lang={lang}
            onClaimDaily={handleClaimDaily}
            onNavigate={handleNavigate}
          />
        )}
        {activePage === 'profile' && (
          <ProfilePage
            user={state.user}
            lang={lang}
            onNavigate={handleNavigate}
            onOpenCompanyProfile={() => setCompanyModalOpen(true)}
            onOpenAppDownload={() => setDownloadModalOpen(true)}
            onLogout={handleLogout}
            onShowToast={showToast}
          />
        )}
        {activePage === 'deposit' && (
          <DepositPage
            user={state.user}
            settings={state.settings}
            lang={lang}
            initialAmount={depositDraft?.amount}
            initialMethod={depositDraft?.method}
            onNavigate={handleNavigate}
            onOpenGateway={(amt, m) => {
              setDepositDraft({ amount: amt, method: m });
              setActivePage('deposit-gateway');
            }}
          />
        )}
        {activePage === 'deposit-gateway' && (
          <DepositGatewayPage
            amount={depositDraft?.amount || state.settings.minDeposit || MIN_DEPOSIT}
            method={depositDraft?.method || 'BKASH'}
            settings={state.settings}
            lang={lang}
            onBack={() => setActivePage('deposit')}
            onNavigate={handleNavigate}
            onDeposit={handleDeposit}
            onShowToast={showToast}
          />
        )}
        {activePage === 'withdraw' && (
          <WithdrawView
            user={state.user}
            wallets={state.wallets}
            settings={state.settings}
            lang={lang}
            onNavigate={handleNavigate}
            onWithdraw={handleWithdraw}
          />
        )}
        {activePage === 'records' && (
          <RecordsView
            records={state.records}
            lang={lang}
            onNavigate={handleNavigate}
          />
        )}
        {activePage === 'earnings' && (
          <EarningsView
            user={state.user}
            records={state.records}
            lang={lang}
            onNavigate={handleNavigate}
          />
        )}
        {activePage === 'community' && (
          <CommunityView
            messages={state.messages}
            settings={state.settings}
            lang={lang}
            onSendMessage={handleSendCommunityMessage}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        )}
        {activePage === 'customer-service' && (
          <CustomerServiceView
            settings={state.settings}
            lang={lang}
            onNavigate={handleNavigate}
            onShowToast={showToast}
          />
        )}
        {activePage === 'add-bank' && (
          <AddBankView
            wallets={state.wallets}
            lang={lang}
            onAddWallet={handleAddWallet}
            onDeleteWallet={handleDeleteWallet}
            onNavigate={handleNavigate}
          />
        )}
      </main>

      {!isStandaloneGateway && (
        <BottomNav
          activePage={activePage}
          lang={lang}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
        />
      )}

      {/* Notices Modal */}
      {noticesModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#1668ff]" />
                <h3 className="text-[17px] font-bold text-slate-900">
                  {t.announcementsTitle}
                </h3>
              </div>
              <button
                onClick={() => setNoticesModalOpen(false)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 overflow-y-auto">
              {state.notices.map((n) => (
                <div
                  key={n.id}
                  className="rounded-2xl bg-[#f4f8fc] border border-[#dceaf7] p-4"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[14px] font-bold text-slate-900">
                      {n.title}
                    </span>
                    <span className="text-[11px] text-slate-500">{n.date}</span>
                  </div>
                  <p className="text-[13px] text-slate-600 leading-relaxed">
                    {n.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Company Profile Modal */}
      {companyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#0073e6]" />
                <h3 className="text-[17px] font-bold text-slate-900">
                  {t.companyProfile}
                </h3>
              </div>
              <button
                onClick={() => setCompanyModalOpen(false)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-[13.5px] text-slate-600 leading-relaxed">
              <div className="bg-[#041013] text-white rounded-2xl p-4">
                <div className="text-[17px] font-bold">{t.brandName} Digital Ltd.</div>
                <div className="text-[12px] text-emerald-300 mt-0.5">
                  {t.tagline}
                </div>
              </div>
              <p>{t.companyDesc}</p>
              <div className="flex items-center gap-2 text-emerald-700 font-semibold text-[13px] bg-emerald-50 px-3.5 py-2.5 rounded-xl">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{t.supportBadge}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* App Download Modal */}
      {downloadModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Download className="w-5 h-5 text-[#0073e6]" />
                <h3 className="text-[17px] font-bold text-slate-900">
                  {t.appDownload}
                </h3>
              </div>
              <button
                onClick={() => setDownloadModalOpen(false)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13.5px] text-slate-600 leading-relaxed mb-4">
              {t.appDownloadDesc}
            </p>
            <button
              onClick={() => {
                setDownloadModalOpen(false);
                showToast(
                  lang === 'bn'
                    ? `${t.brandName} ওয়েব অ্যাপ ইনস্টল করার জন্য প্রস্তুত!`
                    : `${t.brandName} Web App is ready to install via browser menu!`
                );
              }}
              className="w-full h-[46px] rounded-full bg-gradient-to-r from-[#0073e6] to-[#00a8ff] text-white font-bold text-[14px] shadow-md cursor-pointer"
            >
              {t.installNow}
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] bg-[#041013] text-white px-4 py-2.5 rounded-full shadow-xl border border-emerald-500/30 flex items-center gap-2 text-[13px] font-semibold whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 text-[#15df82] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
