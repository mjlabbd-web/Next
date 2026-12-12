import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { hashSecretWeb, verifyPbkdf2Secret } from './webCrypto';
import type {
  ActivePlan,
  AdminStats,
  AppSettings,
  BankWallet,
  CommunityMessage,
  GiftCodeItem,
  InvestmentPlan,
  LiveActivityEntry,
  NoticeItem,
  TransactionRecord,
  UserAccount,
} from '../src/types';

export interface StoredUser extends UserAccount {
  passwordHash: string;
  isBanned: boolean;
}

export interface SessionRecord {
  token: string;
  role: 'user' | 'admin';
  userUid?: string;
  createdAt: string;
}

interface LocalDatabase {
  settings: AppSettings;
  adminPasscodeHash: string | null;
  users: StoredUser[];
  plans: InvestmentPlan[];
  activePlans: ActivePlan[];
  transactions: TransactionRecord[];
  wallets: BankWalletWithUid[];
  notices: NoticeItem[];
  messages: CommunityMessageWithUid[];
  sessions: SessionRecord[];
  giftCodes?: GiftCodeItem[];
}

interface BankWalletWithUid extends BankWallet {
  userUid: string;
}

interface CommunityMessageWithUid extends CommunityMessage {
  userUid?: string;
}

export const COMMISSION_RATES = {
  level1: 0.21,
  level2: 0.03,
  level3: 0.01,
};

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'nextearn-db.json');

const DEFAULT_AVATAR = '/src/assets/images/cartoon_member_avatar_1796918562954.jpg';

const DEFAULT_SETTINGS: AppSettings = {
  bkashNumber: '01789-083100',
  nagadNumber: '01852-994310',
  telegramUrl: 'https://t.me/NextearnOfficial',
  supportUrl: 'https://t.me/NextearnSupport',
  supportHandle: '@NextearnSupport',
  minDeposit: 600,
  minWithdraw: 160,
  regBonus: 60,
  latestNotice: 'Welcome to Nextearn! Invest smartly and get daily profit.',
};

const DEFAULT_PLANS: InvestmentPlan[] = [
  {
    id: 'santander-a',
    title: 'Santander A',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/assets/plans/nextearn_plan_1.jpg',
    price: 500,
    dailyIncome: 75,
    cycleDays: 260,
    totalIncome: 19500,
    maxLimit: 1,
    purchasedCount: 0,
    isActive: true,
  },
  {
    id: 'santander-b',
    title: 'Santander B',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/assets/plans/nextearn_plan_2.jpg',
    price: 1499,
    dailyIncome: 225,
    cycleDays: 240,
    totalIncome: 54000,
    maxLimit: 1,
    purchasedCount: 0,
    isActive: true,
  },
  {
    id: 'santander-c',
    title: 'Santander C',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/assets/plans/nextearn_plan_3.jpg',
    price: 3499,
    dailyIncome: 560,
    cycleDays: 200,
    totalIncome: 112000,
    maxLimit: 1,
    purchasedCount: 0,
    isActive: true,
  },
  {
    id: 'santander-d',
    title: 'Santander D',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/assets/plans/nextearn_plan_4.jpg',
    price: 8699,
    dailyIncome: 1410,
    cycleDays: 150,
    totalIncome: 211500,
    maxLimit: 1,
    purchasedCount: 0,
    isActive: true,
  },
  {
    id: 'santander-e',
    title: 'Santander E',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/assets/plans/nextearn_plan_5.jpg',
    price: 14899,
    dailyIncome: 2500,
    cycleDays: 120,
    totalIncome: 300000,
    maxLimit: 1,
    purchasedCount: 0,
    isActive: true,
  },
  {
    id: 'santander-f',
    title: 'Santander F',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/assets/plans/nextearn_plan_6.jpg',
    price: 22799,
    dailyIncome: 4019,
    cycleDays: 110,
    totalIncome: 442090,
    maxLimit: 1,
    purchasedCount: 0,
    isActive: true,
  },
  {
    id: 'santander-g',
    title: 'Santander G',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/assets/plans/nextearn_plan_7.jpg',
    price: 50000,
    dailyIncome: 9919,
    cycleDays: 100,
    totalIncome: 991900,
    maxLimit: 1,
    purchasedCount: 0,
    isActive: true,
  },
];

const DEFAULT_NOTICES: NoticeItem[] = [
  {
    id: 'notice-1',
    title: 'Welcome to Nextearn',
    message: 'Welcome to Nextearn! Invest smartly and get daily profit.',
    date: 'Today, 12:30 PM',
    unread: true,
  },
  {
    id: 'notice-2',
    title: 'Minimum Deposit 600 Tk & Withdraw 160 Tk',
    message: 'Minimum recharge is 600 Tk and minimum withdrawal is 160 Tk via bKash & Nagad.',
    date: 'Yesterday',
    unread: false,
  },
  {
    id: 'notice-3',
    title: '3-Level Referral Commissions (21% / 3% / 1%)',
    message: 'Earn 21% Level 1, 3% Level 2, and 1% Level 3 commission when invited members deposit & buy a plan.',
    date: 'Dec 08, 2026',
    unread: false,
  },
];

const DEFAULT_MESSAGES: CommunityMessageWithUid[] = [
  {
    id: 'msg-1',
    author: 'Nextearn Official',
    badge: 'Admin',
    message: 'Welcome to the official Nextearn Group! Daily profit payouts are processed automatically every 24 hours.',
    time: '12:05 PM',
    isOfficial: true,
  },
  {
    id: 'msg-2',
    author: 'Tariqul Islam',
    badge: 'VIP 2',
    message: 'Just received my daily profit from Santander B via bKash within 4 minutes.',
    time: '12:18 PM',
  },
  {
    id: 'msg-3',
    author: 'Farhana Akter',
    badge: 'Member',
    message: 'Invited a friend who bought Santander A — 21% Level 1 commission credited immediately!',
    time: '12:24 PM',
  },
];

export async function hashSecret(secret: string): Promise<string> {
  return hashSecretWeb(secret);
}

export async function verifySecret(secret: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith('pbkdf2:')) {
    return verifyPbkdf2Secret(secret, storedHash);
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(secret, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 6) {
    return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
  }
  return digits;
}

function toPublicUser(u: StoredUser): UserAccount {
  const { passwordHash: _pw, ...rest } = u;
  return {
    ...rest,
    status: u.isBanned ? 'Banned' : 'Active',
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

function resolveActivePlanCreatedAt(id: string, rawCreatedAt: unknown): string {
  if (typeof rawCreatedAt === 'string' && rawCreatedAt.trim()) {
    const parsed = Date.parse(rawCreatedAt);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  const match = /^AP-(\d{10,})/.exec(id);
  if (match) {
    const ms = Number(match[1]);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return new Date().toISOString();
}

function formatNowLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

class NextearnStore {
  private supabase: SupabaseClient | null = null;
  private supabaseRealtimeConnected = false;
  private localDb: LocalDatabase;
  private initialized = false;

  constructor() {
    this.localDb = this.loadLocalDb();
  }

  public isSupabaseEnabled(): boolean {
    return Boolean(
      process.env.SUPABASE_URL?.trim() &&
        process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    );
  }

  public getRealtimePublicConfig(): { url: string; anonKey: string } | null {
    const url = process.env.SUPABASE_URL?.trim();
    const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
    if (!url || !anonKey) return null;
    return { url, anonKey };
  }

  private getSupabase(): SupabaseClient {
    if (!this.supabase) {
      this.supabase = createClient(
        process.env.SUPABASE_URL!.trim(),
        process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
          },
        }
      );
    }
    return this.supabase;
  }

  private createSeedDb(): LocalDatabase {
    return {
      settings: { ...DEFAULT_SETTINGS },
      adminPasscodeHash: null,
      users: [],
      plans: DEFAULT_PLANS.map((p) => ({ ...p })),
      activePlans: [],
      transactions: [],
      wallets: [],
      notices: DEFAULT_NOTICES.map((n) => ({ ...n })),
      messages: DEFAULT_MESSAGES.map((m) => ({ ...m })),
      sessions: [],
      giftCodes: [],
    };
  }

  private loadLocalDb(): LocalDatabase {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as LocalDatabase;
        if (parsed && parsed.settings && Array.isArray(parsed.users)) {
          return parsed;
        }
      }
    } catch {
      // fall through to seed
    }
    const seed = this.createSeedDb();
    this.saveLocalDb(seed);
    return seed;
  }

  private saveLocalDb(db: LocalDatabase = this.localDb) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
    } catch {
      // ignore disk write issues in read-only environments
    }
  }

  public async init(onExternalChange?: (event: string, payload?: unknown) => void) {
    if (this.initialized) return;
    this.initialized = true;

    if (!this.isSupabaseEnabled()) {
      return;
    }

    const sb = this.getSupabase();
    try {
      // Ensure default settings row exists
      const { data: settingsRow } = await sb
        .from('nextearn_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (!settingsRow) {
        await sb.from('nextearn_settings').upsert({
          id: 1,
          bkash_number: DEFAULT_SETTINGS.bkashNumber,
          nagad_number: DEFAULT_SETTINGS.nagadNumber,
          telegram_url: DEFAULT_SETTINGS.telegramUrl,
          support_url: DEFAULT_SETTINGS.supportUrl,
          support_handle: DEFAULT_SETTINGS.supportHandle,
          min_deposit: DEFAULT_SETTINGS.minDeposit,
          min_withdraw: DEFAULT_SETTINGS.minWithdraw,
          reg_bonus: DEFAULT_SETTINGS.regBonus,
          latest_notice: DEFAULT_SETTINGS.latestNotice,
        });
      }

      // Ensure plans exist
      const { count: planCount } = await sb
        .from('nextearn_plans')
        .select('id', { count: 'exact', head: true });

      if ((planCount ?? 0) === 0) {
        await sb.from('nextearn_plans').insert(
          DEFAULT_PLANS.map((p, idx) => ({
            id: p.id,
            title: p.title,
            subtitle_bn: p.subtitleBn,
            image: p.image,
            price: p.price,
            daily_income: p.dailyIncome,
            cycle_days: p.cycleDays,
            total_income: p.totalIncome,
            max_limit: p.maxLimit,
            purchased_count: p.purchasedCount,
            sort_order: idx + 1,
            is_active: true,
          }))
        );
      }

      // Subscribe to Supabase Realtime changes
      if (onExternalChange) {
        const channel = sb
          .channel('nextearn-live-sync')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'nextearn_settings' },
            () => onExternalChange('settings')
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'nextearn_users' },
            (payload) => {
              const uid =
                (payload.new as { uid?: string } | null)?.uid ||
                (payload.old as { uid?: string } | null)?.uid;
              onExternalChange('user', { uid });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'nextearn_plans' },
            () => onExternalChange('plans')
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'nextearn_transactions' },
            (payload) => {
              const uid =
                (payload.new as { user_uid?: string } | null)?.user_uid ||
                (payload.old as { user_uid?: string } | null)?.user_uid;
              onExternalChange('transactions', { uid });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'nextearn_notices' },
            () => onExternalChange('notices')
          )
          .subscribe((status) => {
            this.supabaseRealtimeConnected = status === 'SUBSCRIBED';
          });
        void channel;
      }
    } catch (err) {
      console.error('[Nextearn] Supabase initialization notice:', (err as Error).message);
    }
  }

  /* ── Mapping Helpers for Supabase Rows ─────────────────────── */
  private mapSettingsRow(row: Record<string, unknown> | null): AppSettings {
    if (!row) return { ...DEFAULT_SETTINGS };
    return {
      bkashNumber: String(row.bkash_number ?? DEFAULT_SETTINGS.bkashNumber),
      nagadNumber: String(row.nagad_number ?? DEFAULT_SETTINGS.nagadNumber),
      telegramUrl: String(row.telegram_url ?? DEFAULT_SETTINGS.telegramUrl),
      supportUrl: String(row.support_url ?? DEFAULT_SETTINGS.supportUrl),
      supportHandle: String(row.support_handle ?? DEFAULT_SETTINGS.supportHandle),
      minDeposit: Number(row.min_deposit ?? DEFAULT_SETTINGS.minDeposit),
      minWithdraw: Number(row.min_withdraw ?? DEFAULT_SETTINGS.minWithdraw),
      regBonus: Number(row.reg_bonus ?? DEFAULT_SETTINGS.regBonus),
      latestNotice: String(row.latest_notice ?? DEFAULT_SETTINGS.latestNotice),
    };
  }

  private mapUserRow(row: Record<string, unknown>): StoredUser {
    const isBanned = Boolean(row.is_banned);
    return {
      id: String(row.uid),
      name: String(row.name),
      phone: String(row.phone),
      maskedPhone: String(row.masked_phone),
      countryCode: String(row.country_code || '+880'),
      passwordHash: String(row.password_hash),
      avatar: String(row.avatar || DEFAULT_AVATAR),
      verified: Boolean(row.verified ?? true),
      isBanned,
      status: isBanned ? 'Banned' : 'Active',
      mainBalance: Number(row.main_balance ?? 0),
      profitBalance: Number(row.profit_balance ?? 0),
      bonusBalance: Number(row.bonus_balance ?? 0),
      investedBalance: Number(row.invested_balance ?? 0),
      rechargeBalance: Number(row.recharge_balance ?? 0),
      inviteCode: String(row.invite_code),
      referredByUid: (row.referred_by_uid as string | null) ?? null,
      invitesCount: Number(row.invites_count ?? 0),
      teamEarned: Number(row.team_earned ?? 0),
      teamEarnedToday: Number(row.team_earned_today ?? 0),
    };
  }

  private mapPlanRow(row: Record<string, unknown>): InvestmentPlan {
    return {
      id: String(row.id),
      title: String(row.title),
      subtitleBn: String(row.subtitle_bn || 'দৈনিক আয় দৈনিক উত্তোলন'),
      image: String(row.image || DEFAULT_PLANS[0].image),
      price: Number(row.price),
      dailyIncome: Number(row.daily_income),
      cycleDays: Number(row.cycle_days),
      totalIncome: Number(row.total_income),
      maxLimit: Number(row.max_limit ?? 20),
      purchasedCount: Number(row.purchased_count ?? 0),
      isActive: Boolean(row.is_active ?? true),
    };
  }

  private mapActivePlanRow(row: Record<string, unknown>): ActivePlan {
    const id = String(row.id);
    const daysCompleted = Number(row.days_completed ?? 0);
    const cycleDays = Number(row.cycle_days);
    const createdAt = resolveActivePlanCreatedAt(id, row.created_at);
    const purchaseMs = Date.parse(createdAt);
    const nextCycle = Math.min(cycleDays, daysCompleted + 1);
    const nextClaimAt = new Date(purchaseMs + nextCycle * DAY_MS).toISOString();
    return {
      id,
      userUid: String(row.user_uid),
      planId: String(row.plan_id),
      title: String(row.title),
      image: String(row.image),
      price: Number(row.price),
      dailyIncome: Number(row.daily_income),
      cycleDays,
      daysCompleted,
      totalEarned: Number(row.total_earned ?? 0),
      purchasedAt: String(row.purchased_at),
      lastClaimedAt: (row.last_claimed_at as string | null) ?? null,
      createdAt,
      nextClaimAt,
    };
  }

  private mapTxRow(row: Record<string, unknown>): TransactionRecord {
    return {
      id: String(row.id),
      userUid: String(row.user_uid),
      userPhone: row.user_phone ? String(row.user_phone) : undefined,
      type: row.type as TransactionRecord['type'],
      title: String(row.title),
      method: row.method ? String(row.method) : undefined,
      trxId: row.trx_id ? String(row.trx_id) : undefined,
      accountNumber: row.account_number ? String(row.account_number) : undefined,
      amount: Number(row.amount),
      status: row.status as TransactionRecord['status'],
      timestamp: String(row.timestamp_label),
      isCredit: Boolean(row.is_credit),
    };
  }

  /* ── Sessions ──────────────────────────────────────────────── */
  public async createSession(role: 'user' | 'admin', userUid?: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    const createdAt = new Date().toISOString();

    if (this.isSupabaseEnabled()) {
      await this.getSupabase().from('nextearn_sessions').insert({
        token,
        role,
        user_uid: userUid ?? null,
        created_at: createdAt,
      });
    } else {
      this.localDb.sessions.push({ token, role, userUid, createdAt });
      if (this.localDb.sessions.length > 200) {
        this.localDb.sessions = this.localDb.sessions.slice(-100);
      }
      this.saveLocalDb();
    }
    return token;
  }

  public async getSession(token: string): Promise<SessionRecord | null> {
    if (!token) return null;
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_sessions')
        .select('*')
        .eq('token', token)
        .maybeSingle();
      if (!data) return null;
      return {
        token: String(data.token),
        role: data.role as 'user' | 'admin',
        userUid: data.user_uid ? String(data.user_uid) : undefined,
        createdAt: String(data.created_at),
      };
    }
    return this.localDb.sessions.find((s) => s.token === token) ?? null;
  }

  public async deleteSession(token: string): Promise<void> {
    if (!token) return;
    if (this.isSupabaseEnabled()) {
      await this.getSupabase().from('nextearn_sessions').delete().eq('token', token);
    } else {
      this.localDb.sessions = this.localDb.sessions.filter((s) => s.token !== token);
      this.saveLocalDb();
    }
  }

  /* ── Admin Auth ────────────────────────────────────────────── */
  public async getAdminAuthStatus(): Promise<{ configured: boolean; envConfigured: boolean }> {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      return { configured: true, envConfigured: true };
    }
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_admin_config')
        .select('passcode_hash')
        .eq('id', 1)
        .maybeSingle();
      return { configured: Boolean(data?.passcode_hash), envConfigured: false };
    }
    return { configured: Boolean(this.localDb.adminPasscodeHash), envConfigured: false };
  }

  public async claimAdminPasscode(passcode: string): Promise<{ ok: boolean; error?: string }> {
    const clean = passcode.trim();
    if (clean.length < 4) {
      return { ok: false, error: 'Passcode must be at least 4 characters.' };
    }
    const status = await this.getAdminAuthStatus();
    if (status.configured) {
      return { ok: false, error: 'Admin passcode is already configured.' };
    }
    const hashed = await hashSecret(clean);
    if (this.isSupabaseEnabled()) {
      await this.getSupabase().from('nextearn_admin_config').upsert({
        id: 1,
        passcode_hash: hashed,
        updated_at: new Date().toISOString(),
      });
    } else {
      this.localDb.adminPasscodeHash = hashed;
      this.saveLocalDb();
    }
    return { ok: true };
  }

  public async verifyAdminPasscode(passcode: string): Promise<boolean> {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPass);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_admin_config')
        .select('passcode_hash')
        .eq('id', 1)
        .maybeSingle();
      if (!data?.passcode_hash) return false;
      return verifySecret(passcode, String(data.passcode_hash));
    }
    if (!this.localDb.adminPasscodeHash) return false;
    return verifySecret(passcode, this.localDb.adminPasscodeHash);
  }

  /* ── Public / Settings / Plans / Notices / Messages ────────── */
  public async getSettings(): Promise<AppSettings> {
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      return this.mapSettingsRow(data);
    }
    return { ...this.localDb.settings };
  }

  public async updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    const current = await this.getSettings();
    const next: AppSettings = {
      bkashNumber: String(patch.bkashNumber ?? current.bkashNumber).trim(),
      nagadNumber: String(patch.nagadNumber ?? current.nagadNumber).trim(),
      telegramUrl: String(patch.telegramUrl ?? current.telegramUrl).trim(),
      supportUrl: String(patch.supportUrl ?? current.supportUrl).trim(),
      supportHandle: String(patch.supportHandle ?? current.supportHandle).trim(),
      minDeposit: Math.max(100, Number(patch.minDeposit ?? current.minDeposit)),
      minWithdraw: Math.max(50, Number(patch.minWithdraw ?? current.minWithdraw)),
      regBonus: Math.max(0, Number(patch.regBonus ?? current.regBonus)),
      latestNotice: String(patch.latestNotice ?? current.latestNotice).trim(),
    };

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      await sb.from('nextearn_settings').upsert({
        id: 1,
        bkash_number: next.bkashNumber,
        nagad_number: next.nagadNumber,
        telegram_url: next.telegramUrl,
        support_url: next.supportUrl,
        support_handle: next.supportHandle,
        min_deposit: next.minDeposit,
        min_withdraw: next.minWithdraw,
        reg_bonus: next.regBonus,
        latest_notice: next.latestNotice,
        updated_at: new Date().toISOString(),
      });
      if (patch.latestNotice && patch.latestNotice.trim() !== current.latestNotice) {
        await sb.from('nextearn_notices').insert({
          id: `notice-${Date.now()}`,
          title: 'Admin Announcement',
          message: next.latestNotice,
          date_label: formatNowLabel(),
          unread: true,
        });
      }
    } else {
      if (patch.latestNotice && patch.latestNotice.trim() !== current.latestNotice) {
        this.localDb.notices.unshift({
          id: `notice-${Date.now()}`,
          title: 'Admin Announcement',
          message: next.latestNotice,
          date: formatNowLabel(),
          unread: true,
        });
      }
      this.localDb.settings = next;
      this.saveLocalDb();
    }
    return next;
  }

  public async getPlans(): Promise<InvestmentPlan[]> {
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_plans')
        .select('*')
        .order('sort_order', { ascending: true });
      return (data ?? []).map((r) => this.mapPlanRow(r));
    }
    return this.localDb.plans.map((p) => ({ ...p }));
  }

  public async updatePlan(
    planId: string,
    patch: Partial<InvestmentPlan>
  ): Promise<InvestmentPlan | null> {
    const plans = await this.getPlans();
    const existing = plans.find((p) => p.id === planId);
    if (!existing) return null;

    const cleanTitle = patch.title !== undefined ? String(patch.title).trim() : '';
    const updated: InvestmentPlan = {
      ...existing,
      title: cleanTitle || existing.title,
      price: patch.price !== undefined ? Math.max(100, Number(patch.price)) : existing.price,
      dailyIncome:
        patch.dailyIncome !== undefined
          ? Math.max(1, Number(patch.dailyIncome))
          : existing.dailyIncome,
      cycleDays:
        patch.cycleDays !== undefined
          ? Math.max(1, Math.round(Number(patch.cycleDays)))
          : existing.cycleDays,
      maxLimit:
        patch.maxLimit !== undefined
          ? Math.max(1, Math.round(Number(patch.maxLimit)))
          : existing.maxLimit,
      totalIncome: 0,
    };
    updated.totalIncome =
      patch.totalIncome !== undefined
        ? Number(patch.totalIncome)
        : updated.dailyIncome * updated.cycleDays;

    if (this.isSupabaseEnabled()) {
      const { error } = await this.getSupabase()
        .from('nextearn_plans')
        .update({
          title: updated.title,
          price: updated.price,
          daily_income: updated.dailyIncome,
          cycle_days: updated.cycleDays,
          total_income: updated.totalIncome,
          max_limit: updated.maxLimit,
          updated_at: new Date().toISOString(),
        })
        .eq('id', planId);
      if (error) {
        throw new Error(`Failed to update plan: ${error.message}`);
      }
    } else {
      this.localDb.plans = this.localDb.plans.map((p) => (p.id === planId ? updated : p));
      this.saveLocalDb();
    }
    return updated;
  }

  public async getNotices(): Promise<NoticeItem[]> {
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_notices')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(15);
      return (data ?? []).map((r) => ({
        id: String(r.id),
        title: String(r.title),
        message: String(r.message),
        date: String(r.date_label),
        unread: Boolean(r.unread),
      }));
    }
    return this.localDb.notices.map((n) => ({ ...n }));
  }

  public async getMessages(): Promise<CommunityMessage[]> {
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(50);
      return (data ?? []).map((r) => ({
        id: String(r.id),
        author: String(r.author),
        badge: r.badge ? String(r.badge) : undefined,
        message: String(r.message),
        time: String(r.time_label),
        isOfficial: Boolean(r.is_official),
      }));
    }
    return this.localDb.messages.map((m) => ({ ...m }));
  }

  public async addCommunityMessage(uid: string, text: string): Promise<CommunityMessage | null> {
    const user = await this.getStoredUserByUid(uid);
    if (!user || user.isBanned) return null;
    const msg: CommunityMessageWithUid = {
      id: `msg-${Date.now()}`,
      userUid: uid,
      author: user.name,
      badge: 'Verified',
      message: text.trim().slice(0, 500),
      time: formatNowLabel(),
      isOfficial: false,
    };

    if (this.isSupabaseEnabled()) {
      await this.getSupabase().from('nextearn_messages').insert({
        id: msg.id,
        user_uid: uid,
        author: msg.author,
        badge: msg.badge,
        message: msg.message,
        time_label: msg.time,
        is_official: false,
      });
    } else {
      this.localDb.messages.push(msg);
      this.saveLocalDb();
    }
    return msg;
  }

  /* ── Users ─────────────────────────────────────────────────── */
  private async getStoredUserByUid(uid: string): Promise<StoredUser | null> {
    const cleanUid = uid.trim().toUpperCase();
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_users')
        .select('*')
        .eq('uid', cleanUid)
        .maybeSingle();
      return data ? this.mapUserRow(data) : null;
    }
    return this.localDb.users.find((u) => u.id.toUpperCase() === cleanUid) ?? null;
  }

  private async getStoredUserByPhone(phone: string): Promise<StoredUser | null> {
    const clean = phone.replace(/\D/g, '');
    const withoutCountry =
      clean.startsWith('880') && clean.length >= 12 ? clean.slice(3) : clean;
    const stripped = withoutCountry.replace(/^0+/, '');
    if (this.isSupabaseEnabled()) {
      const candidates = Array.from(
        new Set(
          [
            clean,
            withoutCountry,
            stripped,
            stripped ? `0${stripped}` : '',
            stripped ? `880${stripped}` : '',
          ].filter(Boolean)
        )
      );
      const { data, error } = await this.getSupabase()
        .from('nextearn_users')
        .select('*')
        .in('phone', candidates)
        .limit(1)
        .maybeSingle();
      if (error) {
        console.error('[Nextearn] getStoredUserByPhone error:', error.message);
      }
      return data ? this.mapUserRow(data) : null;
    }
    return (
      this.localDb.users.find(
        (u) => u.phone === clean || u.phone.replace(/^0+/, '') === stripped
      ) ?? null
    );
  }

  private async getStoredUserByInviteCode(code: string): Promise<StoredUser | null> {
    const clean = code.trim();
    if (!clean) return null;
    const upper = clean.toUpperCase();
    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const { data: byInvite } = await sb
        .from('nextearn_users')
        .select('*')
        .eq('invite_code', clean)
        .maybeSingle();
      if (byInvite) return this.mapUserRow(byInvite);

      const { data: byUid } = await sb
        .from('nextearn_users')
        .select('*')
        .eq('uid', upper)
        .maybeSingle();
      return byUid ? this.mapUserRow(byUid) : null;
    }
    return (
      this.localDb.users.find(
        (u) => u.inviteCode === clean || u.id.toUpperCase() === upper
      ) ?? null
    );
  }

  public async registerUser(payload: {
    phone: string;
    countryCode: string;
    password: string;
    name?: string;
    inviteCode?: string;
  }): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
    const cleanPhone = payload.phone.replace(/\D/g, '');
    if (cleanPhone.length < 6) {
      return { ok: false, error: 'Please enter a valid phone number.' };
    }
    if (!payload.password || payload.password.length < 4) {
      return { ok: false, error: 'Password must be at least 4 characters.' };
    }

    const existing = await this.getStoredUserByPhone(cleanPhone);
    if (existing) {
      return { ok: false, error: 'This phone number is already registered. Please log in.' };
    }

    const settings = await this.getSettings();
    const referrer = payload.inviteCode
      ? await this.getStoredUserByInviteCode(payload.inviteCode)
      : null;

    const passwordHash = await hashSecret(payload.password);

    for (let attempt = 0; attempt < 4; attempt++) {
      const uid = `NE${Math.floor(10000 + Math.random() * 89999)}`;
      const inviteCode = String(Math.floor(100000000 + Math.random() * 899999999));

      const newUser: StoredUser = {
        id: uid,
        name: payload.name?.trim() || `Member ${cleanPhone.slice(-4)}`,
        phone: cleanPhone,
        maskedPhone: maskPhone(cleanPhone),
        countryCode: payload.countryCode || '+880',
        passwordHash,
        avatar: DEFAULT_AVATAR,
        verified: true,
        isBanned: false,
        status: 'Active',
        mainBalance: settings.regBonus,
        profitBalance: 0,
        bonusBalance: 0,
        investedBalance: 0,
        rechargeBalance: 0,
        inviteCode,
        referredByUid: referrer ? referrer.id : null,
        invitesCount: 0,
        teamEarned: 0,
        teamEarnedToday: 0,
      };

      const bonusRecord: TransactionRecord = {
        id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
        userUid: uid,
        userPhone: newUser.maskedPhone,
        type: 'bonus',
        title: 'Registration Bonus',
        method: 'System Credit',
        amount: settings.regBonus,
        status: 'Completed',
        timestamp: formatNowLabel(),
        isCredit: true,
      };

      if (this.isSupabaseEnabled()) {
        const sb = this.getSupabase();
        const { error } = await sb.from('nextearn_users').insert({
          uid: newUser.id,
          name: newUser.name,
          phone: newUser.phone,
          masked_phone: newUser.maskedPhone,
          country_code: newUser.countryCode,
          password_hash: newUser.passwordHash,
          avatar: newUser.avatar,
          verified: true,
          is_banned: false,
          main_balance: newUser.mainBalance,
          profit_balance: 0,
          bonus_balance: 0,
          invested_balance: 0,
          recharge_balance: 0,
          invite_code: newUser.inviteCode,
          referred_by_uid: newUser.referredByUid,
          invites_count: 0,
          team_earned: 0,
          team_earned_today: 0,
        });
        if (error) {
          if (error.code === '23505') {
            if (error.message.includes('phone')) {
              return { ok: false, error: 'This phone number is already registered. Please log in.' };
            }
            continue;
          }
          return { ok: false, error: `Registration failed: ${error.message}` };
        }

        await sb.from('nextearn_transactions').insert({
          id: bonusRecord.id,
          user_uid: uid,
          user_phone: newUser.maskedPhone,
          type: 'bonus',
          title: bonusRecord.title,
          method: bonusRecord.method,
          amount: bonusRecord.amount,
          status: 'Completed',
          timestamp_label: bonusRecord.timestamp,
          is_credit: true,
        });

        if (referrer) {
          await sb
            .from('nextearn_users')
            .update({ invites_count: referrer.invitesCount + 1 })
            .eq('uid', referrer.id);
        }

        return { ok: true, user: toPublicUser(newUser) };
      }

      this.localDb.users.unshift(newUser);
      this.localDb.transactions.unshift(bonusRecord);
      if (referrer) {
        referrer.invitesCount += 1;
      }
      this.saveLocalDb();
      return { ok: true, user: toPublicUser(newUser) };
    }

    return { ok: false, error: 'Registration failed. Please try again.' };
  }

  public async loginUser(
    phone: string,
    password: string
  ): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string; banned?: boolean }> {
    const cleanPhone = phone.replace(/\D/g, '');
    const user = await this.getStoredUserByPhone(cleanPhone);
    if (!user) {
      return { ok: false, error: 'Account not found. Please sign up first.' };
    }
    if (user.isBanned) {
      return {
        ok: false,
        banned: true,
        error: 'Your account has been suspended by administration.',
      };
    }
    const valid = await verifySecret(password, user.passwordHash);
    if (!valid) {
      return { ok: false, error: 'Invalid phone number or password.' };
    }
    return { ok: true, user: toPublicUser(user) };
  }

  public async getUserState(uid: string): Promise<{
    user: UserAccount;
    activePlans: ActivePlan[];
    records: TransactionRecord[];
    wallets: BankWallet[];
    plans: InvestmentPlan[];
    settings: AppSettings;
    notices: NoticeItem[];
    messages: CommunityMessage[];
    liveActivity: LiveActivityEntry[];
  } | null> {
    const stored = await this.getStoredUserByUid(uid);
    if (!stored) return null;

    const [plans, settings, notices, messages] = await Promise.all([
      this.getPlans(),
      this.getSettings(),
      this.getNotices(),
      this.getMessages(),
    ]);

    let activePlans: ActivePlan[] = [];
    let records: TransactionRecord[] = [];
    let wallets: BankWallet[] = [];

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const [apRes, txRes, walRes] = await Promise.all([
        sb
          .from('nextearn_active_plans')
          .select('*')
          .eq('user_uid', stored.id)
          .order('created_at', { ascending: false }),
        sb
          .from('nextearn_transactions')
          .select('*')
          .eq('user_uid', stored.id)
          .order('created_at', { ascending: false }),
        sb
          .from('nextearn_wallets')
          .select('*')
          .eq('user_uid', stored.id)
          .order('created_at', { ascending: false }),
      ]);

      activePlans = (apRes.data ?? []).map((r) => this.mapActivePlanRow(r));
      records = (txRes.data ?? []).map((r) => this.mapTxRow(r));
      wallets = (walRes.data ?? []).map((r) => ({
        id: String(r.id),
        provider: r.provider as BankWallet['provider'],
        accountName: String(r.account_name),
        accountNumber: String(r.account_number),
        bankName: r.bank_name ? String(r.bank_name) : undefined,
        addedAt: String(r.added_at),
      }));
    } else {
      activePlans = this.localDb.activePlans
        .filter((a) => a.userUid === stored.id)
        .map((a) => {
          const createdAt = resolveActivePlanCreatedAt(a.id, a.createdAt);
          const purchaseMs = Date.parse(createdAt);
          const nextCycle = Math.min(a.cycleDays, a.daysCompleted + 1);
          return {
            ...a,
            createdAt,
            nextClaimAt: new Date(purchaseMs + nextCycle * DAY_MS).toISOString(),
          };
        });
      records = this.localDb.transactions.filter((t) => t.userUid === stored.id);
      wallets = this.localDb.wallets
        .filter((w) => w.userUid === stored.id)
        .map(({ userUid: _u, ...rest }) => rest);
    }

    // Automatically credit any completed 24-hour cycles since purchase
    if (!stored.isBanned && activePlans.length > 0) {
      const nowMs = Date.now();
      let totalAutoCredit = 0;
      const newRecords: TransactionRecord[] = [];
      const settledPlans: ActivePlan[] = [];

      for (const ap of activePlans) {
        if (ap.daysCompleted >= ap.cycleDays) {
          settledPlans.push(ap);
          continue;
        }
        const purchaseMs = Date.parse(ap.createdAt || '') || nowMs;
        const elapsedCycles = Math.min(
          ap.cycleDays,
          Math.max(0, Math.floor((nowMs - purchaseMs) / DAY_MS))
        );
        if (elapsedCycles <= ap.daysCompleted) {
          settledPlans.push(ap);
          continue;
        }
        const dueDays = elapsedCycles - ap.daysCompleted;
        const creditAmount = Number((ap.dailyIncome * dueDays).toFixed(2));
        const nextTotalEarned = Number((ap.totalEarned + creditAmount).toFixed(2));
        const nowLabel = formatNowLabel();

        let claimedOk = false;
        if (this.isSupabaseEnabled()) {
          const sb = this.getSupabase();
          const { data: claimedRows } = await sb
            .from('nextearn_active_plans')
            .update({
              days_completed: elapsedCycles,
              total_earned: nextTotalEarned,
              last_claimed_at: nowLabel,
            })
            .eq('id', ap.id)
            .eq('days_completed', ap.daysCompleted)
            .select('id');
          claimedOk = Boolean(claimedRows && claimedRows.length > 0);
        } else {
          const localMatch = this.localDb.activePlans.find((item) => item.id === ap.id);
          if (localMatch && localMatch.daysCompleted === ap.daysCompleted) {
            localMatch.daysCompleted = elapsedCycles;
            localMatch.totalEarned = nextTotalEarned;
            localMatch.lastClaimedAt = nowLabel;
            claimedOk = true;
          }
        }

        if (claimedOk) {
          totalAutoCredit = Number((totalAutoCredit + creditAmount).toFixed(2));
          const txRec: TransactionRecord = {
            id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
            userUid: stored.id,
            userPhone: stored.maskedPhone,
            type: 'earning',
            title:
              dueDays > 1
                ? `Daily Profit (${dueDays}d) · ${ap.title}`
                : `Daily Profit · ${ap.title}`,
            method: '24h Auto Settlement',
            amount: creditAmount,
            status: 'Completed',
            timestamp: nowLabel,
            isCredit: true,
          };
          newRecords.push(txRec);

          if (this.isSupabaseEnabled()) {
            await this.getSupabase().from('nextearn_transactions').insert({
              id: txRec.id,
              user_uid: stored.id,
              user_phone: stored.maskedPhone,
              type: 'earning',
              title: txRec.title,
              method: txRec.method,
              amount: txRec.amount,
              status: 'Completed',
              timestamp_label: txRec.timestamp,
              is_credit: true,
            });
          } else {
            this.localDb.transactions.unshift(txRec);
          }

          const nextCycle = Math.min(ap.cycleDays, elapsedCycles + 1);
          settledPlans.push({
            ...ap,
            daysCompleted: elapsedCycles,
            totalEarned: nextTotalEarned,
            lastClaimedAt: nowLabel,
            nextClaimAt: new Date(purchaseMs + nextCycle * DAY_MS).toISOString(),
          });
        } else {
          settledPlans.push(ap);
        }
      }

      if (totalAutoCredit > 0) {
        stored.profitBalance = Number((stored.profitBalance + totalAutoCredit).toFixed(2));
        if (this.isSupabaseEnabled()) {
          await this.getSupabase()
            .from('nextearn_users')
            .update({
              profit_balance: stored.profitBalance,
              updated_at: new Date().toISOString(),
            })
            .eq('uid', stored.id);
        } else {
          this.saveLocalDb();
        }
        activePlans = settledPlans;
        records = [...newRecords, ...records];
      }
    }

    const liveActivity = await this.getRecentLiveActivity();

    return {
      user: toPublicUser(stored),
      activePlans,
      records,
      wallets,
      plans,
      settings,
      notices,
      messages,
      liveActivity,
    };
  }

  public async getRecentLiveActivity(): Promise<LiveActivityEntry[]> {
    let txs: TransactionRecord[] = [];
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_transactions')
        .select('*')
        .in('type', ['deposit', 'withdraw', 'bonus'])
        .order('created_at', { ascending: false })
        .limit(12);
      txs = (data ?? []).map((r) => this.mapTxRow(r));
    } else {
      txs = this.localDb.transactions
        .filter((t) => t.type === 'deposit' || t.type === 'withdraw' || t.type === 'bonus')
        .slice(0, 12);
    }

    return txs.map((r) => ({
      id: `act-${r.id}`,
      userLabel: r.userPhone || '017****144',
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
  }

  /* ── User Transactions ─────────────────────────────────────── */
  public async submitDeposit(
    uid: string,
    amount: number,
    method: 'BKASH' | 'NAGAD',
    trxId: string
  ): Promise<{ ok: true; record: TransactionRecord; activity: LiveActivityEntry } | { ok: false; error: string }> {
    const user = await this.getStoredUserByUid(uid);
    if (!user) return { ok: false, error: 'User not found.' };
    if (user.isBanned) return { ok: false, error: 'Account is suspended.' };

    const settings = await this.getSettings();
    if (!Number.isFinite(amount) || amount < settings.minDeposit) {
      return { ok: false, error: `Minimum deposit is BDT ${settings.minDeposit}.` };
    }
    const cleanTrx = trxId.trim().toUpperCase();
    if (cleanTrx.length < 4) {
      return { ok: false, error: 'Please enter a valid Transaction ID.' };
    }

    if (this.isSupabaseEnabled()) {
      const { data: dupTx } = await this.getSupabase()
        .from('nextearn_transactions')
        .select('id')
        .eq('type', 'deposit')
        .eq('trx_id', cleanTrx)
        .in('status', ['Pending', 'Completed'])
        .limit(1);
      if (dupTx && dupTx.length > 0) {
        return { ok: false, error: 'This Transaction ID has already been submitted.' };
      }
    } else {
      const hasDup = this.localDb.transactions.some(
        (t) =>
          t.type === 'deposit' &&
          (t.trxId || '').toUpperCase() === cleanTrx &&
          (t.status === 'Pending' || t.status === 'Completed')
      );
      if (hasDup) {
        return { ok: false, error: 'This Transaction ID has already been submitted.' };
      }
    }

    const record: TransactionRecord = {
      id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      userUid: user.id,
      userPhone: user.maskedPhone,
      type: 'deposit',
      title: `Recharge via ${method}`,
      method: `${method} · ${cleanTrx}`,
      trxId: cleanTrx,
      amount,
      status: 'Pending',
      timestamp: formatNowLabel(),
      isCredit: true,
    };

    if (this.isSupabaseEnabled()) {
      const { error: txErr } = await this.getSupabase().from('nextearn_transactions').insert({
        id: record.id,
        user_uid: user.id,
        user_phone: user.maskedPhone,
        type: 'deposit',
        title: record.title,
        method: record.method,
        trx_id: cleanTrx,
        amount,
        status: 'Pending',
        timestamp_label: record.timestamp,
        is_credit: true,
      });
      if (txErr) {
        return { ok: false, error: `Deposit could not be saved: ${txErr.message}` };
      }
    } else {
      this.localDb.transactions.unshift(record);
      this.saveLocalDb();
    }

    const activity: LiveActivityEntry = {
      id: `act-${record.id}`,
      userLabel: user.maskedPhone,
      category: 'Deposit',
      detail: `${method} Pending`,
      amount,
      timeAgo: 'Just now',
    };

    return { ok: true, record, activity };
  }

  public async submitWithdraw(
    uid: string,
    amount: number,
    method: string,
    accountNumber: string
  ): Promise<
    | { ok: true; user: UserAccount; record: TransactionRecord; activity: LiveActivityEntry }
    | { ok: false; error: string }
  > {
    const user = await this.getStoredUserByUid(uid);
    if (!user) return { ok: false, error: 'User not found.' };
    if (user.isBanned) return { ok: false, error: 'Account is suspended.' };

    const settings = await this.getSettings();
    if (!Number.isFinite(amount) || amount < settings.minWithdraw) {
      return { ok: false, error: `Minimum withdrawal is BDT ${settings.minWithdraw}.` };
    }
    const cleanAcc = accountNumber.trim();
    if (cleanAcc.length < 6) {
      return { ok: false, error: 'Please enter a valid account number.' };
    }

    const hasDepositedAndBoughtPlan =
      user.rechargeBalance >= settings.minDeposit && user.investedBalance > 0;

    if (!hasDepositedAndBoughtPlan && amount > user.profitBalance) {
      return {
        ok: false,
        error: `Commission / Bonus balance is locked until you deposit (min ৳${settings.minDeposit}) and purchase a package.`,
      };
    }

    const withdrawable = hasDepositedAndBoughtPlan
      ? user.mainBalance + user.profitBalance + user.bonusBalance
      : user.profitBalance;

    if (amount > withdrawable) {
      return { ok: false, error: 'Insufficient withdrawable balance.' };
    }

    let remaining = amount;
    let newProfit = user.profitBalance;
    let newBonus = user.bonusBalance;
    let newMain = user.mainBalance;

    if (newProfit >= remaining) {
      newProfit -= remaining;
      remaining = 0;
    } else {
      remaining -= newProfit;
      newProfit = 0;
    }
    if (remaining > 0) {
      if (newBonus >= remaining) {
        newBonus -= remaining;
        remaining = 0;
      } else {
        remaining -= newBonus;
        newBonus = 0;
      }
    }
    if (remaining > 0) {
      newMain = Math.max(0, newMain - remaining);
    }

    user.mainBalance = Number(newMain.toFixed(2));
    user.profitBalance = Number(newProfit.toFixed(2));
    user.bonusBalance = Number(newBonus.toFixed(2));

    const record: TransactionRecord = {
      id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      userUid: user.id,
      userPhone: user.maskedPhone,
      type: 'withdraw',
      title: `Withdraw to ${method}`,
      method: cleanAcc,
      accountNumber: cleanAcc,
      amount,
      status: 'Pending',
      timestamp: formatNowLabel(),
      isCredit: false,
    };

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const { error: userErr } = await sb
        .from('nextearn_users')
        .update({
          main_balance: user.mainBalance,
          profit_balance: user.profitBalance,
          bonus_balance: user.bonusBalance,
          updated_at: new Date().toISOString(),
        })
        .eq('uid', user.id);
      if (userErr) {
        return { ok: false, error: `Unable to deduct balance: ${userErr.message}` };
      }

      const { error: txErr } = await sb.from('nextearn_transactions').insert({
        id: record.id,
        user_uid: user.id,
        user_phone: user.maskedPhone,
        type: 'withdraw',
        title: record.title,
        method: record.method,
        account_number: cleanAcc,
        amount,
        status: 'Pending',
        timestamp_label: record.timestamp,
        is_credit: false,
      });
      if (txErr) {
        return { ok: false, error: `Unable to submit withdrawal: ${txErr.message}` };
      }
    } else {
      this.saveLocalDb();
      this.localDb.transactions.unshift(record);
      this.saveLocalDb();
    }

    const activity: LiveActivityEntry = {
      id: `act-${record.id}`,
      userLabel: user.maskedPhone,
      category: 'Withdraw',
      detail: `${method} Payout`,
      amount,
      timeAgo: 'Just now',
    };

    return { ok: true, user: toPublicUser(user), record, activity };
  }

  public async buyPlan(
    uid: string,
    planId: string
  ): Promise<
    | {
        ok: true;
        user: UserAccount;
        activePlan: ActivePlan;
        record: TransactionRecord;
        referrerUpdates: { uid: string; activity: LiveActivityEntry }[];
      }
    | { ok: false; error: string }
  > {
    const user = await this.getStoredUserByUid(uid);
    if (!user) return { ok: false, error: 'User not found.' };
    if (user.isBanned) return { ok: false, error: 'Account is suspended.' };

    const plans = await this.getPlans();
    const plan = plans.find((p) => p.id === planId);
    if (!plan || !plan.isActive) return { ok: false, error: 'Plan not found.' };

    if (user.mainBalance < plan.price) {
      return {
        ok: false,
        error: `Insufficient Main Balance. You need BDT ${(plan.price - user.mainBalance).toFixed(2)} more.`,
      };
    }

    const prevMain = user.mainBalance;
    const prevInvested = user.investedBalance;
    const prevPurchasedCount = plan.purchasedCount;
    user.mainBalance = Number((user.mainBalance - plan.price).toFixed(2));
    user.investedBalance = Number((user.investedBalance + plan.price).toFixed(2));
    plan.purchasedCount += 1;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const activePlan: ActivePlan = {
      id: `AP-${nowMs}-${Math.floor(100 + Math.random() * 899)}`,
      userUid: user.id,
      planId: plan.id,
      title: plan.title,
      image: plan.image,
      price: plan.price,
      dailyIncome: plan.dailyIncome,
      cycleDays: plan.cycleDays,
      daysCompleted: 0,
      totalEarned: 0,
      purchasedAt: new Date(nowMs).toLocaleDateString(),
      lastClaimedAt: null,
      createdAt: nowIso,
      nextClaimAt: new Date(nowMs + DAY_MS).toISOString(),
    };

    const planTx: TransactionRecord = {
      id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      userUid: user.id,
      userPhone: user.maskedPhone,
      type: 'plan',
      title: `Purchased ${plan.title}`,
      method: 'Main Balance',
      amount: plan.price,
      status: 'Completed',
      timestamp: formatNowLabel(),
      isCredit: false,
    };

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const { data: debitedRows, error: debitErr } = await sb
        .from('nextearn_users')
        .update({
          main_balance: user.mainBalance,
          invested_balance: user.investedBalance,
          updated_at: nowIso,
        })
        .eq('uid', user.id)
        .gte('main_balance', plan.price)
        .select('uid');
      if (debitErr) {
        return { ok: false, error: `Purchase failed: ${debitErr.message}` };
      }
      if (!debitedRows || debitedRows.length === 0) {
        return { ok: false, error: 'Insufficient Main Balance or concurrent purchase detected.' };
      }

      const { error: apErr } = await sb.from('nextearn_active_plans').insert({
        id: activePlan.id,
        user_uid: user.id,
        plan_id: activePlan.planId,
        title: activePlan.title,
        image: activePlan.image,
        price: activePlan.price,
        daily_income: activePlan.dailyIncome,
        cycle_days: activePlan.cycleDays,
        days_completed: 0,
        total_earned: 0,
        purchased_at: activePlan.purchasedAt,
        last_claimed_at: null,
        created_at: nowIso,
      });
      if (apErr) {
        await sb
          .from('nextearn_users')
          .update({
            main_balance: prevMain,
            invested_balance: prevInvested,
            updated_at: new Date().toISOString(),
          })
          .eq('uid', user.id);
        return { ok: false, error: `Failed to activate plan: ${apErr.message}` };
      }

      await sb
        .from('nextearn_plans')
        .update({ purchased_count: prevPurchasedCount + 1 })
        .eq('id', plan.id);

      await sb.from('nextearn_transactions').insert({
        id: planTx.id,
        user_uid: user.id,
        user_phone: user.maskedPhone,
        type: 'plan',
        title: planTx.title,
        method: planTx.method,
        amount: planTx.amount,
        status: 'Completed',
        timestamp_label: planTx.timestamp,
        is_credit: false,
      });
    } else {
      this.localDb.plans = this.localDb.plans.map((p) =>
        p.id === plan.id ? { ...p, purchasedCount: plan.purchasedCount } : p
      );
      this.localDb.activePlans.unshift(activePlan);
      this.localDb.transactions.unshift(planTx);
      this.saveLocalDb();
    }

    // 3-Level Referral Commission Credit (21% L1, 3% L2, 1% L3) immediately when package is purchased
    const referrerUpdates: { uid: string; activity: LiveActivityEntry }[] = [];
    if (plan.price > 0) {
      const tiers = [
        { level: 1, rate: COMMISSION_RATES.level1, label: 'Level 1 (21%)' },
        { level: 2, rate: COMMISSION_RATES.level2, label: 'Level 2 (3%)' },
        { level: 3, rate: COMMISSION_RATES.level3, label: 'Level 3 (1%)' },
      ];
      const visitedUids = new Set<string>([user.id]);
      let currentRefUid = user.referredByUid ?? null;

      for (const tier of tiers) {
        if (!currentRefUid || visitedUids.has(currentRefUid)) break;
        visitedUids.add(currentRefUid);
        const refUser = await this.getStoredUserByUid(currentRefUid);
        if (!refUser) break;

        const commission = Number((plan.price * tier.rate).toFixed(2));
        if (commission > 0 && !refUser.isBanned) {
          refUser.bonusBalance = Number((refUser.bonusBalance + commission).toFixed(2));
          refUser.teamEarned = Number((refUser.teamEarned + commission).toFixed(2));
          refUser.teamEarnedToday = Number((refUser.teamEarnedToday + commission).toFixed(2));

          const commTx: TransactionRecord = {
            id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
            userUid: refUser.id,
            userPhone: refUser.maskedPhone,
            type: 'bonus',
            title: `Team Commission · ${tier.label}`,
            method: `${plan.title} (${user.maskedPhone})`,
            amount: commission,
            status: 'Completed',
            timestamp: formatNowLabel(),
            isCredit: true,
          };

          if (this.isSupabaseEnabled()) {
            const sb = this.getSupabase();
            await sb
              .from('nextearn_users')
              .update({
                bonus_balance: refUser.bonusBalance,
                team_earned: refUser.teamEarned,
                team_earned_today: refUser.teamEarnedToday,
                updated_at: new Date().toISOString(),
              })
              .eq('uid', refUser.id);
            await sb.from('nextearn_transactions').insert({
              id: commTx.id,
              user_uid: refUser.id,
              user_phone: refUser.maskedPhone,
              type: 'bonus',
              title: commTx.title,
              method: commTx.method,
              amount: commTx.amount,
              status: 'Completed',
              timestamp_label: commTx.timestamp,
              is_credit: true,
            });
          } else {
            this.localDb.transactions.unshift(commTx);
            this.saveLocalDb();
          }

          referrerUpdates.push({
            uid: refUser.id,
            activity: {
              id: `act-${commTx.id}`,
              userLabel: refUser.maskedPhone,
              category: 'Team Commission',
              detail: tier.label,
              amount: commission,
              timeAgo: 'Just now',
            },
          });
        }
        currentRefUid = refUser.referredByUid ?? null;
      }
    }

    return {
      ok: true,
      user: toPublicUser(user),
      activePlan,
      record: planTx,
      referrerUpdates,
    };
  }

  public async claimDailyProfit(
    uid: string,
    activePlanId: string
  ): Promise<{ ok: true; user: UserAccount; record: TransactionRecord } | { ok: false; error: string }> {
    const user = await this.getStoredUserByUid(uid);
    if (!user || user.isBanned) return { ok: false, error: 'Account unavailable.' };

    let target: ActivePlan | undefined;
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_active_plans')
        .select('*')
        .eq('id', activePlanId)
        .eq('user_uid', user.id)
        .maybeSingle();
      if (data) target = this.mapActivePlanRow(data);
    } else {
      target = this.localDb.activePlans.find(
        (a) => a.id === activePlanId && a.userUid === user.id
      );
    }

    if (!target) return { ok: false, error: 'Active plan not found.' };
    if (target.daysCompleted >= target.cycleDays) {
      return { ok: false, error: 'Plan cycle is already complete.' };
    }

    const nowMs = Date.now();
    const createdAt = resolveActivePlanCreatedAt(target.id, target.createdAt);
    const purchaseMs = Date.parse(createdAt) || nowMs;
    const elapsedCycles = Math.min(
      target.cycleDays,
      Math.max(0, Math.floor((nowMs - purchaseMs) / DAY_MS))
    );
    if (elapsedCycles <= target.daysCompleted) {
      return {
        ok: false,
        error: 'Daily income unlocks automatically every 24 hours after purchase.',
      };
    }

    const dueDays = elapsedCycles - target.daysCompleted;
    const creditAmount = Number((target.dailyIncome * dueDays).toFixed(2));
    const prevDaysCompleted = target.daysCompleted;
    const nowLabel = formatNowLabel();

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const nextTotalEarned = Number((target.totalEarned + creditAmount).toFixed(2));
      const { data: claimedRows } = await sb
        .from('nextearn_active_plans')
        .update({
          days_completed: elapsedCycles,
          total_earned: nextTotalEarned,
          last_claimed_at: nowLabel,
        })
        .eq('id', target.id)
        .eq('days_completed', prevDaysCompleted)
        .select('id');

      if (!claimedRows || claimedRows.length === 0) {
        return { ok: false, error: 'Daily income already settled for this 24h cycle.' };
      }

      user.profitBalance = Number((user.profitBalance + creditAmount).toFixed(2));
      target.daysCompleted = elapsedCycles;
      target.totalEarned = nextTotalEarned;
      target.lastClaimedAt = nowLabel;
    } else {
      user.profitBalance = Number((user.profitBalance + creditAmount).toFixed(2));
      target.daysCompleted = elapsedCycles;
      target.totalEarned = Number((target.totalEarned + creditAmount).toFixed(2));
      target.lastClaimedAt = nowLabel;
    }

    const record: TransactionRecord = {
      id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      userUid: user.id,
      userPhone: user.maskedPhone,
      type: 'earning',
      title:
        dueDays > 1
          ? `Daily Profit (${dueDays}d) · ${target.title}`
          : `Daily Profit · ${target.title}`,
      method: '24h Auto Settlement',
      amount: creditAmount,
      status: 'Completed',
      timestamp: nowLabel,
      isCredit: true,
    };

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      await sb
        .from('nextearn_users')
        .update({ profit_balance: user.profitBalance, updated_at: new Date().toISOString() })
        .eq('uid', user.id);
      await sb.from('nextearn_transactions').insert({
        id: record.id,
        user_uid: user.id,
        user_phone: user.maskedPhone,
        type: 'earning',
        title: record.title,
        method: record.method,
        amount: record.amount,
        status: 'Completed',
        timestamp_label: record.timestamp,
        is_credit: true,
      });
    } else {
      this.localDb.transactions.unshift(record);
      this.saveLocalDb();
    }

    return { ok: true, user: toPublicUser(user), record };
  }

  public async addWallet(
    uid: string,
    wallet: Omit<BankWallet, 'id' | 'addedAt'>
  ): Promise<BankWallet> {
    const newWallet: BankWalletWithUid = {
      ...wallet,
      id: `WAL-${Date.now()}`,
      userUid: uid,
      addedAt: 'Just now',
    };
    if (this.isSupabaseEnabled()) {
      await this.getSupabase().from('nextearn_wallets').insert({
        id: newWallet.id,
        user_uid: uid,
        provider: newWallet.provider,
        account_name: newWallet.accountName,
        account_number: newWallet.accountNumber,
        bank_name: newWallet.bankName ?? null,
        added_at: newWallet.addedAt,
      });
    } else {
      this.localDb.wallets.unshift(newWallet);
      this.saveLocalDb();
    }
    const { userUid: _u, ...pub } = newWallet;
    return pub;
  }

  public async deleteWallet(uid: string, walletId: string): Promise<void> {
    if (this.isSupabaseEnabled()) {
      await this.getSupabase()
        .from('nextearn_wallets')
        .delete()
        .eq('id', walletId)
        .eq('user_uid', uid);
    } else {
      this.localDb.wallets = this.localDb.wallets.filter(
        (w) => !(w.id === walletId && w.userUid === uid)
      );
      this.saveLocalDb();
    }
  }

  /* ── Gift Codes Operations ──────────────────────────────────── */
  private async hasGiftCodeTable(): Promise<boolean> {
    if (!this.isSupabaseEnabled()) return false;
    const { error } = await this.getSupabase()
      .from('nextearn_gift_codes')
      .select('id')
      .limit(1);
    return !error;
  }

  private async readFallbackGiftCodes(): Promise<GiftCodeItem[]> {
    if (!this.isSupabaseEnabled()) {
      return this.localDb.giftCodes ?? [];
    }
    const { data } = await this.getSupabase()
      .from('nextearn_admin_config')
      .select('passcode_hash')
      .eq('id', 2)
      .maybeSingle();
    if (!data?.passcode_hash) return [];
    try {
      const parsed = JSON.parse(String(data.passcode_hash));
      return Array.isArray(parsed) ? (parsed as GiftCodeItem[]) : [];
    } catch {
      return [];
    }
  }

  private async writeFallbackGiftCodes(list: GiftCodeItem[]): Promise<string | null> {
    if (!this.isSupabaseEnabled()) {
      this.localDb.giftCodes = list;
      this.saveLocalDb();
      return null;
    }
    const { error } = await this.getSupabase().from('nextearn_admin_config').upsert({
      id: 2,
      passcode_hash: JSON.stringify(list),
      updated_at: new Date().toISOString(),
    });
    return error ? error.message : null;
  }

  public async getGiftCodes(): Promise<GiftCodeItem[]> {
    if (await this.hasGiftCodeTable()) {
      const { data } = await this.getSupabase()
        .from('nextearn_gift_codes')
        .select('*')
        .order('created_at', { ascending: false });
      return (data ?? []).map((r) => ({
        id: String(r.id),
        code: String(r.code),
        amount: Number(r.amount),
        maxLimit: Number(r.max_limit ?? 1),
        claimedCount: Number(r.claimed_count ?? 0),
        isActive: Boolean(r.is_active ?? true),
        createdAt: String(r.created_at),
      }));
    }
    return this.readFallbackGiftCodes();
  }

  public async createGiftCode(payload: {
    code: string;
    amount: number;
    maxLimit: number;
  }): Promise<{ ok: true; giftCode: GiftCodeItem } | { ok: false; error: string }> {
    const cleanCode = payload.code.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanCode.length < 3 || cleanCode.length > 32) {
      return { ok: false, error: 'Gift code must be 3–32 characters.' };
    }
    const amount = Number(payload.amount);
    const maxLimit = Math.round(Number(payload.maxLimit));
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'Gift amount must be greater than 0.' };
    }
    if (!Number.isFinite(maxLimit) || maxLimit < 1) {
      return { ok: false, error: 'Claim limit must be at least 1.' };
    }

    const nowIso = new Date().toISOString();
    const item: GiftCodeItem = {
      id: `GIFT-${Date.now()}`,
      code: cleanCode,
      amount: Number(amount.toFixed(2)),
      maxLimit,
      claimedCount: 0,
      claimedBy: [],
      isActive: true,
      createdAt: nowIso,
    };

    if (await this.hasGiftCodeTable()) {
      const { error } = await this.getSupabase().from('nextearn_gift_codes').insert({
        id: item.id,
        code: item.code,
        amount: item.amount,
        max_limit: item.maxLimit,
        claimed_count: 0,
        is_active: true,
        created_at: nowIso,
      });
      if (error) {
        if (error.code === '23505') {
          return { ok: false, error: 'This gift code already exists.' };
        }
        return { ok: false, error: `Failed to save gift code: ${error.message}` };
      }
      return { ok: true, giftCode: item };
    }

    const list = await this.readFallbackGiftCodes();
    if (list.some((g) => g.code.toUpperCase() === cleanCode)) {
      return { ok: false, error: 'This gift code already exists.' };
    }
    const errMsg = await this.writeFallbackGiftCodes([item, ...list]);
    if (errMsg) {
      return { ok: false, error: `Failed to save gift code: ${errMsg}` };
    }
    return { ok: true, giftCode: item };
  }

  public async deleteGiftCode(id: string): Promise<{ ok: boolean; error?: string }> {
    if (await this.hasGiftCodeTable()) {
      const { error } = await this.getSupabase().from('nextearn_gift_codes').delete().eq('id', id);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }
    const list = await this.readFallbackGiftCodes();
    const errMsg = await this.writeFallbackGiftCodes(list.filter((g) => g.id !== id));
    if (errMsg) return { ok: false, error: errMsg };
    return { ok: true };
  }

  public async redeemGiftCode(
    uid: string,
    rawCode: string
  ): Promise<{ ok: true; amount: number; record: TransactionRecord } | { ok: false; error: string }> {
    const user = await this.getStoredUserByUid(uid);
    if (!user) return { ok: false, error: 'User not found.' };
    if (user.isBanned) return { ok: false, error: 'Account is suspended.' };

    const cleanCode = rawCode.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanCode.length < 3) {
      return { ok: false, error: 'Please enter a valid gift code.' };
    }

    if (this.isSupabaseEnabled()) {
      const { data: priorTx } = await this.getSupabase()
        .from('nextearn_transactions')
        .select('id')
        .eq('user_uid', user.id)
        .eq('type', 'bonus')
        .eq('trx_id', cleanCode)
        .limit(1);
      if (priorTx && priorTx.length > 0) {
        return { ok: false, error: 'You have already claimed this gift code.' };
      }
    } else {
      const already = this.localDb.transactions.some(
        (t) => t.userUid === user.id && t.type === 'bonus' && t.trxId === cleanCode
      );
      if (already) {
        return { ok: false, error: 'You have already claimed this gift code.' };
      }
    }

    let giftAmount = 0;

    if (await this.hasGiftCodeTable()) {
      const sb = this.getSupabase();
      const { data: row } = await sb
        .from('nextearn_gift_codes')
        .select('*')
        .eq('code', cleanCode)
        .maybeSingle();
      if (!row || !row.is_active) {
        return { ok: false, error: 'Invalid or expired gift code.' };
      }
      const claimedCount = Number(row.claimed_count ?? 0);
      const maxLimit = Number(row.max_limit ?? 1);
      if (claimedCount >= maxLimit) {
        return { ok: false, error: 'Gift code claim limit has been reached.' };
      }
      const { error: claimErr } = await sb.from('nextearn_gift_claims').insert({
        id: `GCL-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
        code_id: String(row.id),
        user_uid: user.id,
        amount: Number(row.amount),
      });
      if (claimErr) {
        if (claimErr.code === '23505') {
          return { ok: false, error: 'You have already claimed this gift code.' };
        }
        return { ok: false, error: `Could not claim gift code: ${claimErr.message}` };
      }
      const { data: updatedRows, error: updErr } = await sb
        .from('nextearn_gift_codes')
        .update({ claimed_count: claimedCount + 1 })
        .eq('id', String(row.id))
        .lt('claimed_count', maxLimit)
        .select('id');
      if (updErr || !updatedRows || updatedRows.length === 0) {
        await sb
          .from('nextearn_gift_claims')
          .delete()
          .eq('code_id', String(row.id))
          .eq('user_uid', user.id);
        return { ok: false, error: 'Gift code claim limit has been reached.' };
      }
      giftAmount = Number(row.amount);
    } else {
      const list = await this.readFallbackGiftCodes();
      const idx = list.findIndex(
        (g) => g.code.toUpperCase() === cleanCode && g.isActive
      );
      if (idx === -1) {
        return { ok: false, error: 'Invalid or expired gift code.' };
      }
      const target = list[idx];
      const claimedBy = Array.isArray(target.claimedBy) ? target.claimedBy : [];
      if (claimedBy.includes(user.id)) {
        return { ok: false, error: 'You have already claimed this gift code.' };
      }
      if (target.claimedCount >= target.maxLimit) {
        return { ok: false, error: 'Gift code claim limit has been reached.' };
      }
      giftAmount = Number(target.amount);
      list[idx] = {
        ...target,
        claimedCount: target.claimedCount + 1,
        claimedBy: [...claimedBy, user.id],
      };
      const errMsg = await this.writeFallbackGiftCodes(list);
      if (errMsg) {
        return { ok: false, error: `Failed to redeem gift code: ${errMsg}` };
      }
    }

    user.bonusBalance = Number((user.bonusBalance + giftAmount).toFixed(2));
    const record: TransactionRecord = {
      id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      userUid: user.id,
      userPhone: user.maskedPhone,
      type: 'bonus',
      title: `Gift Code · ${cleanCode}`,
      method: 'Gift Code',
      trxId: cleanCode,
      amount: giftAmount,
      status: 'Completed',
      timestamp: formatNowLabel(),
      isCredit: true,
    };

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const { error: userErr } = await sb
        .from('nextearn_users')
        .update({
          bonus_balance: user.bonusBalance,
          updated_at: new Date().toISOString(),
        })
        .eq('uid', user.id);
      if (userErr) {
        return { ok: false, error: `Failed to credit gift bonus: ${userErr.message}` };
      }
      await sb.from('nextearn_transactions').insert({
        id: record.id,
        user_uid: user.id,
        user_phone: user.maskedPhone,
        type: 'bonus',
        title: record.title,
        method: record.method,
        trx_id: cleanCode,
        amount: record.amount,
        status: 'Completed',
        timestamp_label: record.timestamp,
        is_credit: true,
      });
    } else {
      this.localDb.transactions.unshift(record);
      this.saveLocalDb();
    }

    return { ok: true, amount: giftAmount, record };
  }

  /* ── Admin Panel Operations ────────────────────────────────── */
  public async getAdminDashboard(searchQuery = ''): Promise<{
    stats: AdminStats;
    users: UserAccount[];
    transactions: TransactionRecord[];
    plans: InvestmentPlan[];
    settings: AppSettings;
    notices: NoticeItem[];
    activePlansByUser: Record<string, number>;
    giftCodes: GiftCodeItem[];
  }> {
    const q = searchQuery.trim().toLowerCase();
    let users: StoredUser[] = [];
    let transactions: TransactionRecord[] = [];
    let activePlans: ActivePlan[] = [];
    let completedDeposits: { user_uid?: string; amount: number }[] = [];

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const [uRes, tRes, depAllRes, apRes] = await Promise.all([
        sb.from('nextearn_users').select('*').order('created_at', { ascending: false }),
        sb.from('nextearn_transactions').select('*').order('created_at', { ascending: false }).limit(120),
        sb
          .from('nextearn_transactions')
          .select('user_uid, amount')
          .eq('type', 'deposit')
          .eq('status', 'Completed'),
        sb.from('nextearn_active_plans').select('*'),
      ]);
      users = (uRes.data ?? []).map((r) => this.mapUserRow(r));
      transactions = (tRes.data ?? []).map((r) => this.mapTxRow(r));
      completedDeposits = (depAllRes.data ?? []).map((r) => ({
        user_uid: r.user_uid ? String(r.user_uid) : undefined,
        amount: Number(r.amount ?? 0),
      }));
      activePlans = (apRes.data ?? []).map((r) => this.mapActivePlanRow(r));
    } else {
      users = this.localDb.users;
      transactions = this.localDb.transactions;
      completedDeposits = transactions
        .filter((t) => t.type === 'deposit' && t.status === 'Completed')
        .map((t) => ({ user_uid: t.userUid, amount: t.amount }));
      activePlans = this.localDb.activePlans;
    }

    const activePlansByUser: Record<string, number> = {};
    for (const ap of activePlans) {
      if (ap.userUid) {
        activePlansByUser[ap.userUid] = (activePlansByUser[ap.userUid] || 0) + 1;
      }
    }

    const filteredUsers = q
      ? users.filter(
          (u) =>
            u.id.toLowerCase().includes(q) ||
            u.phone.toLowerCase().includes(q) ||
            u.name.toLowerCase().includes(q)
        )
      : users;

    const [plans, settings, notices, giftCodes] = await Promise.all([
      this.getPlans(),
      this.getSettings(),
      this.getNotices(),
      this.getGiftCodes(),
    ]);

    const totalDepositsApproved = completedDeposits.reduce(
      (sum, row) => sum + Number(row.amount ?? 0),
      0
    );
    const totalDepositsApprovedCount = completedDeposits.length;
    const rechargedUserSet = new Set<string>();
    for (const u of users) {
      if (u.rechargeBalance > 0) rechargedUserSet.add(u.id);
    }
    for (const row of completedDeposits) {
      if (row.user_uid) rechargedUserSet.add(row.user_uid);
    }

    const stats: AdminStats = {
      totalUsers: users.length,
      bannedUsers: users.filter((u) => u.isBanned).length,
      totalPackagesBought: activePlans.length,
      totalInvestedVolume: users.reduce((sum, u) => sum + u.investedBalance, 0),
      pendingDeposits: transactions.filter(
        (t) => t.type === 'deposit' && t.status === 'Pending'
      ).length,
      pendingWithdrawals: transactions.filter(
        (t) => t.type === 'withdraw' && t.status === 'Pending'
      ).length,
      totalDepositsApproved,
      totalDepositsApprovedCount,
      totalRechargedUsers: rechargedUserSet.size,
      totalWithdrawalsApproved: transactions
        .filter((t) => t.type === 'withdraw' && t.status === 'Completed')
        .reduce((sum, t) => sum + t.amount, 0),
      storageMode: this.isSupabaseEnabled() ? 'supabase' : 'local',
      supabaseRealtimeConnected: this.supabaseRealtimeConnected,
    };

    return {
      stats,
      users: filteredUsers.map(toPublicUser),
      transactions,
      plans,
      settings,
      notices,
      activePlansByUser,
      giftCodes,
    };
  }

  public async adjustUserBalance(
    uid: string,
    wallet: 'main' | 'profit' | 'bonus',
    operation: 'add' | 'deduct',
    amount: number,
    note?: string
  ): Promise<{ ok: true; user: UserAccount; record: TransactionRecord } | { ok: false; error: string }> {
    const user = await this.getStoredUserByUid(uid);
    if (!user) return { ok: false, error: `User UID "${uid}" not found.` };
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'Amount must be greater than 0.' };
    }

    const delta = operation === 'add' ? amount : -amount;
    if (wallet === 'main') {
      user.mainBalance = Math.max(0, Number((user.mainBalance + delta).toFixed(2)));
    } else if (wallet === 'profit') {
      user.profitBalance = Math.max(0, Number((user.profitBalance + delta).toFixed(2)));
    } else {
      user.bonusBalance = Math.max(0, Number((user.bonusBalance + delta).toFixed(2)));
    }

    const record: TransactionRecord = {
      id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
      userUid: user.id,
      userPhone: user.maskedPhone,
      type: operation === 'add' ? 'bonus' : 'withdraw',
      title:
        note?.trim() ||
        `Admin ${operation === 'add' ? 'Credit' : 'Deduction'} (${wallet})`,
      method: `Admin Adjustment`,
      amount,
      status: 'Completed',
      timestamp: formatNowLabel(),
      isCredit: operation === 'add',
    };

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const { error: balErr } = await sb
        .from('nextearn_users')
        .update({
          main_balance: user.mainBalance,
          profit_balance: user.profitBalance,
          bonus_balance: user.bonusBalance,
          updated_at: new Date().toISOString(),
        })
        .eq('uid', user.id);
      if (balErr) {
        return { ok: false, error: `Failed to update balance: ${balErr.message}` };
      }

      await sb.from('nextearn_transactions').insert({
        id: record.id,
        user_uid: user.id,
        user_phone: user.maskedPhone,
        type: record.type,
        title: record.title,
        method: record.method,
        amount: record.amount,
        status: 'Completed',
        timestamp_label: record.timestamp,
        is_credit: record.isCredit,
      });
    } else {
      this.localDb.transactions.unshift(record);
      this.saveLocalDb();
    }

    return { ok: true, user: toPublicUser(user), record };
  }

  public async setUserBan(
    uid: string,
    isBanned: boolean
  ): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
    const user = await this.getStoredUserByUid(uid);
    if (!user) return { ok: false, error: `User UID "${uid}" not found.` };

    user.isBanned = isBanned;
    user.status = isBanned ? 'Banned' : 'Active';

    if (this.isSupabaseEnabled()) {
      const { error: banErr } = await this.getSupabase()
        .from('nextearn_users')
        .update({ is_banned: isBanned, updated_at: new Date().toISOString() })
        .eq('uid', user.id);
      if (banErr) {
        return { ok: false, error: `Failed to update status: ${banErr.message}` };
      }
    } else {
      this.saveLocalDb();
    }

    return { ok: true, user: toPublicUser(user) };
  }

  public async processTransaction(
    txId: string,
    action: 'approve' | 'reject'
  ): Promise<
    | { ok: true; record: TransactionRecord; user: UserAccount | null; activity?: LiveActivityEntry }
    | { ok: false; error: string }
  > {
    let tx: TransactionRecord | undefined;
    if (this.isSupabaseEnabled()) {
      const { data } = await this.getSupabase()
        .from('nextearn_transactions')
        .select('*')
        .eq('id', txId)
        .maybeSingle();
      if (data) tx = this.mapTxRow(data);
    } else {
      tx = this.localDb.transactions.find((t) => t.id === txId);
    }

    if (!tx) return { ok: false, error: 'Transaction not found.' };
    if (tx.status !== 'Pending') {
      return { ok: false, error: `Transaction is already ${tx.status}.` };
    }

    const user = tx.userUid ? await this.getStoredUserByUid(tx.userUid) : null;
    tx.status = action === 'approve' ? 'Completed' : 'Rejected';

    let activity: LiveActivityEntry | undefined;

    if (tx.type === 'deposit' && action === 'approve' && user) {
      user.mainBalance = Number((user.mainBalance + tx.amount).toFixed(2));
      user.rechargeBalance = Number((user.rechargeBalance + tx.amount).toFixed(2));
      activity = {
        id: `act-${tx.id}-done`,
        userLabel: user.maskedPhone,
        category: 'Deposit',
        detail: `${tx.method || 'Deposit'} Approved`,
        amount: tx.amount,
        timeAgo: 'Just now',
      };
    } else if (tx.type === 'withdraw' && action === 'reject' && user) {
      const settings = await this.getSettings();
      const unlocked =
        user.rechargeBalance >= settings.minDeposit && user.investedBalance > 0;
      if (unlocked) {
        user.mainBalance = Number((user.mainBalance + tx.amount).toFixed(2));
      } else {
        user.profitBalance = Number((user.profitBalance + tx.amount).toFixed(2));
      }
    } else if (tx.type === 'withdraw' && action === 'approve' && user) {
      activity = {
        id: `act-${tx.id}-done`,
        userLabel: user.maskedPhone,
        category: 'Withdraw',
        detail: `${tx.title} Paid`,
        amount: tx.amount,
        timeAgo: 'Just now',
      };
    }

    if (this.isSupabaseEnabled()) {
      const sb = this.getSupabase();
      const { data: updatedTxRows, error: txUpdateErr } = await sb
        .from('nextearn_transactions')
        .update({ status: tx.status })
        .eq('id', tx.id)
        .eq('status', 'Pending')
        .select('id');
      if (txUpdateErr) {
        return { ok: false, error: `Transaction update failed: ${txUpdateErr.message}` };
      }
      if (!updatedTxRows || updatedTxRows.length === 0) {
        return { ok: false, error: 'Transaction was already processed.' };
      }
      if (user) {
        const { error: userUpdateErr } = await sb
          .from('nextearn_users')
          .update({
            main_balance: user.mainBalance,
            profit_balance: user.profitBalance,
            recharge_balance: user.rechargeBalance,
            updated_at: new Date().toISOString(),
          })
          .eq('uid', user.id);
        if (userUpdateErr) {
          return { ok: false, error: `Balance credit failed: ${userUpdateErr.message}` };
        }
      }
    } else {
      this.saveLocalDb();
    }

    return {
      ok: true,
      record: tx,
      user: user ? toPublicUser(user) : null,
      activity,
    };
  }
}

export const store = new NextearnStore();
