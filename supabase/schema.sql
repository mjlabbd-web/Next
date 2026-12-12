-- ============================================================================
-- Nextearn - Complete Supabase PostgreSQL Schema & Real-Time Setup
-- Copy and paste this entire script into the Supabase SQL Editor and click RUN.
-- ============================================================================

-- 1. System Settings Table (Deposit numbers, Telegram/Support links, Limits)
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

-- 2. Admin Configuration Table (Stores hashed passcode if ADMIN_PASSCODE env var is not set)
CREATE TABLE IF NOT EXISTS public.nextearn_admin_config (
  id INTEGER PRIMARY KEY DEFAULT 1,
  passcode_hash TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Users Table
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
);

-- 4. Investment Plans Table
CREATE TABLE IF NOT EXISTS public.nextearn_plans (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle_bn TEXT NOT NULL DEFAULT 'দৈনিক আয় দৈনিক উত্তোলন',
  image TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL,
  daily_income NUMERIC(12, 2) NOT NULL,
  cycle_days INTEGER NOT NULL,
  total_income NUMERIC(12, 2) NOT NULL,
  max_limit INTEGER NOT NULL DEFAULT 20,
  purchased_count INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. User Active / Purchased Plans Table
CREATE TABLE IF NOT EXISTS public.nextearn_active_plans (
  id TEXT PRIMARY KEY,
  user_uid TEXT NOT NULL REFERENCES public.nextearn_users(uid) ON DELETE CASCADE,
  plan_id TEXT NOT NULL,
  title TEXT NOT NULL,
  image TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL,
  daily_income NUMERIC(12, 2) NOT NULL,
  cycle_days INTEGER NOT NULL,
  days_completed INTEGER NOT NULL DEFAULT 0,
  total_earned NUMERIC(12, 2) NOT NULL DEFAULT 0,
  purchased_at TEXT NOT NULL,
  last_claimed_at TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Transactions Table (Deposits, Withdrawals, Plans, Earnings, Commissions)
CREATE TABLE IF NOT EXISTS public.nextearn_transactions (
  id TEXT PRIMARY KEY,
  user_uid TEXT NOT NULL REFERENCES public.nextearn_users(uid) ON DELETE CASCADE,
  user_phone TEXT,
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdraw', 'plan', 'earning', 'bonus')),
  title TEXT NOT NULL,
  method TEXT,
  trx_id TEXT,
  account_number TEXT,
  amount NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'Pending', 'Rejected')),
  timestamp_label TEXT NOT NULL,
  is_credit BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Linked Bank / Mobile Wallets Table
CREATE TABLE IF NOT EXISTS public.nextearn_wallets (
  id TEXT PRIMARY KEY,
  user_uid TEXT NOT NULL REFERENCES public.nextearn_users(uid) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('bKash', 'Nagad', 'Rocket', 'Bank')),
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  bank_name TEXT,
  added_at TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Notices Table
CREATE TABLE IF NOT EXISTS public.nextearn_notices (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  date_label TEXT NOT NULL,
  unread BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Official Group / Community Messages Table
CREATE TABLE IF NOT EXISTS public.nextearn_messages (
  id TEXT PRIMARY KEY,
  user_uid TEXT,
  author TEXT NOT NULL,
  badge TEXT,
  message TEXT NOT NULL,
  time_label TEXT NOT NULL,
  is_official BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Sessions Table (Server-verified bearer sessions)
CREATE TABLE IF NOT EXISTS public.nextearn_sessions (
  token TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('user', 'admin')),
  user_uid TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Seed Default Data
-- ============================================================================

INSERT INTO public.nextearn_settings (
  id, bkash_number, nagad_number, telegram_url, support_url, support_handle,
  min_deposit, min_withdraw, reg_bonus, latest_notice
) VALUES (
  1, '01789-083100', '01852-994310', 'https://t.me/NextearnOfficial',
  'https://t.me/NextearnSupport', '@NextearnSupport',
  600, 160, 60, 'Welcome to Nextearn! Invest smartly and get daily profit.'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.nextearn_plans (
  id, title, subtitle_bn, image, price, daily_income, cycle_days, total_income, max_limit, purchased_count, sort_order
) VALUES
  ('santander-a', 'Santander A', 'দৈনিক আয় দৈনিক উত্তোলন', '/assets/plans/nextearn_plan_1.jpg', 500, 75, 260, 19500, 1, 0, 1),
  ('santander-b', 'Santander B', 'দৈনিক আয় দৈনিক উত্তোলন', '/assets/plans/nextearn_plan_2.jpg', 1499, 225, 240, 54000, 1, 0, 2),
  ('santander-c', 'Santander C', 'দৈনিক আয় দৈনিক উত্তোলন', '/assets/plans/nextearn_plan_3.jpg', 3499, 560, 200, 112000, 1, 0, 3),
  ('santander-d', 'Santander D', 'দৈনিক আয় দৈনিক উত্তোলন', '/assets/plans/nextearn_plan_4.jpg', 8699, 1410, 150, 211500, 1, 0, 4),
  ('santander-e', 'Santander E', 'দৈনিক আয় দৈনিক উত্তোলন', '/assets/plans/nextearn_plan_5.jpg', 14899, 2500, 120, 300000, 1, 0, 5),
  ('santander-f', 'Santander F', 'দৈনিক আয় দৈনিক উত্তোলন', '/assets/plans/nextearn_plan_6.jpg', 22799, 4019, 110, 442090, 1, 0, 6),
  ('santander-g', 'Santander G', 'দৈনিক আয় দৈনিক উত্তোলন', '/assets/plans/nextearn_plan_7.jpg', 50000, 9919, 100, 991900, 1, 0, 7)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.nextearn_notices (id, title, message, date_label, unread) VALUES
  ('notice-1', 'Welcome to Nextearn', 'Welcome to Nextearn! Invest smartly and get daily profit.', 'Today, 12:30 PM', TRUE),
  ('notice-2', 'Minimum Deposit 600 Tk & Withdraw 160 Tk', 'Minimum recharge is 600 Tk and minimum withdrawal is 160 Tk via bKash & Nagad.', 'Yesterday', FALSE),
  ('notice-3', '3-Level Referral Commissions (21% / 3% / 1%)', 'Earn 21% Level 1, 3% Level 2, and 1% Level 3 commission when invited members deposit & buy a plan.', 'Dec 08, 2026', FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.nextearn_messages (id, author, badge, message, time_label, is_official) VALUES
  ('msg-1', 'Nextearn Official', 'Admin', 'Welcome to the official Nextearn Group! Daily profit payouts are processed automatically every 24 hours.', '12:05 PM', TRUE),
  ('msg-2', 'Tariqul Islam', 'VIP 2', 'Just received my daily profit from Santander B via bKash within 4 minutes.', '12:18 PM', FALSE),
  ('msg-3', 'Farhana Akter', 'Member', 'Invited a friend who bought Santander A — 21% Level 1 commission credited immediately!', '12:24 PM', FALSE)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- Enable Supabase Realtime Publication on Key Tables
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'nextearn_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nextearn_settings;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'nextearn_users'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nextearn_users;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'nextearn_plans'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nextearn_plans;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'nextearn_active_plans'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nextearn_active_plans;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'nextearn_transactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nextearn_transactions;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'nextearn_notices'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nextearn_notices;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'nextearn_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.nextearn_messages;
  END IF;
END $$;

-- 11. Gift Codes & Claims Tables
CREATE TABLE IF NOT EXISTS public.nextearn_gift_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  amount NUMERIC(12, 2) NOT NULL,
  max_limit INTEGER NOT NULL DEFAULT 1,
  claimed_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.nextearn_gift_claims (
  id TEXT PRIMARY KEY,
  code_id TEXT NOT NULL REFERENCES public.nextearn_gift_codes(id) ON DELETE CASCADE,
  user_uid TEXT NOT NULL REFERENCES public.nextearn_users(uid) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(code_id, user_uid)
);

-- Helpful indexes for fast UID, phone & transaction search
CREATE INDEX IF NOT EXISTS idx_nextearn_users_phone ON public.nextearn_users(phone);
CREATE INDEX IF NOT EXISTS idx_nextearn_tx_user_uid ON public.nextearn_transactions(user_uid);
CREATE INDEX IF NOT EXISTS idx_nextearn_active_plans_uid ON public.nextearn_active_plans(user_uid);
