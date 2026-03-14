export type TradeResult = 'Win' | 'Loss' | 'Breakeven';
export type TradeType = 'Buy' | 'Sell';
export type Emotion = 'Confident' | 'Fear' | 'FOMO' | 'Revenge' | 'Neutral';

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  currentBalance: number;
  dailyProfitTargetPercent: number;
  dailyProfitTargetAmount?: number;
  dailyMaxLossAmount: number;
  disciplineScore: number;
  defaultRiskPercent?: number;
  defaultSlPips?: number;
  role?: 'user' | 'admin';
  subscriptionExpiresAt?: string;
  createdAt?: string;
}

export interface Payment {
  id: string;
  userId: string;
  userEmail: string;
  userName?: string;
  amount: number;
  trxId: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  approvedAt?: string;
}

export interface Trade {
  id: string;
  userId: string;
  date: string;
  pair: string;
  type: TradeType;
  balanceBefore: number;
  amount: number;
  targetProfit: number;
  stopLoss: number;
  result: TradeResult;
  strategy: string;
  confirmationCandle: string;
  timeframe: string;
  entryReason: string;
  exitReason: string;
  emotion: Emotion;
  rating: number;
  notes: string;
  entryScreenshotUrl?: string;
  exitScreenshotUrl?: string;
  netProfitLoss: number;
  balanceAfter: number;
}

export interface CompoundingPlan {
  id: string;
  userId: string;
  name: string;
  startingBalance: number;
  dailyTargetPercent: number;
  totalDays: number;
  startDate: string;
  currentStreak: number;
  bestStreak: number;
  currentDay: number;
}

export interface CompoundingDay {
  id: string;
  planId: string;
  dayNumber: number;
  targetBalance: number;
  status: 'Done' | 'Failed' | 'Pending';
  date: string;
}

export interface TradingRule {
  id: string;
  userId: string;
  text: string;
  category: 'Risk' | 'Psychology' | 'Technical' | 'General';
  isActive: boolean;
  createdAt: string;
}

export interface Strategy {
  id: string;
  userId: string;
  name: string;
  description: string;
  screenshotUrl?: string;
  rules: string[];
  createdAt: string;
}
