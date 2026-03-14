import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, limit, updateDoc, doc, getDocs, deleteDoc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Card, Button } from '../components/UI';
import { Trade, UserProfile, CompoundingPlan, CompoundingDay } from '../types';
import { TrendingUp, TrendingDown, Target, Zap, BarChart3, Wallet, ShieldCheck, X, ArrowRight, Trash2, ExternalLink, BarChart2, Shield, Minus, Brain, Trophy, AlertCircle, Lightbulb } from 'lucide-react';
import { format, isToday, startOfDay, subDays } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate, Link } from 'react-router-dom';

export default function Dashboard() {
  const navigate = useNavigate();
  const [trades, setTrades] = useState<Trade[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePlan, setActivePlan] = useState<CompoundingPlan | null>(null);
  const [planDays, setPlanDays] = useState<CompoundingDay[]>([]);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  useEffect(() => {
    if (!auth.currentUser) return;

    const tradesQuery = query(
      collection(db, `users/${auth.currentUser.uid}/trades`),
      orderBy('date', 'desc')
    );

    const unsubscribeTrades = onSnapshot(tradesQuery, (snapshot) => {
      const tradesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Trade));
      setTrades(tradesData);
      setLoading(false);
    });

    const unsubscribeProfile = onSnapshot(
      doc(db, 'users', auth.currentUser.uid),
      (docSnap) => {
        if (docSnap.exists()) {
          setProfile({ uid: docSnap.id, ...docSnap.data() } as UserProfile);
        }
      }
    );

    const plansQuery = query(collection(db, `users/${auth.currentUser.uid}/compoundingPlans`), limit(1));
    const unsubscribePlans = onSnapshot(plansQuery, async (snapshot) => {
      if (!snapshot.empty && auth.currentUser) {
        const plan = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as CompoundingPlan;
        setActivePlan(plan);
        
        // Fetch days for this plan
        const daysSnap = await getDocs(query(collection(db, `users/${auth.currentUser.uid}/compoundingPlans/${plan.id}/days`)));
        const days = daysSnap.docs.map(d => ({ id: d.id, ...d.data() } as CompoundingDay)).sort((a, b) => a.dayNumber - b.dayNumber);
        setPlanDays(days);
      }
    });

    return () => {
      unsubscribeTrades();
      unsubscribeProfile();
      unsubscribePlans();
    };
  }, []);

  const todayTrades = trades.filter(t => isToday(new Date(t.date)));
  const todayPnL = todayTrades.reduce((acc, t) => acc + t.netProfitLoss, 0);
  
  const winTrades = trades.filter(t => t.result === 'Win').length;
  const lossTrades = trades.filter(t => t.result === 'Loss').length;
  const winRate = trades.length > 0 ? (winTrades / trades.length) * 100 : 0;

  // Calculate daily target from plan or default settings
  let dailyTargetAmount = 0;
  if (activePlan && planDays.length > 0) {
    const currentDayIndex = activePlan.currentDay - 1;
    const currentDay = planDays[currentDayIndex];
    if (currentDay) {
      const prevDayBalance = currentDayIndex === 0 ? activePlan.startingBalance : planDays[currentDayIndex - 1].targetBalance;
      dailyTargetAmount = currentDay.targetBalance - prevDayBalance;
    }
  } else {
    if (profile?.dailyProfitTargetAmount && profile.dailyProfitTargetAmount > 0) {
      dailyTargetAmount = profile.dailyProfitTargetAmount;
    } else {
      const dailyTarget = profile?.dailyProfitTargetPercent || 5;
      dailyTargetAmount = (profile?.currentBalance || 0) * (dailyTarget / 100);
    }
  }

  const progress = dailyTargetAmount > 0 
    ? Math.min(Math.max((todayPnL / dailyTargetAmount) * 100, 0), 100)
    : 0;

  const maxLossReached = profile?.dailyMaxLossAmount ? Math.abs(todayPnL) >= profile.dailyMaxLossAmount && todayPnL < 0 : false;

  const isSubscriptionActive = () => {
    if (!profile) return false;
    if (profile.role === 'admin' || profile.email === 'johiruljahid48@gmail.com') return true;
    if (!profile.subscriptionExpiresAt) return false;
    return new Date(profile.subscriptionExpiresAt) > new Date();
  };

  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState({
    dailyProfitTargetPercent: 5,
    dailyProfitTargetAmount: 0,
    dailyMaxLossAmount: 100,
    currentBalance: 100,
    defaultRiskPercent: 1,
    defaultSlPips: 20,
  });

  // Psychology Summary
  const recentTrades = trades.slice(0, 20);
  const emotions = recentTrades.map(t => t.emotion).filter(Boolean);
  const topEmotion = emotions.length > 0 
    ? emotions.reduce((a, b, i, arr) => (arr.filter(v => v === a).length >= arr.filter(v => v === b).length ? a : b))
    : 'Neutral';

  const tips = [
    "Plan your trade and trade your plan.",
    "The market is a device for transferring money from the impatient to the patient.",
    "Risk management is the only thing you can control.",
    "Don't let a winning trade turn into a losing trade.",
    "Your discipline score is more important than your profit today."
  ];
  const [tip] = useState(tips[Math.floor(Math.random() * tips.length)]);

  const handleDelete = async (trade: Trade) => {
    if (!auth.currentUser) return;
    
    setDeleting(true);
    try {
      // 1. Delete the trade document
      await deleteDoc(doc(db, `users/${auth.currentUser.uid}/trades`, trade.id));
      
      // 2. Update user balance
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const currentBalance = userSnap.data().currentBalance || 0;
        const newBalance = currentBalance - trade.netProfitLoss;
        await updateDoc(userRef, { currentBalance: newBalance });
      }
      
      setSelectedTrade(null);
      setShowConfirmDelete(false);
    } catch (error) {
      console.error("Error deleting trade:", error);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (profile) {
      setSettings({
        dailyProfitTargetPercent: profile.dailyProfitTargetPercent || 5,
        dailyProfitTargetAmount: profile.dailyProfitTargetAmount || 0,
        dailyMaxLossAmount: profile.dailyMaxLossAmount || 100,
        currentBalance: profile.currentBalance || 100,
        defaultRiskPercent: profile.defaultRiskPercent || 1,
        defaultSlPips: profile.defaultSlPips || 20,
      });
    }
  }, [profile]);

  const handleSaveSettings = async () => {
    if (!auth.currentUser) return;
    
    if (!isSubscriptionActive()) {
      navigate('/subscription');
      return;
    }

    const userRef = doc(db, 'users', auth.currentUser.uid);
    await updateDoc(userRef, settings);
    setShowSettings(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-zinc-500 mt-1">Welcome back, trader. Here's your performance.</p>
        </div>
        <div className="flex items-center space-x-2">
          {!isSubscriptionActive() ? (
            <Link to="/subscription">
              <Button size="sm" className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 border-none shadow-lg shadow-pink-500/20">
                <ShieldCheck className="w-4 h-4 mr-2" />
                Subscribe Now
              </Button>
            </Link>
          ) : (
            <div className="px-4 py-2 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-bold text-blue-400">
                {profile?.role === 'admin' ? 'Admin Access' : `Active until ${profile?.subscriptionExpiresAt ? format(new Date(profile.subscriptionExpiresAt), 'MMM dd') : ''}`}
              </span>
            </div>
          )}
          <button 
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-xl bg-white/5 border border-white/5 text-zinc-400 hover:text-white transition-colors"
          >
            <Zap className="w-5 h-5" />
          </button>
          <div className="flex items-center space-x-2 bg-white/5 px-4 py-2 rounded-2xl border border-white/5">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-sm font-medium text-zinc-400">Live Market Tracking</span>
          </div>
        </div>
      </header>

      {/* Quick Setup for New Users */}
      {profile && profile.currentBalance === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <Card className="bg-gradient-to-r from-blue-500/10 to-indigo-500/10 border-blue-500/20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center space-x-4">
                <div className="p-4 rounded-2xl bg-blue-600 shadow-[0_0_20px_rgba(37,99,235,0.3)]">
                  <ShieldCheck className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Set Your Trading Capital</h3>
                  <p className="text-sm text-zinc-400">Start your journey by setting your initial balance.</p>
                </div>
              </div>
              <Button onClick={() => setShowSettings(true)} className="w-full md:w-auto px-8 py-4 bg-blue-600 hover:bg-blue-500">
                Setup Account Now
              </Button>
            </div>
          </Card>
        </motion.div>
      )}
      {showSettings && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowSettings(false)} />
          <Card className="w-full max-w-md relative z-10">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold">Trading Settings</h3>
              <button onClick={() => setShowSettings(false)}><X className="w-6 h-6 text-zinc-500" /></button>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Current Balance ($)</label>
                <input 
                  type="number" 
                  value={settings.currentBalance}
                  onChange={(e) => setSettings(prev => ({ ...prev, currentBalance: parseFloat(e.target.value) }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase">Profit Target (%)</label>
                  <input 
                    type="number" 
                    value={settings.dailyProfitTargetPercent}
                    onChange={(e) => setSettings(prev => ({ ...prev, dailyProfitTargetPercent: parseFloat(e.target.value) }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase">Fixed Target ($)</label>
                  <input 
                    type="number" 
                    value={settings.dailyProfitTargetAmount}
                    onChange={(e) => setSettings(prev => ({ ...prev, dailyProfitTargetAmount: parseFloat(e.target.value) }))}
                    placeholder="Optional"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Daily Max Loss ($)</label>
                <input 
                  type="number" 
                  value={settings.dailyMaxLossAmount}
                  onChange={(e) => setSettings(prev => ({ ...prev, dailyMaxLossAmount: parseFloat(e.target.value) }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase">Default Risk (%)</label>
                  <input 
                    type="number" 
                    value={settings.defaultRiskPercent}
                    onChange={(e) => setSettings(prev => ({ ...prev, defaultRiskPercent: parseFloat(e.target.value) }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase">Default SL (Pips)</label>
                  <input 
                    type="number" 
                    value={settings.defaultSlPips}
                    onChange={(e) => setSettings(prev => ({ ...prev, defaultSlPips: parseFloat(e.target.value) }))}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <Button onClick={handleSaveSettings} className="w-full mt-4">Save Settings</Button>
            </div>
          </Card>
        </div>
      )}

      {/* Max Loss Warning */}
      {maxLossReached && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-red-500/10 border border-red-500/20 rounded-3xl p-6 flex items-center space-x-4"
        >
          <div className="p-3 rounded-2xl bg-red-500/20 text-red-400">
            <X className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-red-400">Stop trading today!</h3>
            <p className="text-zinc-400">Your daily risk limit (${profile?.dailyMaxLossAmount}) has been reached. Protect your capital.</p>
          </div>
        </motion.div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card 
          className="relative group cursor-pointer hover:border-blue-500/30 transition-all"
          onClick={() => setShowSettings(true)}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400 group-hover:bg-blue-500/20 transition-colors">
              <Wallet className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Current Balance</span>
          </div>
          <div className="text-4xl font-bold tracking-tight">
            ${profile?.currentBalance?.toLocaleString() || '0.00'}
          </div>
          <div className="mt-4 flex items-center text-[10px] font-bold text-zinc-500 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
            Click to Update <ArrowRight className="w-3 h-3 ml-1" />
          </div>
          <div className="mt-4 flex items-center text-sm text-blue-400 font-medium">
            <TrendingUp className="w-4 h-4 mr-1" />
            <span>+12.5% this month</span>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <div className={cn(
              "p-3 rounded-2xl",
              todayPnL >= 0 ? "bg-blue-500/10 text-blue-400" : "bg-red-500/10 text-red-400"
            )}>
              {todayPnL >= 0 ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />}
            </div>
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Today's P/L</span>
          </div>
          <div className={cn(
            "text-4xl font-bold tracking-tight",
            todayPnL >= 0 ? "text-blue-400" : "text-red-400"
          )}>
            {todayPnL >= 0 ? '+' : ''}${todayPnL.toLocaleString()}
          </div>
          <div className="mt-4 text-sm text-zinc-500">
            Based on {todayTrades.length} trades today
          </div>
        </Card>

        <Card className="lg:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-cyan-500/10 text-cyan-400">
              <BarChart3 className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Win Rate</span>
          </div>
          <div className="text-4xl font-bold tracking-tight">
            {winRate.toFixed(1)}%
          </div>
          <div className="mt-4 flex items-center space-x-4 text-sm font-medium">
            <span className="text-blue-400">{winTrades} Wins</span>
            <span className="text-red-400">{lossTrades} Losses</span>
          </div>
        </Card>

        <Card className="lg:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-400">
              <Brain className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Psychology</span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-white">
            {topEmotion}
          </div>
          <div className="mt-4 text-sm text-zinc-500">
            Dominant state in last 20 trades
          </div>
        </Card>

        <Card className="lg:col-span-1 border-blue-500/20 bg-blue-500/5">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400">
              <Target className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Today's Target</span>
          </div>
          <div className="text-4xl font-bold tracking-tight text-blue-400">
            ${dailyTargetAmount.toLocaleString()}
          </div>
          <div className="mt-4 flex items-center text-[10px] font-bold text-blue-500/60 uppercase tracking-widest">
            {activePlan ? `Day ${activePlan.currentDay} of ${activePlan.totalDays}` : 'No active plan'}
          </div>
        </Card>
      </div>

      {/* Progress & Streak */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                <Target className="w-5 h-5" />
              </div>
              <h3 className="font-bold">Daily Target</h3>
            </div>
            <span className="text-sm font-bold text-blue-400">{progress.toFixed(0)}%</span>
          </div>
          
          <div className="relative h-32 flex items-center justify-center mb-6">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="50%"
                cy="50%"
                r="45"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                className="text-white/5"
              />
              <motion.circle
                cx="50%"
                cy="50%"
                r="45"
                fill="none"
                stroke="currentColor"
                strokeWidth="8"
                strokeDasharray="283"
                initial={{ strokeDashoffset: 283 }}
                animate={{ strokeDashoffset: 283 - (283 * progress) / 100 }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                className="text-blue-500"
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black tracking-tighter">${todayPnL.toLocaleString()}</span>
              <span className="text-[10px] font-bold text-zinc-500 uppercase">Earned</span>
            </div>
          </div>
          
          <div className="flex justify-between text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
            <span>Progress</span>
            <span>Goal: ${dailyTargetAmount.toLocaleString()}</span>
          </div>
        </Card>

        <Card className="lg:col-span-1">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 rounded-xl bg-orange-500/10 text-orange-400">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="font-bold">Streak</h3>
            </div>
            <span className="text-sm font-bold text-orange-400">{activePlan?.currentStreak || 0} Days</span>
          </div>
          
          <div className="grid grid-cols-7 gap-2 mb-6">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div 
                key={i} 
                className={cn(
                  "aspect-square rounded-xl flex items-center justify-center border transition-all duration-300",
                  i <= (activePlan?.currentStreak || 0) 
                    ? "bg-orange-500/20 border-orange-500/30 text-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.2)]" 
                    : "bg-white/5 border-white/5 text-zinc-600"
                )}
              >
                <Zap className={cn("w-4 h-4", i <= (activePlan?.currentStreak || 0) ? "fill-orange-400" : "")} />
              </div>
            ))}
          </div>
          <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center space-x-3">
            <Trophy className="w-5 h-5 text-yellow-500" />
            <div>
              <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Best Streak</div>
              <div className="text-sm font-bold">{activePlan?.bestStreak || 0} Trading Days</div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-1 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border-blue-500/20">
          <div className="flex items-center space-x-3 mb-6">
            <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400">
              <Lightbulb className="w-5 h-5" />
            </div>
            <h3 className="font-bold">Trading Tip</h3>
          </div>
          <p className="text-lg font-medium text-white leading-tight italic">
            "{tip}"
          </p>
          <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-blue-400" />
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Discipline Score</span>
            </div>
            <span className="text-xl font-black text-blue-400">{profile?.disciplineScore || 100}</span>
          </div>
        </Card>
      </div>

      {/* Recent Trades */}
      <Card className="p-0 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between">
          <h3 className="font-bold text-lg">Recent Trades</h3>
          <Link to="/history" className="text-sm text-blue-400 hover:text-blue-300 flex items-center">
            View All <ArrowRight className="w-4 h-4 ml-1" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider border-b border-white/5">
                <th className="px-6 py-4">Pair</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Result</th>
                <th className="px-6 py-4 text-right">P/L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {trades.slice(0, 5).map((trade) => (
                <tr 
                  key={trade.id} 
                  className="hover:bg-white/5 transition-colors cursor-pointer"
                  onClick={() => setSelectedTrade(trade)}
                >
                  <td className="px-6 py-4 font-bold">{trade.pair}</td>
                  <td className="px-6 py-4 text-sm text-zinc-400">{trade.type}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "text-[10px] px-2 py-1 rounded-lg font-bold uppercase tracking-wider",
                      trade.result === 'Win' ? "bg-blue-500/20 text-blue-400" :
                      trade.result === 'Loss' ? "bg-red-500/20 text-red-400" :
                      "bg-white/10 text-zinc-500"
                    )}>
                      {trade.result}
                    </span>
                  </td>
                  <td className={cn(
                    "px-6 py-4 text-right font-bold",
                    trade.netProfitLoss >= 0 ? "text-blue-400" : "text-red-400"
                  )}>
                    {trade.netProfitLoss >= 0 ? '+' : ''}${trade.netProfitLoss.toLocaleString()}
                  </td>
                </tr>
              ))}
              {trades.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-zinc-500">No trades recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Trade Details Modal */}
      <AnimatePresence>
        {selectedTrade && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/80 backdrop-blur-md" 
              onClick={() => !deleting && setSelectedTrade(null)} 
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-4xl bg-[#0a0a0c] border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl"
            >
              {/* Modal Header */}
              <div className="p-6 md:p-8 border-b border-white/5 flex items-center justify-between bg-white/5">
                <div className="flex items-center space-x-4">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center",
                    selectedTrade.result === 'Win' ? "bg-blue-500/10 text-blue-400" :
                    selectedTrade.result === 'Loss' ? "bg-red-500/10 text-red-400" :
                    "bg-zinc-500/10 text-zinc-400"
                  )}>
                    {selectedTrade.result === 'Win' ? <TrendingUp className="w-6 h-6" /> :
                     selectedTrade.result === 'Loss' ? <TrendingDown className="w-6 h-6" /> :
                     <Minus className="w-6 h-6" />}
                  </div>
                  <div>
                    <h2 className="text-2xl font-black tracking-tighter flex items-center space-x-3">
                      <span>{selectedTrade.pair}</span>
                      <span className={cn(
                        "text-xs px-3 py-1 rounded-full font-bold uppercase tracking-widest",
                        selectedTrade.type === 'Buy' ? "bg-blue-500/10 text-blue-400" : "bg-orange-500/10 text-orange-400"
                      )}>
                        {selectedTrade.type}
                      </span>
                    </h2>
                    <p className="text-zinc-500 text-sm font-medium">
                      {format(new Date(selectedTrade.date), 'MMMM dd, yyyy • HH:mm')}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedTrade(null)}
                  className="p-3 rounded-2xl bg-white/5 text-zinc-400 hover:text-white transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-6 md:p-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                  <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                    <div className="flex items-center space-x-2 text-zinc-500 mb-2">
                      <BarChart2 className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">P/L Result</span>
                    </div>
                    <div className={cn(
                      "text-3xl font-black tracking-tighter",
                      selectedTrade.netProfitLoss >= 0 ? "text-blue-400" : "text-red-400"
                    )}>
                      {selectedTrade.netProfitLoss >= 0 ? '+' : ''}${selectedTrade.netProfitLoss.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                    <div className="flex items-center space-x-2 text-zinc-500 mb-2">
                      <Shield className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Risk/Reward</span>
                    </div>
                    <div className="text-3xl font-black tracking-tighter text-white">
                      1:{selectedTrade.targetProfit / selectedTrade.stopLoss || 0}
                    </div>
                  </div>
                  <div className="p-6 rounded-3xl bg-white/5 border border-white/5">
                    <div className="flex items-center space-x-2 text-zinc-500 mb-2">
                      <Target className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Lot Size</span>
                    </div>
                    <div className="text-3xl font-black tracking-tighter text-white">
                      {selectedTrade.lotSize || 0}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                  <div className="space-y-4">
                    <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500">Trade Notes</h3>
                    <div className="p-6 rounded-3xl bg-white/5 border border-white/5 text-zinc-300 text-sm leading-relaxed italic">
                      {selectedTrade.notes || "No notes provided for this trade."}
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Balance Before</span>
                        <div className="font-bold text-zinc-400">${selectedTrade.balanceBefore.toLocaleString()}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Balance After</span>
                        <div className="font-bold text-zinc-400">${selectedTrade.balanceAfter.toLocaleString()}</div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-white/5 grid grid-cols-3 gap-4">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Emotion</span>
                        <div className="text-xs font-bold text-blue-400">{selectedTrade.emotion || 'Neutral'}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Discipline</span>
                        <div className="text-xs font-bold text-blue-400">{selectedTrade.discipline || 'High'}</div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-600">Confidence</span>
                        <div className="text-xs font-bold text-purple-400">{selectedTrade.confidence || 'High'}</div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500">Screenshots</h3>
                    <div className="grid grid-cols-2 gap-4">
                      {selectedTrade.entryScreenshotUrl ? (
                        <a 
                          href={selectedTrade.entryScreenshotUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="group relative aspect-video rounded-2xl overflow-hidden border border-white/5 bg-white/5"
                        >
                          <img 
                            src={selectedTrade.entryScreenshotUrl} 
                            alt="Entry" 
                            className="w-full h-full object-cover transition-transform group-hover:scale-110"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <ExternalLink className="w-5 h-5 text-white" />
                          </div>
                          <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg text-[8px] font-black text-white uppercase tracking-widest">Entry</div>
                        </a>
                      ) : (
                        <div className="aspect-video rounded-2xl bg-white/5 border border-dashed border-white/10 flex items-center justify-center text-[10px] font-black text-zinc-700 uppercase tracking-widest">No Entry Shot</div>
                      )}
                      
                      {selectedTrade.exitScreenshotUrl ? (
                        <a 
                          href={selectedTrade.exitScreenshotUrl} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="group relative aspect-video rounded-2xl overflow-hidden border border-white/5 bg-white/5"
                        >
                          <img 
                            src={selectedTrade.exitScreenshotUrl} 
                            alt="Exit" 
                            className="w-full h-full object-cover transition-transform group-hover:scale-110"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <ExternalLink className="w-5 h-5 text-white" />
                          </div>
                          <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg text-[8px] font-black text-white uppercase tracking-widest">Exit</div>
                        </a>
                      ) : (
                        <div className="aspect-video rounded-2xl bg-white/5 border border-dashed border-white/10 flex items-center justify-center text-[10px] font-black text-zinc-700 uppercase tracking-widest">No Exit Shot</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-6 md:p-8 border-t border-white/5 bg-white/5 flex items-center justify-between">
                <div className="flex items-center space-x-2 text-zinc-500">
                  <Shield className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-widest">Trade ID: {selectedTrade.id.slice(0, 8)}...</span>
                </div>
                <div className="flex items-center space-x-4">
                  {showConfirmDelete ? (
                    <div className="flex items-center space-x-3 bg-red-500/10 p-2 rounded-2xl border border-red-500/20">
                      <span className="text-[10px] font-black text-red-400 uppercase tracking-widest px-2">Confirm Delete?</span>
                      <Button 
                        variant="danger" 
                        size="sm"
                        onClick={() => handleDelete(selectedTrade)}
                        loading={deleting}
                      >
                        Yes, Delete
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => setShowConfirmDelete(false)}
                        disabled={deleting}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Button 
                        variant="ghost" 
                        onClick={() => setSelectedTrade(null)}
                        disabled={deleting}
                      >
                        Close
                      </Button>
                      <Button 
                        variant="danger" 
                        onClick={() => setShowConfirmDelete(true)}
                        disabled={deleting}
                        className="px-8"
                      >
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete Trade
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
