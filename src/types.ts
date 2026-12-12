export type Language = 'en' | 'bn';

export type AppPage =
  | 'login'
  | 'home'
  | 'plan'
  | 'team'
  | 'my-plan'
  | 'profile'
  | 'deposit'
  | 'deposit-gateway'
  | 'withdraw'
  | 'records'
  | 'earnings'
  | 'community'
  | 'customer-service'
  | 'add-bank'
  | 'gift-code';

export interface UserAccount {
  id: string;
  name: string;
  phone: string;
  maskedPhone: string;
  countryCode: string;
  avatar: string;
  verified: boolean;
  isBanned?: boolean;
  status: 'Active' | 'Banned';
  mainBalance: number;
  profitBalance: number;
  bonusBalance: number;
  investedBalance: number;
  rechargeBalance: number;
  inviteCode: string;
  referredByUid?: string | null;
  invitesCount: number;
  teamEarned: number;
  teamEarnedToday: number;
}

export interface InvestmentPlan {
  id: string;
  title: string;
  subtitleBn: string;
  image: string;
  price: number;
  dailyIncome: number;
  cycleDays: number;
  totalIncome: number;
  maxLimit: number;
  purchasedCount: number;
  isActive?: boolean;
}

export interface ActivePlan {
  id: string;
  userUid?: string;
  planId: string;
  title: string;
  image: string;
  price: number;
  dailyIncome: number;
  cycleDays: number;
  daysCompleted: number;
  totalEarned: number;
  purchasedAt: string;
  lastClaimedAt: string | null;
  createdAt?: string;
  nextClaimAt?: string;
}

export interface TransactionRecord {
  id: string;
  userUid?: string;
  userPhone?: string;
  type: 'deposit' | 'withdraw' | 'plan' | 'earning' | 'bonus';
  title: string;
  method?: string;
  trxId?: string;
  accountNumber?: string;
  amount: number;
  status: 'Completed' | 'Pending' | 'Rejected';
  timestamp: string;
  isCredit: boolean;
}

export interface BankWallet {
  id: string;
  provider: 'bKash' | 'Nagad' | 'Rocket' | 'Bank';
  accountName: string;
  accountNumber: string;
  bankName?: string;
  addedAt: string;
}

export interface NoticeItem {
  id: string;
  title: string;
  message: string;
  date: string;
  unread: boolean;
}

export interface CommunityMessage {
  id: string;
  author: string;
  badge?: string;
  message: string;
  time: string;
  isOfficial?: boolean;
}

export interface AppSettings {
  bkashNumber: string;
  nagadNumber: string;
  telegramUrl: string;
  supportUrl: string;
  supportHandle: string;
  minDeposit: number;
  minWithdraw: number;
  regBonus: number;
  latestNotice: string;
}

export interface LiveActivityEntry {
  id: string;
  userLabel: string;
  category: 'Deposit' | 'Withdraw' | 'Team Commission';
  detail: string;
  amount: number;
  timeAgo: string;
}

export interface GiftCodeItem {
  id: string;
  code: string;
  amount: number;
  maxLimit: number;
  claimedCount: number;
  claimedBy?: string[];
  isActive: boolean;
  createdAt: string;
}

export interface AdminStats {
  totalUsers: number;
  bannedUsers: number;
  totalPackagesBought: number;
  totalInvestedVolume: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  totalDepositsApproved: number;
  totalDepositsApprovedCount?: number;
  totalRechargedUsers?: number;
  totalWithdrawalsApproved: number;
  storageMode: 'supabase' | 'local';
  supabaseRealtimeConnected: boolean;
}
