import { createClient, SupabaseClient } from '@supabase/supabase-js';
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
import {
  constantTimeEqualStrings,
  hashSecretWeb,
  randomHex,
  verifyPbkdf2Secret,
} from './webCrypto';

export interface WorkerSupabaseEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ADMIN_PASSCODE?: string;
  [key: string]: unknown;
}

function cleanEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

function pickEnvVar(
  env: WorkerSupabaseEnv,
  candidates: string[]
): string {
  const entries = Object.entries(env ?? {});
  for (const name of candidates) {
    const direct = cleanEnvValue(env?.[name]);
    if (direct) return direct;
    const lower = name.toLowerCase();
    for (const [k, v] of entries) {
      if (k.toLowerCase() === lower) {
        const cleaned = cleanEnvValue(v);
        if (cleaned) return cleaned;
      }
    }
  }
  // Fallback to globalThis.process.env when nodejs_compat populates it
  try {
    const procEnv = (globalThis as { process?: { env?: Record<string, unknown> } }).process?.env;
    if (procEnv) {
      const procEntries = Object.entries(procEnv);
      for (const name of candidates) {
        const direct = cleanEnvValue(procEnv[name]);
        if (direct) return direct;
        const lower = name.toLowerCase();
        for (const [k, v] of procEntries) {
          if (k.toLowerCase() === lower) {
            const cleaned = cleanEnvValue(v);
            if (cleaned) return cleaned;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return '';
}

function normalizeSupabaseUrl(raw: string): string {
  if (!raw) return '';
  let url = raw.replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  return url;
}

function resolveWorkerEnv(env: WorkerSupabaseEnv): {
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  adminPasscode: string;
} {
  const rawUrl = pickEnvVar(env, [
    'SUPABASE_URL',
    'VITE_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'PUBLIC_SUPABASE_URL',
    'SUPABASE_PROJECT_URL',
    'SUPABASE_PROJECT_URL_KEY',
    'PROJECT_URL',
  ]);
  const anonKey = pickEnvVar(env, [
    'SUPABASE_ANON_KEY',
    'VITE_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_ANON',
    'ANON_KEY',
  ]);
  const serviceRoleKey = pickEnvVar(env, [
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SERVICE_KEY',
    'SUPABASE_SECRET_KEY',
    'SUPABASE_SERVICE_ROLE',
    'SUPABASE_SERVICE_ROLE_SECRET',
    'VITE_SUPABASE_SERVICE_ROLE_KEY',
    'SERVICE_ROLE_KEY',
  ]);
  const adminPasscode = pickEnvVar(env, ['ADMIN_PASSCODE']);
  return {
    supabaseUrl: normalizeSupabaseUrl(rawUrl),
    anonKey,
    serviceRoleKey,
    adminPasscode,
  };
}

interface StoredUser extends UserAccount {
  passwordHash: string;
  isBanned: boolean;
}

interface SessionRecord {
  token: string;
  role: 'user' | 'admin';
  userUid?: string;
  createdAt: string;
}

const SESSION_COOKIE_NAME = 'nextearn_session';
const COMMISSION_RATES = {
  level1: 0.21,
  level2: 0.03,
  level3: 0.01,
};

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

function maskPhone(phone: string): string {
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
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseCookies(headerValue: string | null): Record<string, string> {
  const header = headerValue || '';
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

function extractToken(request: Request): string {
  const header = request.headers.get('authorization') || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  const cookies = parseCookies(request.headers.get('cookie'));
  return cookies[SESSION_COOKIE_NAME] || '';
}

function extractBearerOnly(request: Request): string {
  const header = request.headers.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto') || '';
  if (proto.includes('https')) return true;
  return request.url.startsWith('https://');
}

function buildSetCookieHeader(request: Request, token: string): string {
  const https = isHttpsRequest(request);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'Max-Age=604800',
  ];
  if (https) {
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function buildClearCookieHeader(request: Request): string {
  const https = isHttpsRequest(request);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
  ];
  if (https) {
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(body), { status, headers });
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const text = await request.text();
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function verifyStoredSecret(secret: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith('pbkdf2:')) {
    return verifyPbkdf2Secret(secret, storedHash);
  }
  // Support verifying legacy Node scrypt hashes if nodejs_compat provides node:crypto
  const parts = storedHash.split(':');
  if (parts.length === 2) {
    try {
      const nodeCrypto = await import('node:crypto');
      const [salt, keyHex] = parts;
      const derived = nodeCrypto.scryptSync(secret, salt, 64);
      const keyBuf = Buffer.from(keyHex, 'hex');
      if (derived.length !== keyBuf.length) return false;
      return nodeCrypto.timingSafeEqual(derived, keyBuf);
    } catch {
      return false;
    }
  }
  return false;
}

class WorkerSupabaseStore {
  private sb: SupabaseClient;
  private adminPasscode: string;

  constructor(supabaseUrl: string, serviceRoleKey: string, adminPasscode: string) {
    this.adminPasscode = adminPasscode;
    this.sb = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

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

  public async createSession(role: 'user' | 'admin', userUid?: string): Promise<string> {
    const token = randomHex(32);
    const createdAt = new Date().toISOString();
    const { error } = await this.sb.from('nextearn_sessions').insert({
      token,
      role,
      user_uid: userUid ?? null,
      created_at: createdAt,
    });
    if (error) {
      throw new Error(`Session error: ${error.message}`);
    }
    return token;
  }

  public async getSession(token: string): Promise<SessionRecord | null> {
    if (!token) return null;
    const { data } = await this.sb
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

  public async deleteSession(token: string): Promise<void> {
    if (!token) return;
    await this.sb.from('nextearn_sessions').delete().eq('token', token);
  }

  public async getAdminAuthStatus(): Promise<{ configured: boolean; envConfigured: boolean }> {
    const envPass = this.adminPasscode;
    if (envPass) {
      return { configured: true, envConfigured: true };
    }
    const { data } = await this.sb
      .from('nextearn_admin_config')
      .select('passcode_hash')
      .eq('id', 1)
      .maybeSingle();
    return { configured: Boolean(data?.passcode_hash), envConfigured: false };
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
    const hashed = await hashSecretWeb(clean);
    const { error } = await this.sb.from('nextearn_admin_config').upsert({
      id: 1,
      passcode_hash: hashed,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      return { ok: false, error: `Failed to save admin passcode: ${error.message}` };
    }
    return { ok: true };
  }

  public async verifyAdminPasscode(passcode: string): Promise<boolean> {
    const envPass = this.adminPasscode;
    if (envPass) {
      return constantTimeEqualStrings(passcode, envPass);
    }
    const { data } = await this.sb
      .from('nextearn_admin_config')
      .select('passcode_hash')
      .eq('id', 1)
      .maybeSingle();
    if (!data?.passcode_hash) return false;
    return verifyStoredSecret(passcode, String(data.passcode_hash));
  }

  public async getSettings(): Promise<AppSettings> {
    const { data } = await this.sb
      .from('nextearn_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    return this.mapSettingsRow(data);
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

    await this.sb.from('nextearn_settings').upsert({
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
      await this.sb.from('nextearn_notices').insert({
        id: `notice-${Date.now()}`,
        title: 'Admin Announcement',
        message: next.latestNotice,
        date_label: formatNowLabel(),
        unread: true,
      });
    }
    return next;
  }

  public async getPlans(): Promise<InvestmentPlan[]> {
    const { data } = await this.sb
      .from('nextearn_plans')
      .select('*')
      .order('sort_order', { ascending: true });
    if (!data || data.length === 0) {
      return DEFAULT_PLANS.map((p) => ({ ...p }));
    }
    return data.map((r) => this.mapPlanRow(r));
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

    const { error } = await this.sb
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

    return updated;
  }

  public async getNotices(): Promise<NoticeItem[]> {
    const { data } = await this.sb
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

  public async getMessages(): Promise<CommunityMessage[]> {
    const { data } = await this.sb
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

  public async addCommunityMessage(uid: string, text: string): Promise<CommunityMessage | null> {
    const user = await this.getStoredUserByUid(uid);
    if (!user || user.isBanned) return null;
    const msg: CommunityMessage = {
      id: `msg-${Date.now()}`,
      author: user.name,
      badge: 'Verified',
      message: text.trim().slice(0, 500),
      time: formatNowLabel(),
      isOfficial: false,
    };
    await this.sb.from('nextearn_messages').insert({
      id: msg.id,
      user_uid: uid,
      author: msg.author,
      badge: msg.badge,
      message: msg.message,
      time_label: msg.time,
      is_official: false,
    });
    return msg;
  }

  private async getStoredUserByUid(uid: string): Promise<StoredUser | null> {
    const cleanUid = uid.trim().toUpperCase();
    const { data } = await this.sb
      .from('nextearn_users')
      .select('*')
      .eq('uid', cleanUid)
      .maybeSingle();
    return data ? this.mapUserRow(data) : null;
  }

  private async getStoredUserByPhone(phone: string): Promise<StoredUser | null> {
    const clean = phone.replace(/\D/g, '');
    const withoutCountry =
      clean.startsWith('880') && clean.length >= 12 ? clean.slice(3) : clean;
    const stripped = withoutCountry.replace(/^0+/, '');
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
    if (candidates.length === 0) return null;

    const { data, error } = await this.sb
      .from('nextearn_users')
      .select('*')
      .in('phone', candidates)
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(`Database query failed: ${error.message}`);
    }
    return data ? this.mapUserRow(data) : null;
  }

  private async getStoredUserByInviteCode(code: string): Promise<StoredUser | null> {
    const clean = code.trim();
    if (!clean) return null;
    const { data: byInvite } = await this.sb
      .from('nextearn_users')
      .select('*')
      .eq('invite_code', clean)
      .maybeSingle();
    if (byInvite) return this.mapUserRow(byInvite);

    const { data: byUid } = await this.sb
      .from('nextearn_users')
      .select('*')
      .eq('uid', clean.toUpperCase())
      .maybeSingle();
    return byUid ? this.mapUserRow(byUid) : null;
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

    const passwordHash = await hashSecretWeb(payload.password);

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

      const { error } = await this.sb.from('nextearn_users').insert({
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

      if (!error) {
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

        await this.sb.from('nextearn_transactions').insert({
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
          await this.sb
            .from('nextearn_users')
            .update({ invites_count: referrer.invitesCount + 1 })
            .eq('uid', referrer.id);
        }

        return { ok: true, user: toPublicUser(newUser) };
      }

      if (error.code === '23505') {
        // Check whether phone collided vs uid/invite_code collision
        if (error.message.includes('phone')) {
          return {
            ok: false,
            error: 'This phone number is already registered. Please log in.',
          };
        }
        continue;
      }

      return { ok: false, error: `Registration failed: ${error.message}` };
    }

    return { ok: false, error: 'Registration failed. Please try again.' };
  }

  public async loginUser(
    phone: string,
    password: string
  ): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string; banned?: boolean }> {
    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone) {
      return { ok: false, error: 'Please enter a valid phone number.' };
    }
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
    const ok = await verifyStoredSecret(password, user.passwordHash);
    if (!ok) {
      return { ok: false, error: 'Invalid phone number or password.' };
    }
    return { ok: true, user: toPublicUser(user) };
  }

  public async getRecentLiveActivity(): Promise<LiveActivityEntry[]> {
    const { data } = await this.sb
      .from('nextearn_transactions')
      .select('*')
      .in('type', ['deposit', 'withdraw', 'bonus'])
      .order('created_at', { ascending: false })
      .limit(12);
    const txs = (data ?? []).map((r) => this.mapTxRow(r));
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

  public async getUserState(uid: string) {
    const stored = await this.getStoredUserByUid(uid);
    if (!stored) return null;

    const [plans, settings, notices, messages, apRes, txRes, walRes, liveActivity] =
      await Promise.all([
        this.getPlans(),
        this.getSettings(),
        this.getNotices(),
        this.getMessages(),
        this.sb
          .from('nextearn_active_plans')
          .select('*')
          .eq('user_uid', stored.id)
          .order('created_at', { ascending: false }),
        this.sb
          .from('nextearn_transactions')
          .select('*')
          .eq('user_uid', stored.id)
          .order('created_at', { ascending: false }),
        this.sb
          .from('nextearn_wallets')
          .select('*')
          .eq('user_uid', stored.id)
          .order('created_at', { ascending: false }),
        this.getRecentLiveActivity(),
      ]);

    let activePlans = (apRes.data ?? []).map((r) => this.mapActivePlanRow(r));
    let records = (txRes.data ?? []).map((r) => this.mapTxRow(r));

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

        const { data: claimedRows } = await this.sb
          .from('nextearn_active_plans')
          .update({
            days_completed: elapsedCycles,
            total_earned: nextTotalEarned,
            last_claimed_at: nowLabel,
          })
          .eq('id', ap.id)
          .eq('days_completed', ap.daysCompleted)
          .select('id');

        if (claimedRows && claimedRows.length > 0) {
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
          await this.sb.from('nextearn_transactions').insert({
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
        await this.sb
          .from('nextearn_users')
          .update({
            profit_balance: stored.profitBalance,
            updated_at: new Date().toISOString(),
          })
          .eq('uid', stored.id);
        activePlans = settledPlans;
        records = [...newRecords, ...records];
      }
    }

    const wallets: BankWallet[] = (walRes.data ?? []).map((r) => ({
      id: String(r.id),
      provider: r.provider as BankWallet['provider'],
      accountName: String(r.account_name),
      accountNumber: String(r.account_number),
      bankName: r.bank_name ? String(r.bank_name) : undefined,
      addedAt: String(r.added_at),
    }));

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

  public async submitDeposit(
    uid: string,
    amount: number,
    method: 'BKASH' | 'NAGAD',
    trxId: string
  ): Promise<{ ok: true; record: TransactionRecord } | { ok: false; error: string }> {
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

    const { data: dupTx } = await this.sb
      .from('nextearn_transactions')
      .select('id')
      .eq('type', 'deposit')
      .eq('trx_id', cleanTrx)
      .in('status', ['Pending', 'Completed'])
      .limit(1);
    if (dupTx && dupTx.length > 0) {
      return { ok: false, error: 'This Transaction ID has already been submitted.' };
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

    const { error: txErr } = await this.sb.from('nextearn_transactions').insert({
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

    return { ok: true, record };
  }

  public async submitWithdraw(
    uid: string,
    amount: number,
    method: string,
    accountNumber: string
  ): Promise<{ ok: true; record: TransactionRecord } | { ok: false; error: string }> {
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

    const { error: userErr } = await this.sb
      .from('nextearn_users')
      .update({
        main_balance: Number(newMain.toFixed(2)),
        profit_balance: Number(newProfit.toFixed(2)),
        bonus_balance: Number(newBonus.toFixed(2)),
        updated_at: new Date().toISOString(),
      })
      .eq('uid', user.id);
    if (userErr) {
      return { ok: false, error: `Unable to deduct balance: ${userErr.message}` };
    }

    const { error: txErr } = await this.sb.from('nextearn_transactions').insert({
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
      await this.sb
        .from('nextearn_users')
        .update({
          main_balance: user.mainBalance,
          profit_balance: user.profitBalance,
          bonus_balance: user.bonusBalance,
          updated_at: new Date().toISOString(),
        })
        .eq('uid', user.id);
      return { ok: false, error: `Unable to submit withdrawal: ${txErr.message}` };
    }

    return { ok: true, record };
  }

  public async buyPlan(uid: string, planId: string): Promise<{ ok: true } | { ok: false; error: string }> {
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

    const nextMain = Number((user.mainBalance - plan.price).toFixed(2));
    const nextInvested = Number((user.investedBalance + plan.price).toFixed(2));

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
      purchasedAt: new Date(nowMs).toLocaleDateString('en-US'),
      lastClaimedAt: null,
      createdAt: nowIso,
      nextClaimAt: new Date(nowMs + DAY_MS).toISOString(),
    };

    const planTxId = `TXN-${Math.floor(10000 + Math.random() * 89999)}`;

    const { data: debitedRows, error: debitErr } = await this.sb
      .from('nextearn_users')
      .update({
        main_balance: nextMain,
        invested_balance: nextInvested,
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

    const { error: activePlanErr } = await this.sb.from('nextearn_active_plans').insert({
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
    if (activePlanErr) {
      await this.sb
        .from('nextearn_users')
        .update({
          main_balance: user.mainBalance,
          invested_balance: user.investedBalance,
          updated_at: new Date().toISOString(),
        })
        .eq('uid', user.id);
      return { ok: false, error: `Failed to activate plan: ${activePlanErr.message}` };
    }

    const { error: planCountErr } = await this.sb
      .from('nextearn_plans')
      .update({ purchased_count: plan.purchasedCount + 1 })
      .eq('id', plan.id);
    if (planCountErr) {
      console.error('[Nextearn Worker] plan count update error:', planCountErr);
    }

    const { error: planTxErr } = await this.sb.from('nextearn_transactions').insert({
      id: planTxId,
      user_uid: user.id,
      user_phone: user.maskedPhone,
      type: 'plan',
      title: `Purchased ${plan.title}`,
      method: 'Main Balance',
      amount: plan.price,
      status: 'Completed',
      timestamp_label: formatNowLabel(),
      is_credit: false,
    });
    if (planTxErr) {
      console.error('[Nextearn Worker] plan tx insert error:', planTxErr);
    }

    // 3-Level Referral Commission Credit (21% L1, 3% L2, 1% L3) immediately when package is purchased
    if (plan.price > 0) {
      const tiers = [
        { rate: COMMISSION_RATES.level1, label: 'Level 1 (21%)' },
        { rate: COMMISSION_RATES.level2, label: 'Level 2 (3%)' },
        { rate: COMMISSION_RATES.level3, label: 'Level 3 (1%)' },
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
          await this.sb
            .from('nextearn_users')
            .update({
              bonus_balance: Number((refUser.bonusBalance + commission).toFixed(2)),
              team_earned: Number((refUser.teamEarned + commission).toFixed(2)),
              team_earned_today: Number((refUser.teamEarnedToday + commission).toFixed(2)),
              updated_at: nowIso,
            })
            .eq('uid', refUser.id);

          await this.sb.from('nextearn_transactions').insert({
            id: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
            user_uid: refUser.id,
            user_phone: refUser.maskedPhone,
            type: 'bonus',
            title: `Team Commission · ${tier.label}`,
            method: `${plan.title} (${user.maskedPhone})`,
            amount: commission,
            status: 'Completed',
            timestamp_label: formatNowLabel(),
            is_credit: true,
          });
        }
        currentRefUid = refUser.referredByUid ?? null;
      }
    }

    return { ok: true };
  }

  public async claimDailyProfit(
    uid: string,
    activePlanId: string
  ): Promise<{ ok: true; record: TransactionRecord } | { ok: false; error: string }> {
    const user = await this.getStoredUserByUid(uid);
    if (!user || user.isBanned) return { ok: false, error: 'Account unavailable.' };

    const { data } = await this.sb
      .from('nextearn_active_plans')
      .select('*')
      .eq('id', activePlanId)
      .eq('user_uid', user.id)
      .maybeSingle();

    if (!data) return { ok: false, error: 'Active plan not found.' };
    const target = this.mapActivePlanRow(data);
    if (target.daysCompleted >= target.cycleDays) {
      return { ok: false, error: 'Plan cycle is already complete.' };
    }

    const nowMs = Date.now();
    const purchaseMs = Date.parse(target.createdAt || '') || nowMs;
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
    const nextProfit = Number((user.profitBalance + creditAmount).toFixed(2));
    const nextDays = elapsedCycles;
    const nextEarned = Number((target.totalEarned + creditAmount).toFixed(2));
    const nowLabel = formatNowLabel();

    const { data: claimedRows } = await this.sb
      .from('nextearn_active_plans')
      .update({
        days_completed: nextDays,
        total_earned: nextEarned,
        last_claimed_at: nowLabel,
      })
      .eq('id', target.id)
      .eq('days_completed', target.daysCompleted)
      .select('id');

    if (!claimedRows || claimedRows.length === 0) {
      return { ok: false, error: 'Daily income already settled for this 24h cycle.' };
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

    await this.sb
      .from('nextearn_users')
      .update({ profit_balance: nextProfit, updated_at: new Date().toISOString() })
      .eq('uid', user.id);

    await this.sb.from('nextearn_transactions').insert({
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

    return { ok: true, record };
  }

  public async addWallet(
    uid: string,
    wallet: Omit<BankWallet, 'id' | 'addedAt'>
  ): Promise<void> {
    await this.sb.from('nextearn_wallets').insert({
      id: `WAL-${Date.now()}`,
      user_uid: uid,
      provider: wallet.provider,
      account_name: wallet.accountName,
      account_number: wallet.accountNumber,
      bank_name: wallet.bankName ?? null,
      added_at: 'Just now',
    });
  }

  public async deleteWallet(uid: string, walletId: string): Promise<void> {
    await this.sb
      .from('nextearn_wallets')
      .delete()
      .eq('id', walletId)
      .eq('user_uid', uid);
  }

  private async hasGiftCodeTable(): Promise<boolean> {
    const { error } = await this.sb
      .from('nextearn_gift_codes')
      .select('id')
      .limit(1);
    return !error;
  }

  private async readFallbackGiftCodes(): Promise<{ list: GiftCodeItem[]; updatedAt: string | null }> {
    const { data } = await this.sb
      .from('nextearn_admin_config')
      .select('passcode_hash, updated_at')
      .eq('id', 2)
      .maybeSingle();
    if (!data?.passcode_hash) return { list: [], updatedAt: data?.updated_at ?? null };
    try {
      const parsed = JSON.parse(String(data.passcode_hash));
      return {
        list: Array.isArray(parsed) ? (parsed as GiftCodeItem[]) : [],
        updatedAt: data.updated_at ? String(data.updated_at) : null,
      };
    } catch {
      return { list: [], updatedAt: data.updated_at ? String(data.updated_at) : null };
    }
  }

  private async writeFallbackGiftCodes(list: GiftCodeItem[]): Promise<string | null> {
    const { error } = await this.sb.from('nextearn_admin_config').upsert({
      id: 2,
      passcode_hash: JSON.stringify(list),
      updated_at: new Date().toISOString(),
    });
    return error ? error.message : null;
  }

  public async getGiftCodes(): Promise<GiftCodeItem[]> {
    if (await this.hasGiftCodeTable()) {
      const { data } = await this.sb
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
    const { list } = await this.readFallbackGiftCodes();
    return list;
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
      const { error } = await this.sb.from('nextearn_gift_codes').insert({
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

    const { list } = await this.readFallbackGiftCodes();
    if (list.some((g) => g.code.toUpperCase() === cleanCode)) {
      return { ok: false, error: 'This gift code already exists.' };
    }
    const nextList = [item, ...list];
    const errMsg = await this.writeFallbackGiftCodes(nextList);
    if (errMsg) {
      return { ok: false, error: `Failed to save gift code: ${errMsg}` };
    }
    return { ok: true, giftCode: item };
  }

  public async deleteGiftCode(id: string): Promise<{ ok: boolean; error?: string }> {
    if (await this.hasGiftCodeTable()) {
      const { error } = await this.sb.from('nextearn_gift_codes').delete().eq('id', id);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    }
    const { list } = await this.readFallbackGiftCodes();
    const nextList = list.filter((g) => g.id !== id);
    const errMsg = await this.writeFallbackGiftCodes(nextList);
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

    // Check transaction ledger to ensure user never claims the same code twice
    const { data: priorTx } = await this.sb
      .from('nextearn_transactions')
      .select('id')
      .eq('user_uid', user.id)
      .eq('type', 'bonus')
      .eq('trx_id', cleanCode)
      .limit(1);
    if (priorTx && priorTx.length > 0) {
      return { ok: false, error: 'You have already claimed this gift code.' };
    }

    let giftAmount = 0;

    if (await this.hasGiftCodeTable()) {
      const { data: row } = await this.sb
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

      const { error: claimErr } = await this.sb.from('nextearn_gift_claims').insert({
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

      const { data: updatedRows, error: updErr } = await this.sb
        .from('nextearn_gift_codes')
        .update({ claimed_count: claimedCount + 1 })
        .eq('id', String(row.id))
        .lt('claimed_count', maxLimit)
        .select('id');
      if (updErr || !updatedRows || updatedRows.length === 0) {
        await this.sb
          .from('nextearn_gift_claims')
          .delete()
          .eq('code_id', String(row.id))
          .eq('user_uid', user.id);
        return { ok: false, error: 'Gift code claim limit has been reached.' };
      }
      giftAmount = Number(row.amount);
    } else {
      const { list } = await this.readFallbackGiftCodes();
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

    const nextBonus = Number((user.bonusBalance + giftAmount).toFixed(2));
    const { error: userErr } = await this.sb
      .from('nextearn_users')
      .update({
        bonus_balance: nextBonus,
        updated_at: new Date().toISOString(),
      })
      .eq('uid', user.id);
    if (userErr) {
      return { ok: false, error: `Failed to credit gift bonus: ${userErr.message}` };
    }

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

    const { error: txErr } = await this.sb.from('nextearn_transactions').insert({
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
    if (txErr) {
      console.error('[Nextearn Worker] gift tx insert error:', txErr);
    }

    return { ok: true, amount: giftAmount, record };
  }

  public async getAdminDashboard(searchQuery = '') {
    const q = searchQuery.trim().toLowerCase();
    const [uRes, tRes, depAllRes, apRes, plans, settings, notices, giftCodes] = await Promise.all([
      this.sb.from('nextearn_users').select('*').order('created_at', { ascending: false }),
      this.sb
        .from('nextearn_transactions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(120),
      this.sb
        .from('nextearn_transactions')
        .select('user_uid, amount')
        .eq('type', 'deposit')
        .eq('status', 'Completed'),
      this.sb.from('nextearn_active_plans').select('*'),
      this.getPlans(),
      this.getSettings(),
      this.getNotices(),
      this.getGiftCodes(),
    ]);

    const users = (uRes.data ?? []).map((r) => this.mapUserRow(r));
    const transactions = (tRes.data ?? []).map((r) => this.mapTxRow(r));
    const completedDeposits = depAllRes.data ?? [];
    const activePlans = (apRes.data ?? []).map((r) => this.mapActivePlanRow(r));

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
      if (row.user_uid) rechargedUserSet.add(String(row.user_uid));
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
      storageMode: 'supabase',
      supabaseRealtimeConnected: true,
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
  ): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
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

    const txId = `TXN-${Math.floor(10000 + Math.random() * 89999)}`;
    const title =
      note?.trim() || `Admin ${operation === 'add' ? 'Credit' : 'Deduction'} (${wallet})`;

    const { error: balErr } = await this.sb
      .from('nextearn_users')
      .update({
        main_balance: user.mainBalance,
        profit_balance: user.profitBalance,
        bonus_balance: user.bonusBalance,
        updated_at: new Date().toISOString(),
      })
      .eq('uid', user.id);
    if (balErr) {
      return { ok: false, error: `Failed to update user balance: ${balErr.message}` };
    }

    const { error: adjTxErr } = await this.sb.from('nextearn_transactions').insert({
      id: txId,
      user_uid: user.id,
      user_phone: user.maskedPhone,
      type: operation === 'add' ? 'bonus' : 'withdraw',
      title,
      method: 'Admin Adjustment',
      amount,
      status: 'Completed',
      timestamp_label: formatNowLabel(),
      is_credit: operation === 'add',
    });
    if (adjTxErr) {
      console.error('[Nextearn Worker] adjust tx insert error:', adjTxErr);
    }

    return { ok: true, user: toPublicUser(user) };
  }

  public async setUserBan(
    uid: string,
    isBanned: boolean
  ): Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }> {
    const user = await this.getStoredUserByUid(uid);
    if (!user) return { ok: false, error: `User UID "${uid}" not found.` };

    user.isBanned = isBanned;
    user.status = isBanned ? 'Banned' : 'Active';

    const { error: banErr } = await this.sb
      .from('nextearn_users')
      .update({ is_banned: isBanned, updated_at: new Date().toISOString() })
      .eq('uid', user.id);
    if (banErr) {
      return { ok: false, error: `Failed to update user status: ${banErr.message}` };
    }

    return { ok: true, user: toPublicUser(user) };
  }

  public async processTransaction(
    txId: string,
    action: 'approve' | 'reject'
  ): Promise<{ ok: true; record: TransactionRecord } | { ok: false; error: string }> {
    const { data } = await this.sb
      .from('nextearn_transactions')
      .select('*')
      .eq('id', txId)
      .maybeSingle();
    if (!data) return { ok: false, error: 'Transaction not found.' };

    const tx = this.mapTxRow(data);
    if (tx.status !== 'Pending') {
      return { ok: false, error: `Transaction is already ${tx.status}.` };
    }

    const user = tx.userUid ? await this.getStoredUserByUid(tx.userUid) : null;
    tx.status = action === 'approve' ? 'Completed' : 'Rejected';

    if (tx.type === 'deposit' && action === 'approve' && user) {
      user.mainBalance = Number((user.mainBalance + tx.amount).toFixed(2));
      user.rechargeBalance = Number((user.rechargeBalance + tx.amount).toFixed(2));
    } else if (tx.type === 'withdraw' && action === 'reject' && user) {
      const settings = await this.getSettings();
      const unlocked =
        user.rechargeBalance >= settings.minDeposit && user.investedBalance > 0;
      if (unlocked) {
        user.mainBalance = Number((user.mainBalance + tx.amount).toFixed(2));
      } else {
        user.profitBalance = Number((user.profitBalance + tx.amount).toFixed(2));
      }
    }

    const { data: updatedTxRows, error: txUpdateErr } = await this.sb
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
      const { error: userUpdateErr } = await this.sb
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

    return { ok: true, record: tx };
  }
}

export async function handleWorkerApiRequest(
  request: Request,
  env: WorkerSupabaseEnv
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  const resolved = resolveWorkerEnv(env ?? {});
  const { supabaseUrl, anonKey, serviceRoleKey, adminPasscode } = resolved;

  if (path === '/api/health' && method === 'GET') {
    return jsonResponse({
      ok: Boolean(supabaseUrl && serviceRoleKey),
      storage: supabaseUrl && serviceRoleKey ? 'supabase' : 'unconfigured',
      hasUrl: Boolean(supabaseUrl),
      hasAnonKey: Boolean(anonKey),
      hasServiceRoleKey: Boolean(serviceRoleKey),
      realtimeReady: Boolean(supabaseUrl && anonKey),
    });
  }

  if (!supabaseUrl || !serviceRoleKey) {
    const missing: string[] = [];
    if (!supabaseUrl) missing.push('SUPABASE_URL');
    if (!serviceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
    return jsonResponse(
      {
        error: `Missing ${missing.join(' & ')} in Cloudflare Workers Runtime Settings -> Variables and Secrets.`,
      },
      503
    );
  }

  const store = new WorkerSupabaseStore(supabaseUrl, serviceRoleKey, adminPasscode);

  try {
    // Public Config (+ public anon key for optional client Supabase Realtime)
    if (path === '/api/public/config' && method === 'GET') {
      const [settings, plans, notices, messages, liveActivity] = await Promise.all([
        store.getSettings(),
        store.getPlans(),
        store.getNotices(),
        store.getMessages(),
        store.getRecentLiveActivity(),
      ]);
      return jsonResponse({
        settings,
        plans,
        notices,
        messages,
        liveActivity,
        wsEnabled: false,
        realtime: supabaseUrl && anonKey ? { url: supabaseUrl, anonKey } : null,
      });
    }

    // Auth Session
    if (path === '/api/auth/session' && method === 'GET') {
      const token = extractToken(request);
      if (!token) return jsonResponse({ error: 'Not authenticated' }, 401);
      const sess = await store.getSession(token);
      if (!sess || sess.role !== 'user' || !sess.userUid) {
        return jsonResponse({ error: 'Invalid session' }, 401);
      }
      const state = await store.getUserState(sess.userUid);
      if (!state) return jsonResponse({ error: 'User not found' }, 401);
      return jsonResponse({ token, state });
    }

    // Register
    if (path === '/api/auth/register' && method === 'POST') {
      const body = await readJsonBody(request);
      const result = await store.registerUser({
        phone: String(body.phone ?? ''),
        countryCode: String(body.countryCode ?? '+880'),
        password: String(body.password ?? ''),
        name: typeof body.name === 'string' ? body.name : undefined,
        inviteCode: typeof body.inviteCode === 'string' ? body.inviteCode : undefined,
      });

      if (!result.ok) {
        return jsonResponse({ error: result.error }, 400);
      }

      const token = await store.createSession('user', result.user.id);
      const state = await store.getUserState(result.user.id);
      return jsonResponse({ token, state }, 200, {
        'Set-Cookie': buildSetCookieHeader(request, token),
      });
    }

    // Login
    if (path === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(request);
      const result = await store.loginUser(
        String(body.phone ?? ''),
        String(body.password ?? '')
      );
      if (!result.ok) {
        return jsonResponse(
          { error: result.error, banned: result.banned },
          result.banned ? 403 : 401
        );
      }
      const token = await store.createSession('user', result.user.id);
      const state = await store.getUserState(result.user.id);
      return jsonResponse({ token, state }, 200, {
        'Set-Cookie': buildSetCookieHeader(request, token),
      });
    }

    // Logout
    if (path === '/api/auth/logout' && method === 'POST') {
      const token = extractToken(request);
      if (token) await store.deleteSession(token);
      return jsonResponse({ ok: true }, 200, {
        'Set-Cookie': buildClearCookieHeader(request),
      });
    }

    // Protected User Endpoints
    const requireUserUid = async (): Promise<string | Response> => {
      const token = extractToken(request);
      const sess = await store.getSession(token);
      if (!sess || sess.role !== 'user' || !sess.userUid) {
        return jsonResponse({ error: 'Authentication required.' }, 401);
      }
      return sess.userUid;
    };

    if (path === '/api/user/state' && method === 'GET') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const state = await store.getUserState(uidOrRes);
      if (!state) return jsonResponse({ error: 'User not found.' }, 404);
      return jsonResponse({ state });
    }

    if (path === '/api/user/deposit' && method === 'POST') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const body = await readJsonBody(request);
      const amount = Number(body.amount);
      const methodPay = body.method === 'NAGAD' ? 'NAGAD' : 'BKASH';
      const trxId = String(body.trxId ?? '');
      const result = await store.submitDeposit(uidOrRes, amount, methodPay, trxId);
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      const state = await store.getUserState(uidOrRes);
      return jsonResponse({ state, record: result.record });
    }

    if (path === '/api/user/withdraw' && method === 'POST') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const body = await readJsonBody(request);
      const result = await store.submitWithdraw(
        uidOrRes,
        Number(body.amount),
        String(body.method ?? 'bKash'),
        String(body.accountNumber ?? '')
      );
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      const state = await store.getUserState(uidOrRes);
      return jsonResponse({ state, record: result.record });
    }

    if (path === '/api/user/plans/buy' && method === 'POST') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const body = await readJsonBody(request);
      const result = await store.buyPlan(uidOrRes, String(body.planId ?? ''));
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      const state = await store.getUserState(uidOrRes);
      return jsonResponse({ state });
    }

    if (path === '/api/user/plans/claim' && method === 'POST') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const body = await readJsonBody(request);
      const result = await store.claimDailyProfit(uidOrRes, String(body.activePlanId ?? ''));
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      const state = await store.getUserState(uidOrRes);
      return jsonResponse({ state, record: result.record });
    }

    if (path === '/api/user/wallets' && method === 'POST') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const body = await readJsonBody(request);
      if (!body.accountName || !body.accountNumber) {
        return jsonResponse({ error: 'Account name and number are required.' }, 400);
      }
      const validProviders = ['bKash', 'Nagad', 'Rocket', 'Bank'];
      const provider = validProviders.includes(String(body.provider))
        ? (String(body.provider) as BankWallet['provider'])
        : 'bKash';
      await store.addWallet(uidOrRes, {
        provider,
        accountName: String(body.accountName),
        accountNumber: String(body.accountNumber),
        bankName: body.bankName ? String(body.bankName) : undefined,
      });
      const state = await store.getUserState(uidOrRes);
      return jsonResponse({ state });
    }

    if (path.startsWith('/api/user/wallets/') && method === 'DELETE') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const walletId = decodeURIComponent(path.slice('/api/user/wallets/'.length));
      await store.deleteWallet(uidOrRes, walletId);
      const state = await store.getUserState(uidOrRes);
      return jsonResponse({ state });
    }

    if (path === '/api/user/messages' && method === 'POST') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const body = await readJsonBody(request);
      const text = String(body.message ?? '').trim();
      if (!text) return jsonResponse({ error: 'Message cannot be empty.' }, 400);
      const msg = await store.addCommunityMessage(uidOrRes, text);
      if (!msg) return jsonResponse({ error: 'Unable to send message.' }, 403);
      const messages = await store.getMessages();
      return jsonResponse({ messages });
    }

    if (path === '/api/user/gift-code/redeem' && method === 'POST') {
      const uidOrRes = await requireUserUid();
      if (uidOrRes instanceof Response) return uidOrRes;
      const body = await readJsonBody(request);
      const result = await store.redeemGiftCode(uidOrRes, String(body.code ?? ''));
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      const state = await store.getUserState(uidOrRes);
      return jsonResponse({ ok: true, amount: result.amount, record: result.record, state });
    }

    // Admin Auth Endpoints
    if (path === '/api/admin/auth/status' && method === 'GET') {
      const status = await store.getAdminAuthStatus();
      const token = extractBearerOnly(request);
      const sess = token ? await store.getSession(token) : null;
      return jsonResponse({
        configured: status.configured,
        envConfigured: status.envConfigured,
        authenticated: Boolean(sess && sess.role === 'admin'),
      });
    }

    if (path === '/api/admin/auth/setup' && method === 'POST') {
      const body = await readJsonBody(request);
      const setupRes = await store.claimAdminPasscode(String(body.passcode ?? ''));
      if (!setupRes.ok) return jsonResponse({ error: setupRes.error }, 400);
      const token = await store.createSession('admin');
      return jsonResponse({ ok: true, token });
    }

    if (path === '/api/admin/auth/login' && method === 'POST') {
      const body = await readJsonBody(request);
      const status = await store.getAdminAuthStatus();
      if (!status.configured) {
        return jsonResponse({ error: 'Admin passcode not set up yet.' }, 400);
      }
      const valid = await store.verifyAdminPasscode(String(body.passcode ?? ''));
      if (!valid) {
        return jsonResponse({ error: 'Invalid admin passcode.' }, 401);
      }
      const token = await store.createSession('admin');
      return jsonResponse({ ok: true, token });
    }

    if (path === '/api/admin/auth/logout' && method === 'POST') {
      const token = extractBearerOnly(request);
      if (token) await store.deleteSession(token);
      return jsonResponse({ ok: true });
    }

    // Protected Admin Endpoints
    const requireAdmin = async (): Promise<Response | null> => {
      const token = extractBearerOnly(request);
      const sess = token ? await store.getSession(token) : null;
      if (!sess || sess.role !== 'admin') {
        return jsonResponse({ error: 'Admin authentication required.' }, 401);
      }
      return null;
    };

    if (path === '/api/admin/dashboard' && method === 'GET') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const q = url.searchParams.get('q') ?? '';
      const dashboard = await store.getAdminDashboard(q);
      return jsonResponse(dashboard);
    }

    if (path === '/api/admin/settings' && method === 'PUT') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const body = await readJsonBody(request);
      const updated = await store.updateSettings(body as Partial<AppSettings>);
      const notices = await store.getNotices();
      return jsonResponse({ ok: true, settings: updated, notices });
    }

    if (path.startsWith('/api/admin/plans/') && method === 'PUT') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const planId = decodeURIComponent(path.slice('/api/admin/plans/'.length));
      const body = await readJsonBody(request);
      const updated = await store.updatePlan(planId, body as Partial<InvestmentPlan>);
      if (!updated) return jsonResponse({ error: 'Plan not found.' }, 404);
      const plans = await store.getPlans();
      return jsonResponse({ ok: true, plan: updated, plans });
    }

    const userDetailMatch = path.match(/^\/api\/admin\/users\/([^/]+)$/);
    if (userDetailMatch && method === 'GET') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const uid = decodeURIComponent(userDetailMatch[1]).trim().toUpperCase();
      const userState = await store.getUserState(uid);
      if (!userState) return jsonResponse({ error: 'User UID not found.' }, 404);
      return jsonResponse({ ok: true, state: userState });
    }

    const balanceMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/balance$/);
    if (balanceMatch && method === 'POST') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const uid = decodeURIComponent(balanceMatch[1]).trim().toUpperCase();
      const body = await readJsonBody(request);
      const wallet =
        body.wallet === 'profit' || body.wallet === 'bonus' ? body.wallet : 'main';
      const operation = body.operation === 'deduct' ? 'deduct' : 'add';
      const amount = Number(body.amount);
      const note = typeof body.note === 'string' ? body.note : undefined;

      const result = await store.adjustUserBalance(uid, wallet, operation, amount, note);
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      return jsonResponse({ ok: true, user: result.user });
    }

    const banMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/ban$/);
    if (banMatch && method === 'POST') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const uid = decodeURIComponent(banMatch[1]).trim().toUpperCase();
      const body = await readJsonBody(request);
      const result = await store.setUserBan(uid, Boolean(body.isBanned));
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      return jsonResponse({ ok: true, user: result.user });
    }

    const txMatch = path.match(/^\/api\/admin\/transactions\/([^/]+)$/);
    if (txMatch && method === 'POST') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const txId = decodeURIComponent(txMatch[1]);
      const body = await readJsonBody(request);
      const action = body.action === 'reject' ? 'reject' : 'approve';
      const result = await store.processTransaction(txId, action);
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      return jsonResponse({ ok: true, record: result.record });
    }

    if (path === '/api/admin/gift-codes' && method === 'GET') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const giftCodes = await store.getGiftCodes();
      return jsonResponse({ ok: true, giftCodes });
    }

    if (path === '/api/admin/gift-codes' && method === 'POST') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const body = await readJsonBody(request);
      const result = await store.createGiftCode({
        code: String(body.code ?? ''),
        amount: Number(body.amount),
        maxLimit: Number(body.maxLimit),
      });
      if (!result.ok) return jsonResponse({ error: result.error }, 400);
      const giftCodes = await store.getGiftCodes();
      return jsonResponse({ ok: true, giftCode: result.giftCode, giftCodes });
    }

    const giftDelMatch = path.match(/^\/api\/admin\/gift-codes\/([^/]+)$/);
    if (giftDelMatch && method === 'DELETE') {
      const deny = await requireAdmin();
      if (deny) return deny;
      const id = decodeURIComponent(giftDelMatch[1]);
      const result = await store.deleteGiftCode(id);
      if (!result.ok) return jsonResponse({ error: result.error || 'Delete failed.' }, 400);
      const giftCodes = await store.getGiftCodes();
      return jsonResponse({ ok: true, giftCodes });
    }

    return jsonResponse({ error: `API route not found: ${method} ${path}` }, 404);
  } catch (err) {
    console.error('[Nextearn Worker] API error:', err);
    return jsonResponse(
      {
        error:
          err instanceof Error && err.message
            ? err.message
            : 'Server error. Please try again.',
      },
      500
    );
  }
}
