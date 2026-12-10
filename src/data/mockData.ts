import {
  ActivePlan,
  BankWallet,
  CommunityMessage,
  InvestmentPlan,
  NoticeItem,
  TransactionRecord,
  UserAccount,
} from '../types';

export const USER_AVATAR = '/src/assets/images/cartoon_member_avatar_1796918562954.jpg';

export const MIN_DEPOSIT = 600;
export const MIN_WITHDRAW = 160;
export const REGISTRATION_BONUS = 60;

export const COMMISSION_RATES = {
  level1: 0.21, // 21%
  level2: 0.03, // 3%
  level3: 0.01, // 1%
};

export const INITIAL_USER: UserAccount = {
  id: 'NE74259',
  name: 'Nayem Hasan',
  phone: '1784521144',
  maskedPhone: '178****144',
  countryCode: '+880',
  avatar: USER_AVATAR,
  verified: true,
  status: 'Active',
  mainBalance: REGISTRATION_BONUS,
  profitBalance: 0.0,
  bonusBalance: 0.0,
  investedBalance: 0.0,
  rechargeBalance: 0.0,
  inviteCode: '239536979',
  invitesCount: 1,
  teamEarned: 0.0,
  teamEarnedToday: 0.0,
};

export const INITIAL_PLANS: InvestmentPlan[] = [
  {
    id: 'santander-a',
    title: 'Santander A',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/src/assets/images/plan_bank_atm_1796905141591.jpg',
    price: 500,
    dailyIncome: 120,
    cycleDays: 120,
    totalIncome: 14400,
    maxLimit: 20,
    purchasedCount: 0,
  },
  {
    id: 'santander-b',
    title: 'Santander B',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/src/assets/images/plan_bank_building_1796905141906.jpg',
    price: 1950,
    dailyIncome: 540,
    cycleDays: 130,
    totalIncome: 70200,
    maxLimit: 20,
    purchasedCount: 0,
  },
  {
    id: 'santander-c',
    title: 'Santander C',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/src/assets/images/plan_financial_tower_1796905141666.jpg',
    price: 5200,
    dailyIncome: 1560,
    cycleDays: 140,
    totalIncome: 218400,
    maxLimit: 20,
    purchasedCount: 0,
  },
  {
    id: 'santander-d',
    title: 'Santander D',
    subtitleBn: 'দৈনিক আয় দৈনিক উত্তোলন',
    image: '/src/assets/images/plan_bank_atm_1796905141591.jpg',
    price: 12500,
    dailyIncome: 3900,
    cycleDays: 150,
    totalIncome: 585000,
    maxLimit: 20,
    purchasedCount: 0,
  },
];

export const INITIAL_ACTIVE_PLANS: ActivePlan[] = [];

export const INITIAL_RECORDS: TransactionRecord[] = [
  {
    id: 'TXN-90142',
    type: 'bonus',
    title: 'Registration Bonus',
    method: 'System Credit',
    amount: REGISTRATION_BONUS,
    status: 'Completed',
    timestamp: 'Today, 12:15 PM',
    isCredit: true,
  },
];

export const INITIAL_WALLETS: BankWallet[] = [];

export const INITIAL_NOTICES: NoticeItem[] = [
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

export const INITIAL_COMMUNITY_MESSAGES: CommunityMessage[] = [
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
