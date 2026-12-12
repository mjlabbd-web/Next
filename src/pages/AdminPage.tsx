import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  Database,
  Eye,
  Gift,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Minus,
  PackageCheck,
  PhoneCall,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  ActivePlan,
  AdminStats,
  AppSettings,
  BankWallet,
  GiftCodeItem,
  InvestmentPlan,
  TransactionRecord,
  UserAccount,
} from '../types';
import { NexasLogo } from '../components/BrandLogo';
import {
  broadcastSyncSignal,
  fetchRealtimeConfig,
  subscribeSupabaseRealtime,
} from '../lib/realtime';

type AdminTab =
  | 'overview'
  | 'users'
  | 'settings'
  | 'transactions'
  | 'plans'
  | 'gift-codes'
  | 'sql';

interface DashboardPayload {
  stats: AdminStats;
  users: UserAccount[];
  transactions: TransactionRecord[];
  plans: InvestmentPlan[];
  settings: AppSettings;
  giftCodes?: GiftCodeItem[];
  activePlansByUser: Record<string, number>;
}

interface InspectedUserAccount {
  user: UserAccount;
  activePlans: ActivePlan[];
  records: TransactionRecord[];
  wallets: BankWallet[];
}

const SUPABASE_SQL_SNIPPET = `-- Run in Supabase SQL Editor (see /supabase/schema.sql for full script)
CREATE TABLE IF NOT EXISTS public.nextearn_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  bkash_number TEXT NOT NULL DEFAULT '01789-083100',
  nagad_number TEXT NOT NULL DEFAULT '01852-994310',
  telegram_url TEXT NOT NULL DEFAULT 'https://t.me/NextearnOfficial',
  support_url TEXT NOT NULL DEFAULT 'https://t.me/NextearnSupport',
  support_handle TEXT NOT NULL DEFAULT '@NextearnSupport',
  min_deposit NUMERIC(12, 2) NOT NULL DEFAULT 600,
  min_withdraw NUMERIC(12, 2) NOT NULL DEFAULT 160,
  reg_bonus NUMERIC(12, 2) NOT NULL DEFAULT 60,
  latest_notice TEXT NOT NULL DEFAULT 'Welcome to Nextearn! Invest smartly and get daily profit.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.nextearn_users (
  uid TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  masked_phone TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT '+880',
  password_hash TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '/src/assets/images/user_profile_avatar_1796905141539.jpg',
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  main_balance NUMERIC(12, 2) NOT NULL DEFAULT 60,
  profit_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  bonus_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  invested_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  recharge_balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  invite_code TEXT NOT NULL UNIQUE,
  referred_by_uid TEXT,
  invites_count INTEGER NOT NULL DEFAULT 0,
  team_earned NUMERIC(12, 2) NOT NULL DEFAULT 0,
  team_earned_today NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`;

export function AdminPage() {
  const [token, setToken] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    configured: boolean;
    envConfigured: boolean;
    authenticated: boolean;
  }>({
    loading: true,
    configured: false,
    envConfigured: false,
    authenticated: false,
  });

  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [searchUid, setSearchUid] = useState('');
  const [txFilter, setTxFilter] = useState<'all' | 'pending' | 'deposit' | 'withdraw'>('all');
  const [wsConnected, setWsConnected] = useState(false);
  const [supabaseLive, setSupabaseLive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Selected user balance modal state
  const [adjustUser, setAdjustUser] = useState<UserAccount | null>(null);
  const [adjustWallet, setAdjustWallet] = useState<'main' | 'profit' | 'bonus'>('main');
  const [adjustAmount, setAdjustAmount] = useState('100');
  const [adjustNote, setAdjustNote] = useState('');

  // Inspected full user account view
  const [inspectingUser, setInspectingUser] = useState<InspectedUserAccount | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  // Editable settings form state
  const [settingsForm, setSettingsForm] = useState<AppSettings | null>(null);

  // Editable plan map
  const [planDrafts, setPlanDrafts] = useState<Record<string, InvestmentPlan>>({});

  // Gift Code Generator form state
  const [giftCodeInput, setGiftCodeInput] = useState('');
  const [giftAmountInput, setGiftAmountInput] = useState('50');
  const [giftLimitInput, setGiftLimitInput] = useState('20');
  const [giftSubmitting, setGiftSubmitting] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const checkAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      setAuthStatus({
        loading: false,
        configured: Boolean(data.configured),
        envConfigured: Boolean(data.envConfigured),
        authenticated: Boolean(data.authenticated),
      });
    } catch {
      setAuthStatus((prev) => ({ ...prev, loading: false }));
    }
  }, [token]);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  const fetchDashboard = useCallback(
    async (query = searchUid) => {
      if (!token) return;
      try {
        const res = await fetch(
          `/api/admin/dashboard?q=${encodeURIComponent(query)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (res.status === 401) {
          setToken('');
          setAuthStatus((prev) => ({ ...prev, authenticated: false }));
          return;
        }
        const data = (await res.json()) as DashboardPayload;
        setDashboard(data);
        setSettingsForm((prev) => prev ?? data.settings);
        setPlanDrafts((prev) => {
          if (Object.keys(prev).length === 0) {
            const map: Record<string, InvestmentPlan> = {};
            for (const p of data.plans) map[p.id] = p;
            return map;
          }
          const next = { ...prev };
          for (const p of data.plans) {
            if (!next[p.id]) {
              next[p.id] = p;
            } else {
              next[p.id] = {
                ...next[p.id],
                purchasedCount: p.purchasedCount,
                isActive: p.isActive,
              };
            }
          }
          return next;
        });
      } catch {
        // ignore transient network errors
      }
    },
    [token, searchUid]
  );

  useEffect(() => {
    if (authStatus.authenticated && token) {
      void fetchDashboard(searchUid);
    }
  }, [authStatus.authenticated, token, fetchDashboard, searchUid]);

  // Real-time WebSocket (when supported) + Supabase Realtime connection for Admin Panel
  useEffect(() => {
    if (!authStatus.authenticated || !token) return;

    let ws: WebSocket | null = null;
    let cancelled = false;
    let cleanupSupabase: (() => void) | null = null;
    let debounceTimer: number | null = null;

    const scheduleRefresh = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        void fetchDashboard();
      }, 220);
    };

    const connectWebSocket = () => {
      try {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          ws?.send(JSON.stringify({ type: 'auth_admin', token }));
        };

        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data) as { type?: string };
            if (
              msg.type === 'admin:refresh' ||
              msg.type === 'settings:updated' ||
              msg.type === 'plans:updated'
            ) {
              void fetchDashboard();
            }
          } catch {
            // ignore
          }
        };

        ws.onerror = () => {
          setWsConnected(false);
        };

        ws.onclose = () => {
          setWsConnected(false);
        };
      } catch {
        ws = null;
      }
    };

    void fetchRealtimeConfig().then((cfg) => {
      if (cancelled) return;
      if (cfg?.wsEnabled !== false) {
        connectWebSocket();
      }
      if (!cfg) return;
      cleanupSupabase = subscribeSupabaseRealtime(cfg, 'admin-live-sync', {
        onAnyChange: scheduleRefresh,
        onStatusChange: (connected) => {
          if (!cancelled) setSupabaseLive(connected);
        },
      });
    });

    const triggerVisibleRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      const wsOpen = wsRef.current?.readyState === WebSocket.OPEN;
      if (!wsOpen) {
        void fetchDashboard();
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
      setSupabaseLive(false);
    };
  }, [authStatus.authenticated, token, fetchDashboard]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthError('');
    setAuthSubmitting(true);

    try {
      const endpoint = authStatus.configured
        ? '/api/admin/auth/login'
        : '/api/admin/auth/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const text = await res.text();
      const data = text ? (JSON.parse(text) as { token?: string; error?: string }) : {};
      if (!res.ok) {
        setAuthError(data.error || `Server error (${res.status}).`);
        return;
      }
      if (!data.token) {
        setAuthError('Invalid server response.');
        return;
      }
      setToken(data.token);
      setPasscodeInput('');
      setAuthStatus((prev) => ({
        ...prev,
        configured: true,
        authenticated: true,
      }));
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken('');
    setDashboard(null);
    setAuthStatus((prev) => ({ ...prev, authenticated: false }));
  };

  const openUserAccount = useCallback(
    async (target: UserAccount) => {
      setInspectingUser({
        user: target,
        activePlans: [],
        records: (dashboard?.transactions ?? []).filter((tx) => tx.userUid === target.id),
        wallets: [],
      });
      if (!token) return;
      setInspectLoading(true);
      try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(target.id)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          state?: InspectedUserAccount;
        };
        if (data.state) {
          setInspectingUser(data.state);
        }
      } catch {
        // keep initial fallback view
      } finally {
        setInspectLoading(false);
      }
    },
    [dashboard?.transactions, token]
  );

  const handleBalanceAdjust = async (operation: 'add' | 'deduct') => {
    if (!adjustUser || !token) return;
    const amt = Number(adjustAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid positive amount.');
      return;
    }

    const res = await fetch(`/api/admin/users/${adjustUser.id}/balance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        wallet: adjustWallet,
        operation,
        amount: amt,
        note: adjustNote.trim() || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to update balance.');
      return;
    }

    setAdjustUser(data.user);
    if (inspectingUser && inspectingUser.user.id === data.user.id) {
      void openUserAccount(data.user);
    }
    setAdjustNote('');
    void broadcastSyncSignal('admin');
    showToast(
      `${operation === 'add' ? 'Added' : 'Deducted'} ৳${amt} ${
        operation === 'add' ? 'to' : 'from'
      } ${adjustUser.id} (Live synced!)`
    );
    void fetchDashboard();
  };

  const handleToggleBan = async (target: UserAccount) => {
    if (!token) return;
    const nextBan = !target.isBanned;
    const res = await fetch(`/api/admin/users/${target.id}/ban`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isBanned: nextBan }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Action failed.');
      return;
    }
    if (adjustUser && adjustUser.id === target.id) {
      setAdjustUser(data.user);
    }
    if (inspectingUser && inspectingUser.user.id === target.id) {
      setInspectingUser((prev) => (prev ? { ...prev, user: data.user } : prev));
    }
    void broadcastSyncSignal('admin');
    showToast(
      nextBan
        ? `User ${target.id} has been BANNED.`
        : `User ${target.id} has been UNBANNED.`
    );
    void fetchDashboard();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm || !token) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(settingsForm),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to save settings.');
      return;
    }
    setSettingsForm(data.settings);
    void broadcastSyncSignal('admin');
    showToast('Settings saved & pushed live to all users!');
    void fetchDashboard();
  };

  const handleProcessTx = async (txId: string, action: 'approve' | 'reject') => {
    if (!token) return;
    const res = await fetch(`/api/admin/transactions/${txId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to process transaction.');
      return;
    }
    void broadcastSyncSignal('admin');
    showToast(
      action === 'approve'
        ? `Transaction ${txId} approved & synced!`
        : `Transaction ${txId} rejected.`
    );
    if (inspectingUser) {
      void openUserAccount(inspectingUser.user);
    }
    void fetchDashboard();
  };

  const handleSavePlan = async (planId: string) => {
    const draft = planDrafts[planId];
    if (!draft || !token) return;
    const cleanTitle = draft.title.trim();
    if (!cleanTitle) {
      showToast('Plan name cannot be empty.');
      return;
    }
    const res = await fetch(`/api/admin/plans/${planId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: cleanTitle,
        price: Number(draft.price),
        dailyIncome: Number(draft.dailyIncome),
        cycleDays: Number(draft.cycleDays),
        maxLimit: Number(draft.maxLimit),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to update plan.');
      return;
    }
    if (data.plan) {
      setPlanDrafts((prev) => ({
        ...prev,
        [planId]: data.plan as InvestmentPlan,
      }));
    }
    void broadcastSyncSignal('admin');
    showToast(`${cleanTitle} updated & pushed live!`);
    void fetchDashboard();
  };

  const handleGenerateRandomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    setGiftCodeInput(`NE-${suffix}`);
  };

  const handleCreateGiftCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || giftSubmitting) return;
    const cleanCode = giftCodeInput.trim().toUpperCase();
    const amt = Number(giftAmountInput);
    const limit = Number(giftLimitInput);
    if (!cleanCode || cleanCode.length < 3) {
      showToast('Enter a valid Gift Code (min 3 characters).');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid Gift Amount.');
      return;
    }
    if (!Number.isFinite(limit) || limit < 1) {
      showToast('Enter a valid User Limit (min 1).');
      return;
    }

    setGiftSubmitting(true);
    try {
      const res = await fetch('/api/admin/gift-codes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code: cleanCode,
          amount: amt,
          maxLimit: Math.floor(limit),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Failed to save gift code.');
        return;
      }
      setGiftCodeInput('');
      void broadcastSyncSignal('admin');
      showToast(`Gift Code ${cleanCode} (৳${amt} · Limit ${Math.floor(limit)}) saved & live!`);
      void fetchDashboard();
    } catch {
      showToast('Network error saving gift code.');
    } finally {
      setGiftSubmitting(false);
    }
  };

  const handleDeleteGiftCode = async (giftId: string, codeLabel: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/gift-codes/${encodeURIComponent(giftId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to delete gift code.');
      return;
    }
    void broadcastSyncSignal('admin');
    showToast(`Gift Code ${codeLabel} deleted.`);
    void fetchDashboard();
  };

  /* ── Admin Auth Gate ──────────────────────────────────────── */
  if (authStatus.loading) {
    return (
      <div className="min-h-screen bg-[#041013] text-white flex items-center justify-center">
        <div className="text-center space-y-3">
          <NexasLogo className="w-12 h-12 mx-auto animate-pulse" />
          <p className="text-[14px] text-emerald-300 font-semibold">
            Loading Nextearn Admin Console...
          </p>
        </div>
      </div>
    );
  }

  if (!authStatus.authenticated) {
    return (
      <div className="min-h-screen bg-[#041013] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-2xl bg-[#041013] flex items-center justify-center">
              <NexasLogo className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-[20px] font-extrabold text-slate-900">
                Nextearn Admin
              </h1>
              <p className="text-[12.5px] text-slate-500">
                {authStatus.configured
                  ? 'Enter admin passcode to unlock A-to-Z controls'
                  : 'First-time setup: create your Admin Passcode'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 h-12 flex items-center gap-2.5 focus-within:border-[#067b48]">
              <Lock className="w-4 h-4 text-[#067b48] shrink-0" />
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={
                  authStatus.configured
                    ? 'Enter Admin Passcode'
                    : 'Set New Admin Passcode (min 4 chars)'
                }
                className="w-full bg-transparent text-[14px] text-slate-900 focus:outline-none"
              />
            </div>

            {authError && (
              <p className="text-[12.5px] font-medium text-rose-600">{authError}</p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[14.5px] shadow-md cursor-pointer disabled:opacity-60"
            >
              {authStatus.configured ? 'Unlock Admin Panel' : 'Save & Open Admin Panel'}
            </button>
          </form>

          {!authStatus.configured && (
            <p className="text-[11.5px] text-slate-500 mt-4 leading-relaxed">
              Tip: You can also configure <code className="font-mono-code">ADMIN_PASSCODE</code> in environment secrets at any time.
            </p>
          )}
        </div>
      </div>
    );
  }

  const stats = dashboard?.stats;
  const users = dashboard?.users ?? [];
  const transactions = (dashboard?.transactions ?? []).filter((tx) => {
    if (txFilter === 'all') return true;
    if (txFilter === 'pending') return tx.status === 'Pending';
    return tx.type === txFilter;
  });

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Users & UID', icon: Users, badge: stats?.totalUsers },
    { id: 'settings', label: 'Numbers & Links', icon: Settings },
    {
      id: 'transactions',
      label: 'Deposits / Withdraw',
      icon: Wallet,
      badge: (stats?.pendingDeposits ?? 0) + (stats?.pendingWithdrawals ?? 0),
    },
    { id: 'plans', label: 'Packages', icon: PackageCheck },
    {
      id: 'gift-codes',
      label: 'Gift Code Generate',
      icon: Gift,
      badge: dashboard?.giftCodes?.filter((g) => g.isActive && g.claimedCount < g.maxLimit).length,
    },
    { id: 'sql', label: 'Supabase SQL', icon: Database },
  ];

  return (
    <div className="min-h-screen bg-[#f1f5f9] pb-16">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-[#041013] text-white border-b border-emerald-900/40 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <NexasLogo className="w-9 h-9 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[17px] font-extrabold tracking-tight">
                  Nextearn Admin Control
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-[#15df82] text-[10.5px] font-bold">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      wsConnected || supabaseLive ? 'bg-[#15df82] animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  {wsConnected || supabaseLive ? 'LIVE SYNC' : 'CONNECTING'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Storage:{' '}
                <span className="text-emerald-300 font-semibold">
                  {stats?.storageMode === 'supabase'
                    ? 'Supabase PostgreSQL + Realtime'
                    : 'Local Server Store (Add Supabase env vars to switch)'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchDashboard()}
              className="px-3 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="px-3 h-9 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </header>

      {/* Big Easy-to-Scan Icon Tab Bar */}
      <div className="bg-white border-b border-slate-200 sticky top-[61px] z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'users') {
                    setInspectingUser(null);
                  }
                }}
                className={`px-4 py-2.5 rounded-xl text-[13px] font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#041013] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#15df82]' : 'text-slate-600'}`} />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                      active
                        ? 'bg-[#15df82] text-[#041013]'
                        : 'bg-[#067b48] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* ── TAB 1: OVERVIEW ────────────────────────────────── */}
        {activeTab === 'overview' && stats && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setTxFilter('deposit');
                  setActiveTab('transactions');
                }}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm text-left hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#067b48] flex items-center justify-center mb-3">
                  <ArrowDownLeft className="w-6 h-6" />
                </div>
                <div className="text-[12.5px] font-semibold text-slate-500">
                  Total Deposit (মোট ডিপোজিট)
                </div>
                <div className="text-[26px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  ৳{stats.totalDepositsApproved.toFixed(0)}
                </div>
                <div className="text-[11.5px] text-emerald-700 font-semibold mt-1 tabular-nums">
                  {stats.totalDepositsApprovedCount ?? 0} Approved · {stats.pendingDeposits} Pending
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('plans')}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm text-left hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                  <PackageCheck className="w-6 h-6" />
                </div>
                <div className="text-[12.5px] font-semibold text-slate-500">
                  Total Plan Buy (মোট প্ল্যান ক্রয়)
                </div>
                <div className="text-[26px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {stats.totalPackagesBought}
                </div>
                <div className="text-[11.5px] text-blue-700 font-semibold mt-1 tabular-nums">
                  ৳{stats.totalInvestedVolume.toFixed(0)} Total Invested
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTxFilter('deposit');
                  setActiveTab('transactions');
                }}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm text-left hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-3">
                  <Users className="w-6 h-6" />
                </div>
                <div className="text-[12.5px] font-semibold text-slate-500">
                  Recharge Users (রিচার্জ ইউজার)
                </div>
                <div className="text-[26px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {stats.totalRechargedUsers ?? 0} জন
                </div>
                <div className="text-[11.5px] text-purple-700 font-semibold mt-1 tabular-nums">
                  Total Recharged Accounts
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm text-left hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mb-3">
                  <Users className="w-6 h-6" />
                </div>
                <div className="text-[12.5px] font-semibold text-slate-500">
                  Total Users
                </div>
                <div className="text-[26px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {stats.totalUsers}
                </div>
                <div className="text-[11.5px] text-rose-600 font-semibold mt-1">
                  {stats.bannedUsers} Banned
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTxFilter('pending');
                  setActiveTab('transactions');
                }}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm text-left hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
                  <ArrowDownLeft className="w-6 h-6" />
                </div>
                <div className="text-[12.5px] font-semibold text-slate-500">
                  Pending Deposits
                </div>
                <div className="text-[26px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {stats.pendingDeposits}
                </div>
                <div className="text-[11.5px] text-amber-700 font-semibold mt-1 tabular-nums">
                  Awaiting Approval
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTxFilter('withdraw');
                  setActiveTab('transactions');
                }}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm text-left hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3">
                  <ArrowUpRight className="w-6 h-6" />
                </div>
                <div className="text-[12.5px] font-semibold text-slate-500">
                  Pending Withdraws
                </div>
                <div className="text-[26px] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {stats.pendingWithdrawals}
                </div>
                <div className="text-[11.5px] text-slate-500 font-semibold mt-1 tabular-nums">
                  ৳{stats.totalWithdrawalsApproved.toFixed(0)} Paid
                </div>
              </button>
            </div>

            {/* Quick Action Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3.5 hover:border-emerald-500 transition-colors cursor-pointer text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#041013] text-[#15df82] flex items-center justify-center shrink-0">
                  <Search className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-[15px] font-bold text-slate-900">
                    Search UID & Balance (+/-)
                  </div>
                  <div className="text-[12px] text-slate-500">
                    Add/deduct balance or ban any user UID
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3.5 hover:border-emerald-500 transition-colors cursor-pointer text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#067b48] text-white flex items-center justify-center shrink-0">
                  <PhoneCall className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-[15px] font-bold text-slate-900">
                    Deposit Numbers & Links
                  </div>
                  <div className="text-[12px] text-slate-500">
                    bKash, Nagad, Telegram Group & Support
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTxFilter('pending');
                  setActiveTab('transactions');
                }}
                className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex items-center gap-3.5 hover:border-emerald-500 transition-colors cursor-pointer text-left"
              >
                <div className="w-12 h-12 rounded-2xl bg-purple-700 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-[15px] font-bold text-slate-900">
                    Approve Deposits & Payouts
                  </div>
                  <div className="text-[12px] text-slate-500">
                    Instant live balance sync on approval
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 2: USERS & UID SEARCH ──────────────────────── */}
        {activeTab === 'users' && inspectingUser && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => setInspectingUser(null)}
                className="px-4 h-10 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-[13px] font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Users & UID তালিকা</span>
              </button>

              <button
                type="button"
                onClick={() => void openUserAccount(inspectingUser.user)}
                className="px-3.5 h-10 rounded-xl bg-[#041013] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#15df82] ${inspectLoading ? 'animate-spin' : ''}`} />
                <span>Refresh Account</span>
              </button>
            </div>

            {(() => {
              const u = inspectingUser.user;
              const recs = inspectingUser.records;
              const depositCompleted = recs
                .filter((r) => r.type === 'deposit' && r.status === 'Completed')
                .reduce((sum, r) => sum + r.amount, 0);
              const depositPending = recs
                .filter((r) => r.type === 'deposit' && r.status === 'Pending')
                .reduce((sum, r) => sum + r.amount, 0);
              const depositCount = recs.filter((r) => r.type === 'deposit').length;
              const withdrawCompleted = recs
                .filter((r) => r.type === 'withdraw' && r.status === 'Completed')
                .reduce((sum, r) => sum + r.amount, 0);
              const withdrawPending = recs
                .filter((r) => r.type === 'withdraw' && r.status === 'Pending')
                .reduce((sum, r) => sum + r.amount, 0);
              const withdrawCount = recs.filter((r) => r.type === 'withdraw').length;

              return (
                <>
                  {/* User Profile Banner */}
                  <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={u.avatar}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-[18px] font-extrabold text-slate-900 truncate">
                              {u.name}
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-md bg-[#041013] text-[#15df82] text-[12px] font-mono-code font-bold">
                              {u.id}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                u.isBanned
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {u.isBanned ? 'BANNED' : 'ACTIVE'}
                            </span>
                          </div>
                          <div className="text-[13px] text-slate-600 tabular-nums mt-1">
                            Phone: {u.countryCode} {u.phone} · Invite Code: <span className="font-mono-code font-bold text-slate-800">{u.inviteCode}</span> · Invites: {u.invitesCount}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setAdjustUser(u);
                            setAdjustWallet('main');
                            setAdjustAmount('100');
                          }}
                          className="px-4 h-10 rounded-xl bg-[#041013] hover:bg-slate-800 text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Wallet className="w-4 h-4 text-[#15df82]" />
                          <span>Balance (+/-)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleBan(u)}
                          className={`px-4 h-10 rounded-xl text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            u.isBanned
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-rose-600 hover:bg-rose-700 text-white'
                          }`}
                        >
                          {u.isBanned ? (
                            <>
                              <ShieldCheck className="w-4 h-4" />
                              <span>Unban</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-4 h-4" />
                              <span>Ban User</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Deposit & Withdraw Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[12.5px] font-bold text-emerald-800">
                            মোট ডিপোজিট (Total Deposit)
                          </span>
                          <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div className="text-[26px] font-extrabold text-emerald-700 tabular-nums mt-1">
                          ৳{depositCompleted.toFixed(2)}
                        </div>
                        <div className="text-[12px] text-emerald-700/80 font-semibold mt-1 tabular-nums">
                          Pending: ৳{depositPending.toFixed(2)} · মোট অনুরোধ: {depositCount}টি
                        </div>
                      </div>

                      <div className="rounded-2xl bg-rose-50 border border-rose-200/80 p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[12.5px] font-bold text-rose-800">
                            মোট উত্তোলন (Total Withdraw)
                          </span>
                          <ArrowUpRight className="w-5 h-5 text-rose-600" />
                        </div>
                        <div className="text-[26px] font-extrabold text-rose-700 tabular-nums mt-1">
                          ৳{withdrawCompleted.toFixed(2)}
                        </div>
                        <div className="text-[12px] text-rose-700/80 font-semibold mt-1 tabular-nums">
                          Pending: ৳{withdrawPending.toFixed(2)} · মোট অনুরোধ: {withdrawCount}টি
                        </div>
                      </div>
                    </div>

                    {/* Wallets Breakdown */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 bg-slate-50 rounded-xl p-3 text-center text-[12px]">
                      <div>
                        <div className="text-slate-500">Main Balance</div>
                        <div className="font-extrabold text-slate-900 tabular-nums mt-0.5">
                          ৳{u.mainBalance.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Profit Balance</div>
                        <div className="font-extrabold text-emerald-600 tabular-nums mt-0.5">
                          ৳{u.profitBalance.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Bonus Balance</div>
                        <div className="font-extrabold text-purple-600 tabular-nums mt-0.5">
                          ৳{u.bonusBalance.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Invested</div>
                        <div className="font-extrabold text-blue-600 tabular-nums mt-0.5">
                          ৳{u.investedBalance.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Team Earned</div>
                        <div className="font-extrabold text-amber-600 tabular-nums mt-0.5">
                          ৳{u.teamEarned.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Active Packages */}
                  <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[15.5px] font-bold text-slate-900">
                        অ্যাক্টিভ প্যাকেজসমূহ ({inspectingUser.activePlans.length})
                      </h3>
                    </div>
                    {inspectingUser.activePlans.length === 0 ? (
                      <p className="text-[13px] text-slate-500">
                        এই ইউজার এখনো কোনো প্যাকেজ কিনেনি।
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {inspectingUser.activePlans.map((ap) => (
                          <div
                            key={ap.id}
                            className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-[14px] font-bold text-slate-900 truncate">
                                {ap.title}
                              </div>
                              <div className="text-[12px] text-slate-500 tabular-nums">
                                মূল্য: ৳{ap.price} · দৈনিক: ৳{ap.dailyIncome} · দিন: {ap.daysCompleted}/{ap.cycleDays}
                              </div>
                            </div>
                            <span className="text-[12.5px] font-extrabold text-[#067b48] tabular-nums shrink-0">
                              আয়: ৳{ap.totalEarned.toFixed(0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Full User Transactions (Deposit / Withdraw / Plan / Bonus) */}
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="text-[15.5px] font-bold text-slate-900">
                        ডিপোজিট, উত্তোলন ও লেনদেন হিস্টোরি ({recs.length})
                      </h3>
                    </div>
                    {recs.length === 0 ? (
                      <div className="p-6 text-center text-[13px] text-slate-500">
                        কোনো লেনদেন পাওয়া যায়নি।
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {recs.map((tx) => (
                          <div
                            key={tx.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[14px] font-bold text-slate-900">
                                  {tx.title}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                                    tx.status === 'Pending'
                                      ? 'bg-amber-100 text-amber-800'
                                      : tx.status === 'Rejected'
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {tx.status}
                                </span>
                              </div>
                              <div className="text-[12px] text-slate-500">
                                {tx.method}
                                {tx.trxId ? ` · TrxID: ${tx.trxId}` : ''}
                                {tx.accountNumber ? ` · A/C: ${tx.accountNumber}` : ''} · {tx.timestamp}
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                              <span
                                className={`text-[15px] font-extrabold tabular-nums ${
                                  tx.isCredit ? 'text-emerald-600' : 'text-rose-600'
                                }`}
                              >
                                {tx.isCredit ? '+' : '-'}৳{tx.amount.toFixed(2)}
                              </span>
                              {tx.status === 'Pending' && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleProcessTx(tx.id, 'approve')}
                                    className="px-2.5 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleProcessTx(tx.id, 'reject')}
                                    className="px-2.5 h-8 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Reject</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {activeTab === 'users' && !inspectingUser && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm flex flex-col sm:flex-row gap-3">
              <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3.5 h-11 flex items-center gap-2.5 focus-within:border-[#067b48]">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchUid}
                  onChange={(e) => setSearchUid(e.target.value)}
                  placeholder="Search by User UID (e.g. NE74259), phone, or name..."
                  className="w-full bg-transparent text-[14px] text-slate-900 focus:outline-none"
                />
              </div>
              <div className="text-[12.5px] font-semibold text-slate-500 flex items-center px-2 tabular-nums">
                Showing {users.length} user(s)
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {users.map((u) => {
                const pkgCount = dashboard?.activePlansByUser[u.id] ?? 0;
                return (
                  <div
                    key={u.id}
                    className={`bg-white rounded-2xl p-4 border shadow-sm space-y-3 ${
                      u.isBanned ? 'border-rose-300 bg-rose-50/30' : 'border-slate-100'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={u.avatar}
                          alt={u.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[15px] font-bold text-slate-900 truncate">
                              {u.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#041013] text-[#15df82] text-[11px] font-mono-code font-bold">
                              {u.id}
                            </span>
                          </div>
                          <div className="text-[12.5px] text-slate-500 tabular-nums mt-0.5">
                            {u.countryCode} {u.phone} · Packages: {pkgCount}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          u.isBanned
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {u.isBanned ? 'BANNED' : 'ACTIVE'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 bg-slate-50 rounded-xl p-2.5 text-center text-[11.5px]">
                      <div>
                        <div className="text-slate-500">Main</div>
                        <div className="font-bold text-slate-900 tabular-nums">
                          ৳{u.mainBalance.toFixed(0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Profit</div>
                        <div className="font-bold text-emerald-600 tabular-nums">
                          ৳{u.profitBalance.toFixed(0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Bonus</div>
                        <div className="font-bold text-purple-600 tabular-nums">
                          ৳{u.bonusBalance.toFixed(0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Invested</div>
                        <div className="font-bold text-blue-600 tabular-nums">
                          ৳{u.investedBalance.toFixed(0)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustUser(u);
                          setAdjustWallet('main');
                          setAdjustAmount('100');
                        }}
                        className="flex-1 min-w-[110px] h-10 rounded-xl bg-[#041013] hover:bg-slate-800 text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 px-2.5 cursor-pointer"
                      >
                        <Wallet className="w-4 h-4 text-[#15df82] shrink-0" />
                        <span>Balance (+/-)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void openUserAccount(u)}
                        className="flex-1 min-w-[130px] h-10 rounded-xl bg-[#067b48] hover:bg-[#05663c] text-white text-[12px] font-bold inline-flex items-center justify-center gap-1.5 px-2.5 cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-white shrink-0" />
                        <span>User Account দেখুন</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleBan(u)}
                        className={`px-3.5 h-10 rounded-xl text-[12px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          u.isBanned
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-rose-600 hover:bg-rose-700 text-white'
                        }`}
                      >
                        {u.isBanned ? (
                          <>
                            <ShieldCheck className="w-4 h-4" />
                            <span>Unban</span>
                          </>
                        ) : (
                          <>
                            <Ban className="w-4 h-4" />
                            <span>Ban User</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 3: DEPOSIT NUMBERS & LINKS SETTINGS ────────── */}
        {activeTab === 'settings' && settingsForm && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-100 shadow-sm space-y-5 max-w-3xl"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#067b48] flex items-center justify-center">
                <Link2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-[17px] font-bold text-slate-900">
                  Deposit Numbers, Links & System Limits
                </h2>
                <p className="text-[12.5px] text-slate-500">
                  Changes sync immediately to every connected user account.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                  bKash Deposit Number
                </label>
                <input
                  type="text"
                  value={settingsForm.bkashNumber}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, bkashNumber: e.target.value })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[14px] font-semibold tabular-nums focus:outline-none focus:border-[#067b48]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                  Nagad Deposit Number
                </label>
                <input
                  type="text"
                  value={settingsForm.nagadNumber}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, nagadNumber: e.target.value })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[14px] font-semibold tabular-nums focus:outline-none focus:border-[#067b48]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                  Official Telegram Group Link
                </label>
                <input
                  type="url"
                  value={settingsForm.telegramUrl}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, telegramUrl: e.target.value })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-[#067b48]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                  Customer Service Support Link
                </label>
                <input
                  type="url"
                  value={settingsForm.supportUrl}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, supportUrl: e.target.value })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-[#067b48]"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                  Customer Service Handle
                </label>
                <input
                  type="text"
                  value={settingsForm.supportHandle}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, supportHandle: e.target.value })
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:border-[#067b48]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">
                    Min Deposit
                  </label>
                  <input
                    type="number"
                    value={settingsForm.minDeposit}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        minDeposit: Number(e.target.value),
                      })
                    }
                    className="w-full h-11 px-2.5 rounded-xl border border-slate-200 text-[13.5px] font-bold tabular-nums focus:outline-none focus:border-[#067b48]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">
                    Min Withdraw
                  </label>
                  <input
                    type="number"
                    value={settingsForm.minWithdraw}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        minWithdraw: Number(e.target.value),
                      })
                    }
                    className="w-full h-11 px-2.5 rounded-xl border border-slate-200 text-[13.5px] font-bold tabular-nums focus:outline-none focus:border-[#067b48]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">
                    Reg Bonus
                  </label>
                  <input
                    type="number"
                    value={settingsForm.regBonus}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        regBonus: Number(e.target.value),
                      })
                    }
                    className="w-full h-11 px-2.5 rounded-xl border border-slate-200 text-[13.5px] font-bold tabular-nums focus:outline-none focus:border-[#067b48]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                Homepage Latest Notice Banner
              </label>
              <textarea
                rows={2}
                value={settingsForm.latestNotice}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, latestNotice: e.target.value })
                }
                className="w-full p-3 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-[#067b48]"
              />
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-7 h-12 rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save & Push Live to User Panel</span>
            </button>
          </form>
        )}

        {/* ── TAB 4: TRANSACTIONS (DEPOSITS & WITHDRAWALS) ─────── */}
        {activeTab === 'transactions' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {([
                { id: 'all', label: 'All Records' },
                { id: 'pending', label: 'Pending Approval' },
                { id: 'deposit', label: 'Deposits' },
                { id: 'withdraw', label: 'Withdrawals' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTxFilter(tab.id)}
                  className={`px-4 py-2 rounded-xl text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    txFilter === tab.id
                      ? 'bg-[#041013] text-white'
                      : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm divide-y divide-slate-100">
              {transactions.length === 0 ? (
                <div className="p-8 text-center text-[13.5px] text-slate-500">
                  No transactions match this filter.
                </div>
              ) : (
                transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14.5px] font-bold text-slate-900">
                          {tx.title}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-mono-code font-bold">
                          UID: {tx.userUid || 'N/A'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            tx.status === 'Pending'
                              ? 'bg-amber-100 text-amber-800'
                              : tx.status === 'Rejected'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </div>
                      <div className="text-[12.5px] text-slate-500">
                        {tx.method} · {tx.timestamp} · ID: {tx.id}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span
                        className={`text-[16px] font-extrabold tabular-nums ${
                          tx.isCredit ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {tx.isCredit ? '+' : '-'}৳{tx.amount.toFixed(2)}
                      </span>

                      {tx.status === 'Pending' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleProcessTx(tx.id, 'approve')}
                            className="px-3 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleProcessTx(tx.id, 'reject')}
                            className="px-3 h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ── TAB 5: INVESTMENT PLANS CONTROL ────────────────── */}
        {activeTab === 'plans' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.values(planDrafts).map((plan) => (
              <div
                key={plan.id}
                className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16px] font-bold text-slate-900 truncate">
                    {plan.title || 'Untitled Plan'}
                  </h3>
                  <span className="text-[12px] font-bold text-[#067b48] bg-emerald-50 px-2.5 py-1 rounded-full shrink-0">
                    Sold: {plan.purchasedCount}
                  </span>
                </div>

                <div className="text-[12.5px]">
                  <label className="block text-slate-500 font-semibold mb-1">
                    Plan Name
                  </label>
                  <input
                    type="text"
                    value={plan.title}
                    onChange={(e) =>
                      setPlanDrafts((prev) => ({
                        ...prev,
                        [plan.id]: { ...plan, title: e.target.value },
                      }))
                    }
                    placeholder="Enter custom plan name"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold text-slate-900 focus:outline-none focus:border-[#067b48]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-[12.5px]">
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">
                      Price (BDT)
                    </label>
                    <input
                      type="number"
                      value={plan.price}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...plan, price: Number(e.target.value) },
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">
                      Daily Income (BDT)
                    </label>
                    <input
                      type="number"
                      value={plan.dailyIncome}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: {
                            ...plan,
                            dailyIncome: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">
                      Cycle Days
                    </label>
                    <input
                      type="number"
                      value={plan.cycleDays}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...plan, cycleDays: Number(e.target.value) },
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1">
                      Max Limit
                    </label>
                    <input
                      type="number"
                      value={plan.maxLimit}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({
                          ...prev,
                          [plan.id]: { ...plan, maxLimit: Number(e.target.value) },
                        }))
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-[12.5px] text-slate-600 font-semibold tabular-nums">
                    Total Return: ৳{(plan.dailyIncome * plan.cycleDays).toFixed(0)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSavePlan(plan.id)}
                    className="px-4 h-10 rounded-xl bg-[#041013] hover:bg-slate-800 text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 text-[#15df82]" />
                    <span>Save Plan</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── TAB 5B: GIFT CODE GENERATE ──────────────────────── */}
        {activeTab === 'gift-codes' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
            <form
              onSubmit={handleCreateGiftCode}
              className="lg:col-span-2 bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-4"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#067b48] flex items-center justify-center shrink-0">
                  <Gift className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-slate-900">
                    Gift Code Generate
                  </h2>
                  <p className="text-[12px] text-slate-500">
                    Create a gift code with bonus amount & claim limit.
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12.5px] font-bold text-slate-700">
                    Gift Code
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateRandomCode}
                    className="text-[11.5px] font-bold text-[#067b48] hover:underline cursor-pointer"
                  >
                    Auto Generate
                  </button>
                </div>
                <input
                  type="text"
                  value={giftCodeInput}
                  onChange={(e) => setGiftCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. NEXTEARN50"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[14.5px] font-mono-code font-bold uppercase tracking-wider focus:outline-none focus:border-[#067b48]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                    Gift Amount (৳)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={giftAmountInput}
                    onChange={(e) => setGiftAmountInput(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[15px] font-bold tabular-nums focus:outline-none focus:border-[#067b48]"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold text-slate-700 mb-1.5">
                    User Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={giftLimitInput}
                    onChange={(e) => setGiftLimitInput(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[15px] font-bold tabular-nums focus:outline-none focus:border-[#067b48]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={giftSubmitting}
                className="w-full h-12 rounded-full bg-gradient-to-r from-[#041013] via-[#067b48] to-[#16c465] text-white font-bold text-[14.5px] inline-flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{giftSubmitting ? 'Saving...' : 'Save Gift Code'}</span>
              </button>
            </form>

            <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-slate-900">
                  Saved Gift Codes ({dashboard?.giftCodes?.length ?? 0})
                </h3>
              </div>

              {!dashboard?.giftCodes || dashboard.giftCodes.length === 0 ? (
                <div className="p-8 text-center text-[13.5px] text-slate-500">
                  No gift codes created yet. Generate one using the form.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {dashboard.giftCodes.map((gc) => {
                    const isFull = gc.claimedCount >= gc.maxLimit;
                    return (
                      <div
                        key={gc.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-1 rounded-lg bg-[#041013] text-[#15df82] font-mono-code text-[13.5px] font-extrabold tracking-wider">
                              {gc.code}
                            </span>
                            <span className="text-[15px] font-extrabold text-[#067b48] tabular-nums">
                              ৳{gc.amount.toFixed(0)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                                isFull || !gc.isActive
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {isFull ? 'Limit Reached' : 'Active'}
                            </span>
                          </div>
                          <div className="text-[12px] text-slate-500 tabular-nums">
                            Claimed: {gc.claimedCount} / {gc.maxLimit} users · Created{' '}
                            {new Date(gc.createdAt).toLocaleDateString()}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(gc.code);
                                showToast(`Copied: ${gc.code}`);
                              } catch {
                                showToast('Copy failed.');
                              }
                            }}
                            className="px-3 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteGiftCode(gc.id, gc.code)}
                            className="px-3 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 6: SUPABASE SQL & ENV GUIDE ─────────────────── */}
        {activeTab === 'sql' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-[17px] font-bold text-slate-900">
                  Supabase Connection & SQL Tables
                </h2>
                <p className="text-[12.5px] text-slate-500">
                  Set <code className="font-mono-code">SUPABASE_URL</code>,{' '}
                  <code className="font-mono-code">SUPABASE_ANON_KEY</code>, and{' '}
                  <code className="font-mono-code">SUPABASE_SERVICE_ROLE_KEY</code> in environment variables and run <code className="font-mono-code">/supabase/schema.sql</code> in Supabase SQL Editor.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(SUPABASE_SQL_SNIPPET);
                    showToast('Core SQL copied! Full script is in /supabase/schema.sql');
                  } catch {
                    showToast('Copy failed.');
                  }
                }}
                className="px-4 h-10 rounded-xl bg-[#067b48] text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ClipboardCopy className="w-4 h-4" />
                <span>Copy Core SQL</span>
              </button>
            </div>

            <pre className="bg-[#041013] text-emerald-200 rounded-2xl p-4 text-[12px] font-mono-code overflow-x-auto leading-relaxed">
              {SUPABASE_SQL_SNIPPET}
            </pre>
          </div>
        )}
      </main>

      {/* Balance Add / Deduct Modal */}
      {adjustUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[17px] font-bold text-slate-900">
                  Adjust Balance · {adjustUser.id}
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  {adjustUser.name} ({adjustUser.countryCode} {adjustUser.phone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustUser(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['main', 'profit', 'bonus'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setAdjustWallet(w)}
                  className={`h-10 rounded-xl text-[12.5px] font-bold capitalize border cursor-pointer ${
                    adjustWallet === w
                      ? 'bg-[#041013] text-white border-[#041013]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {w} (৳
                  {w === 'main'
                    ? adjustUser.mainBalance.toFixed(0)
                    : w === 'profit'
                    ? adjustUser.profitBalance.toFixed(0)
                    : adjustUser.bonusBalance.toFixed(0)}
                  )
                </button>
              ))}
            </div>

            <div>
              <label className="block text-[12.5px] font-bold text-slate-700 mb-1">
                Amount (BDT)
              </label>
              <input
                type="number"
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[16px] font-bold tabular-nums focus:outline-none focus:border-[#067b48]"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-bold text-slate-700 mb-1">
                Note (Optional)
              </label>
              <input
                type="text"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="e.g. Manual top-up or correction"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-[13.5px] focus:outline-none focus:border-[#067b48]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => void handleBalanceAdjust('add')}
                className="h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[14px] inline-flex items-center justify-center gap-1.5 shadow cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add (+)</span>
              </button>
              <button
                type="button"
                onClick={() => void handleBalanceAdjust('deduct')}
                className="h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-[14px] inline-flex items-center justify-center gap-1.5 shadow cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                <span>Deduct (-)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[60] bg-[#041013] text-white px-4 py-2.5 rounded-full shadow-xl border border-emerald-500/30 flex items-center gap-2 text-[13px] font-semibold whitespace-nowrap">
          <ShieldAlert className="w-4 h-4 text-[#15df82] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
