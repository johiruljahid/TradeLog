import React, { useState, useEffect } from 'react';
import { collection, addDoc, doc, updateDoc, increment, getDoc, setDoc, getDocs, query, where } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../firebase';
import { Card, Button } from '../components/UI';
import { Trade, TradeResult, TradeType, Emotion, CompoundingPlan, CompoundingDay, UserProfile, TradingRule } from '../types';
import { Camera, Save, X, Check, Star, ShieldAlert, TrendingUp as TrendUp, BarChart, Info, Percent, Calculator, Activity, ShieldCheck, AlertTriangle } from 'lucide-react';
import { cn } from '../lib/utils';
import { useNavigate } from 'react-router-dom';
import { useSubscription } from '../hooks/useSubscription';
import { isSameDay, parseISO } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

export default function AddTrade() {
  const navigate = useNavigate();
  const { isSubscribed, userProfile } = useSubscription();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().slice(0, 16),
    pair: 'XAUUSD',
    type: 'Buy' as TradeType,
    balanceBefore: 0,
    amount: 0,
    targetProfit: 0,
    stopLoss: 0,
    result: 'Win' as TradeResult,
    strategy: '',
    confirmationCandle: '',
    timeframe: 'M15',
    entryReason: '',
    exitReason: '',
    emotion: 'Neutral' as Emotion,
    discipline: 'High' as 'High' | 'Medium' | 'Low',
    confidence: 'High' as 'High' | 'Medium' | 'Low',
    rating: 5,
    notes: '',
    riskPercent: 1,
    slPips: 20,
    lotSize: 0.01,
  });

  const [riskAmount, setRiskAmount] = useState(0);
  const [rewardAmount, setRewardAmount] = useState(0);
  const [rrRatio, setRrRatio] = useState(0);

  const [entryImage, setEntryImage] = useState<File | null>(null);
  const [exitImage, setExitImage] = useState<File | null>(null);

  const [activePlans, setActivePlans] = useState<{plan: CompoundingPlan, days: CompoundingDay[]}[]>([]);
  const [todayTarget, setTodayTarget] = useState(0);
  const [rules, setRules] = useState<TradingRule[]>([]);
  const [confirmedRules, setConfirmedRules] = useState<string[]>([]);
  const [showRulesCheck, setShowRulesCheck] = useState(false);

  useEffect(() => {
    if (userProfile) {
      let defaultTarget = 0;
      if (userProfile.dailyProfitTargetAmount && userProfile.dailyProfitTargetAmount > 0) {
        defaultTarget = userProfile.dailyProfitTargetAmount;
      } else {
        defaultTarget = (userProfile.currentBalance || 0) * ((userProfile.dailyProfitTargetPercent || 5) / 100);
      }

      setFormData(prev => ({ 
        ...prev, 
        balanceBefore: userProfile.currentBalance || 0,
        targetProfit: parseFloat(defaultTarget.toFixed(2)),
        stopLoss: userProfile.dailyMaxLossAmount || 0,
        riskPercent: userProfile.defaultRiskPercent || 1,
        slPips: userProfile.defaultSlPips || 20
      }));
    }
  }, [userProfile]);

  useEffect(() => {
    const fetchData = async () => {
      if (!auth.currentUser) return;
      
      // Fetch plans
      const plansSnap = await getDocs(query(collection(db, `users/${auth.currentUser.uid}/compoundingPlans`)));
      const plansWithDays = await Promise.all(plansSnap.docs.map(async (planDoc) => {
        const plan = { id: planDoc.id, ...planDoc.data() } as CompoundingPlan;
        const daysSnap = await getDocs(query(collection(db, `users/${auth.currentUser.uid}/compoundingPlans/${plan.id}/days`)));
        const days = daysSnap.docs.map(d => ({ id: d.id, ...d.data() } as CompoundingDay)).sort((a, b) => a.dayNumber - b.dayNumber);
        return { plan, days };
      }));
      setActivePlans(plansWithDays);

      // Fetch active rules
      const rulesSnap = await getDocs(query(
        collection(db, `users/${auth.currentUser.uid}/rules`),
        where('isActive', '==', true)
      ));
      setRules(rulesSnap.docs.map(d => ({ id: d.id, ...d.data() } as TradingRule)));
    };
    fetchData();
  }, []);

  // Auto-update target profit when date changes
  useEffect(() => {
    if (activePlans.length === 0) return;

    const selectedDate = parseISO(formData.date);
    
    for (const { plan, days } of activePlans) {
      const dayIndex = days.findIndex(d => isSameDay(parseISO(d.date), selectedDate));
      if (dayIndex !== -1) {
        const currentDay = days[dayIndex];
        const prevDayBalance = dayIndex === 0 ? plan.startingBalance : days[dayIndex - 1].targetBalance;
        const targetProfit = currentDay.targetBalance - prevDayBalance;
        
        setTodayTarget(parseFloat(targetProfit.toFixed(2)));
        setFormData(prev => ({ 
          ...prev, 
          targetProfit: parseFloat(targetProfit.toFixed(2))
        }));
        break;
      }
    }
  }, [formData.date, activePlans]);

  // Risk Management Calculations
  useEffect(() => {
    const risk = (formData.balanceBefore * formData.riskPercent) / 100;
    setRiskAmount(risk);
    
    // Simple Lot Size Calculation (Standard Lot = 100,000 units, Pip = 0.0001 for most pairs)
    // For simplicity, we assume 1 pip = $10 for 1 standard lot
    const calculatedLotSize = formData.slPips > 0 ? risk / (formData.slPips * 10) : 0;
    
    setFormData(prev => ({ ...prev, lotSize: parseFloat(calculatedLotSize.toFixed(2)) }));
    
    if (formData.stopLoss > 0) {
      const rr = formData.targetProfit / formData.stopLoss;
      setRrRatio(parseFloat(rr.toFixed(2)));
    }
  }, [formData.riskPercent, formData.slPips, formData.balanceBefore, formData.targetProfit, formData.stopLoss]);
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: ['balanceBefore', 'amount', 'targetProfit', 'stopLoss', 'rating', 'riskPercent', 'slPips'].includes(name) 
        ? (parseFloat(value) || 0)
        : value
    }));
  };

  const handleUpload = async (file: File, path: string) => {
    const storageRef = ref(storage, `trades/${auth.currentUser?.uid}/${Date.now()}_${path}`);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    // Subscription Check
    if (!isSubscribed) {
      navigate('/subscription');
      return;
    }

    // Strict Rules Check
    if (rules.length > 0 && confirmedRules.length < rules.length) {
      setShowRulesCheck(true);
      return;
    }

    setLoading(true);

    try {
      let entryUrl = '';
      let exitUrl = '';

      if (entryImage) entryUrl = await handleUpload(entryImage, 'entry');
      if (exitImage) exitUrl = await handleUpload(exitImage, 'exit');

      const netProfitLoss = formData.result === 'Win' ? formData.targetProfit : formData.result === 'Loss' ? -formData.stopLoss : 0;
      const balanceAfter = formData.balanceBefore + netProfitLoss;

      const tradeData: Omit<Trade, 'id'> = {
        ...formData,
        userId: auth.currentUser.uid,
        entryScreenshotUrl: entryUrl,
        exitScreenshotUrl: exitUrl,
        netProfitLoss,
        balanceAfter,
      };

      await addDoc(collection(db, `users/${auth.currentUser.uid}/trades`), tradeData);
      
      // Update user balance
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        await updateDoc(userRef, { currentBalance: balanceAfter });
      } else {
        await setDoc(userRef, { 
          uid: auth.currentUser.uid, 
          email: auth.currentUser.email,
          currentBalance: balanceAfter,
          dailyProfitTargetPercent: 5,
          dailyMaxLossAmount: 100,
          disciplineScore: 100
        });
      }

      navigate('/history');
    } catch (error) {
      console.error("Error adding trade:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-4xl font-black tracking-tighter bg-gradient-to-r from-white to-zinc-500 bg-clip-text text-transparent">
            SMART TRADE LOG
          </h1>
          <p className="text-zinc-500 mt-1 font-medium">Precision money management & risk analysis.</p>
        </div>
        <div className="flex items-center space-x-3">
          <div className="px-4 py-2 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-bold text-blue-400 uppercase tracking-widest">Safe Mode Active</span>
          </div>
        </div>
      </motion.div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Trade Entry */}
          <div className="lg:col-span-2 space-y-8">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card className="relative overflow-hidden border-white/10 bg-zinc-900/50 backdrop-blur-xl shadow-2xl">
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                  <TrendUp className="w-32 h-32" />
                </div>
                
                <div className="flex items-center space-x-3 mb-8 border-b border-white/5 pb-6">
                  <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400 shadow-[0_0_20px_rgba(59,130,246,0.2)]">
                    <Activity className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Execution Details</h3>
                    <p className="text-xs text-zinc-500 font-medium">Market entry parameters</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Date & Time</label>
                      <input 
                        type="datetime-local" 
                        name="date"
                        value={formData.date}
                        onChange={handleInputChange}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all shadow-inner"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Asset Pair</label>
                        <input 
                          type="text" 
                          name="pair"
                          value={formData.pair}
                          onChange={handleInputChange}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold focus:outline-none focus:border-blue-500 transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Timeframe</label>
                        <select 
                          name="timeframe"
                          value={formData.timeframe}
                          onChange={handleInputChange}
                          className="w-full bg-blue-500/10 border border-blue-500/30 rounded-2xl px-5 py-4 text-sm font-bold text-blue-400 focus:outline-none focus:border-blue-500 transition-all appearance-none cursor-pointer hover:bg-blue-500/20"
                        >
                          {['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'].map(tf => (
                            <option key={tf} value={tf} className="bg-zinc-900 text-white">{tf}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Order Type</label>
                        <div className="flex p-1 bg-white/5 rounded-2xl border border-white/10">
                          {(['Buy', 'Sell'] as TradeType[]).map(type => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setFormData(prev => ({ ...prev, type }))}
                              className={cn(
                                "flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all",
                                formData.type === type 
                                  ? type === 'Buy' ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "bg-red-500 text-white shadow-lg shadow-red-500/20"
                                  : "text-zinc-500 hover:text-white"
                              )}
                            >
                              {type}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Strategy</label>
                        <input 
                          type="text" 
                          name="strategy"
                          value={formData.strategy}
                          onChange={handleInputChange}
                          placeholder="SMC / ICT"
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-blue-500 transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="p-6 rounded-3xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-white/10 space-y-4 shadow-xl">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-zinc-400 uppercase tracking-widest">Risk Analysis</h4>
                        <Calculator className="w-4 h-4 text-blue-400" />
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-bold uppercase">Risk Amount</span>
                          <div className="text-lg font-black text-red-400">${riskAmount.toLocaleString()}</div>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[10px] text-zinc-500 font-bold uppercase">Reward Ratio</span>
                          <div className="text-lg font-black text-blue-400">{rrRatio}:1</div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase">
                          <span className="text-zinc-500">Recommended Lot Size</span>
                          <span className="text-blue-400">{formData.lotSize} Lots</span>
                        </div>
                        <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(formData.lotSize * 100, 100)}%` }}
                            className="h-full bg-blue-500"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Risk per Trade (%)</label>
                        <div className="relative">
                          <input 
                            type="number" 
                            name="riskPercent"
                            value={formData.riskPercent}
                            onChange={handleInputChange}
                            step="0.1"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold focus:outline-none focus:border-blue-500 transition-all"
                          />
                          <Percent className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">SL Distance (Pips)</label>
                        <input 
                          type="number" 
                          name="slPips"
                          value={formData.slPips}
                          onChange={handleInputChange}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold focus:outline-none focus:border-blue-500 transition-all"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card className="border-white/10 bg-zinc-900/50 backdrop-blur-xl">
                <div className="flex items-center space-x-3 mb-8 border-b border-white/5 pb-6">
                  <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400">
                    <BarChart className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Financial Targets</h3>
                    <p className="text-xs text-zinc-500 font-medium">Profit & Loss objectives</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Current Balance</label>
                    <div className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-zinc-400">
                      ${formData.balanceBefore.toLocaleString()}
                    </div>
                    <p className="text-[10px] text-zinc-600 font-medium italic">Auto-synced from profile</p>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em]">Today's Target ($)</label>
                    <div className="relative">
                      <input 
                        type="number" 
                        name="targetProfit"
                        value={formData.targetProfit}
                        onChange={handleInputChange}
                        className="w-full bg-blue-500/5 border border-blue-500/20 rounded-2xl px-5 py-4 text-sm font-bold text-blue-400 focus:outline-none focus:border-blue-500 transition-all"
                      />
                      {todayTarget > 0 && (
                        <div className="absolute -top-2 -right-2 px-2 py-1 bg-blue-500 text-[8px] font-black text-white rounded-lg shadow-lg uppercase">
                          Plan Target
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-red-500 uppercase tracking-[0.2em]">Stop Loss ($)</label>
                    <input 
                      type="number" 
                      name="stopLoss"
                      value={formData.stopLoss}
                      onChange={handleInputChange}
                      className="w-full bg-red-500/5 border border-red-500/20 rounded-2xl px-5 py-4 text-sm font-bold text-red-400 focus:outline-none focus:border-red-500 transition-all"
                    />
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>

          {/* Right Column: Analysis & Screenshots */}
          <div className="space-y-8">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card className="border-white/10 bg-zinc-900/50 backdrop-blur-xl">
                <h3 className="text-lg font-bold mb-6 flex items-center">
                  <Info className="w-5 h-5 mr-2 text-blue-400" />
                  Psychology
                </h3>
                
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Trade Outcome</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Win', 'Loss', 'Breakeven'] as TradeResult[]).map(res => (
                        <button
                          key={res}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, result: res }))}
                          className={cn(
                            "py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border",
                            formData.result === res 
                              ? res === 'Win' ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20" 
                                : res === 'Loss' ? "bg-red-500 border-red-500 text-white shadow-lg shadow-red-500/20"
                                : "bg-zinc-500 border-zinc-500 text-white"
                              : "bg-white/5 border-white/5 text-zinc-500 hover:bg-white/10"
                          )}
                        >
                          {res}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Emotional State</label>
                    <div className="grid grid-cols-3 gap-2">
                      {['Confident', 'Fear', 'FOMO', 'Revenge', 'Neutral'].map(e => (
                        <button
                          key={e}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, emotion: e as Emotion }))}
                          className={cn(
                            "py-2 rounded-xl text-[8px] font-black uppercase tracking-widest transition-all border",
                            formData.emotion === e 
                              ? "bg-blue-500 border-blue-500 text-white shadow-lg shadow-blue-500/20" 
                              : "bg-white/5 border-white/5 text-zinc-500 hover:bg-white/10"
                          )}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Discipline</label>
                      <select 
                        name="discipline"
                        value={formData.discipline}
                        onChange={handleInputChange}
                        className="w-full bg-indigo-500/10 border border-indigo-500/30 rounded-2xl px-4 py-3 text-xs font-bold text-indigo-400 focus:outline-none focus:border-indigo-500 transition-all cursor-pointer hover:bg-indigo-500/20"
                      >
                        {['High', 'Medium', 'Low'].map(d => (
                          <option key={d} value={d} className="bg-zinc-900 text-white">{d}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Confidence</label>
                      <select 
                        name="confidence"
                        value={formData.confidence}
                        onChange={handleInputChange}
                        className="w-full bg-purple-500/10 border border-purple-500/30 rounded-2xl px-4 py-3 text-xs font-bold text-purple-400 focus:outline-none focus:border-purple-500 transition-all cursor-pointer hover:bg-purple-500/20"
                      >
                        {['High', 'Medium', 'Low'].map(c => (
                          <option key={c} value={c} className="bg-zinc-900 text-white">{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Trade Quality</label>
                    <div className="flex items-center justify-center space-x-2 py-2">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, rating: star }))}
                          className={cn(
                            "p-1 transition-all duration-300 transform hover:scale-125",
                            formData.rating >= star ? "text-yellow-400" : "text-zinc-700"
                          )}
                        >
                          <Star className={cn("w-8 h-8", formData.rating >= star ? "fill-yellow-400" : "")} />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </Card>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card className="border-white/10 bg-zinc-900/50 backdrop-blur-xl">
                <h3 className="text-lg font-bold mb-6 flex items-center">
                  <Camera className="w-5 h-5 mr-2 text-blue-400" />
                  Visual Evidence
                </h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Entry View</label>
                    <label className="group relative flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-white/10 rounded-3xl cursor-pointer hover:border-blue-500/50 hover:bg-blue-500/5 transition-all overflow-hidden">
                      {entryImage ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-blue-500/10">
                          <Check className="w-8 h-8 text-blue-400" />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <Camera className="w-6 h-6 text-zinc-500 group-hover:text-blue-400 transition-colors" />
                          <span className="text-[10px] text-zinc-500 mt-2 font-bold uppercase">Upload</span>
                        </div>
                      )}
                      <input type="file" className="hidden" onChange={(e) => setEntryImage(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Exit View</label>
                    <label className="group relative flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-white/10 rounded-3xl cursor-pointer hover:border-blue-500/50 hover:bg-blue-500/5 transition-all overflow-hidden">
                      {exitImage ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-blue-500/10">
                          <Check className="w-8 h-8 text-blue-400" />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <Camera className="w-6 h-6 text-zinc-500 group-hover:text-blue-400 transition-colors" />
                          <span className="text-[10px] text-zinc-500 mt-2 font-bold uppercase">Upload</span>
                        </div>
                      )}
                      <input type="file" className="hidden" onChange={(e) => setExitImage(e.target.files?.[0] || null)} />
                    </label>
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>

        {/* Bottom Section: Notes */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <Card className="border-white/10 bg-zinc-900/50 backdrop-blur-xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Entry Logic</label>
                <textarea 
                  name="entryReason"
                  value={formData.entryReason}
                  onChange={handleInputChange}
                  rows={4}
                  placeholder="Why did you enter this trade?"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                />
              </div>
              <div className="space-y-4">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Exit Logic</label>
                <textarea 
                  name="exitReason"
                  value={formData.exitReason}
                  onChange={handleInputChange}
                  rows={4}
                  placeholder="Why did you exit this trade?"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                />
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Action Buttons */}
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="flex flex-col md:flex-row gap-4"
        >
          <Button 
            type="button" 
            variant="secondary" 
            className="flex-1 py-6 rounded-3xl border-white/10 hover:bg-white/10 transition-all"
            onClick={() => navigate(-1)}
          >
            Discard Log
          </Button>
          <Button 
            type="submit" 
            className="flex-[2] py-6 rounded-3xl bg-gradient-to-r from-blue-600 to-blue-400 hover:from-blue-500 hover:to-blue-300 shadow-[0_10px_30px_rgba(37,99,235,0.3)] transition-all transform hover:scale-[1.02] active:scale-[0.98]" 
            loading={loading}
          >
            <Save className="w-5 h-5 mr-2" />
            Commit to Journal
          </Button>
        </motion.div>
      </form>

      {/* Rules Confirmation Modal */}
      <AnimatePresence>
        {showRulesCheck && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="w-full max-w-lg"
            >
              <Card className="border-blue-500/30 bg-zinc-900 shadow-2xl">
                <div className="flex items-center space-x-3 mb-6 border-b border-white/5 pb-4">
                  <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">ট্রেডিং নিয়মাবলী নিশ্চিত করুন</h3>
                    <p className="text-xs text-zinc-500">ট্রেড সেভ করার আগে সব নিয়ম মেনেছেন কিনা নিশ্চিত করুন।</p>
                  </div>
                </div>

                <div className="space-y-3 mb-8 max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                  {rules.map((rule) => (
                    <button
                      key={rule.id}
                      type="button"
                      onClick={() => {
                        if (confirmedRules.includes(rule.id)) {
                          setConfirmedRules(prev => prev.filter(id => id !== rule.id));
                        } else {
                          setConfirmedRules(prev => [...prev, rule.id]);
                        }
                      }}
                      className={cn(
                        "w-full flex items-start space-x-3 p-4 rounded-2xl border transition-all text-left",
                        confirmedRules.includes(rule.id)
                          ? "bg-blue-500/10 border-blue-500/30 text-blue-400"
                          : "bg-white/5 border-white/5 text-zinc-400 hover:bg-white/10"
                      )}
                    >
                      <div className={cn(
                        "mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-colors",
                        confirmedRules.includes(rule.id) ? "bg-blue-500 border-blue-500" : "border-zinc-700"
                      )}>
                        {confirmedRules.includes(rule.id) && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <span className="text-sm font-medium">{rule.text}</span>
                    </button>
                  ))}
                </div>

                <div className="flex gap-4">
                  <Button 
                    variant="secondary" 
                    className="flex-1 py-4 rounded-2xl"
                    onClick={() => setShowRulesCheck(false)}
                  >
                    বাতিল
                  </Button>
                  <Button 
                    className="flex-[2] py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={confirmedRules.length < rules.length}
                    onClick={handleSubmit}
                  >
                    আমি সব নিয়ম মেনেছি
                  </Button>
                </div>

                {confirmedRules.length < rules.length && (
                  <div className="mt-4 flex items-center justify-center space-x-2 text-red-400">
                    <AlertTriangle className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">বাকি আছে: {rules.length - confirmedRules.length} টি নিয়ম</span>
                  </div>
                )}
              </Card>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
