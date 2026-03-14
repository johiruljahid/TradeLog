import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useSubscription } from '../hooks/useSubscription';
import { Card, Button } from '../components/UI';
import { CompoundingPlan, CompoundingDay } from '../types';
import { Calculator as CalcIcon, Plus, Check, X, Trash2, Calendar, Zap, Minus, Trophy, ShieldCheck, Crown } from 'lucide-react';
import { cn } from '../lib/utils';
import { format, addDays, isSameDay } from 'date-fns';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'motion/react';

export default function Calculator() {
  const { isSubscribed } = useSubscription();
  const [plans, setPlans] = useState<CompoundingPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<CompoundingPlan | null>(null);
  const [days, setDays] = useState<CompoundingDay[]>([]);
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [newPlan, setNewPlan] = useState({
    name: 'My Growth Plan',
    startingBalance: 100,
    dailyTargetPercent: 5,
    totalDays: 30,
  });

  useEffect(() => {
    if (!auth.currentUser) return;

    const plansQuery = query(collection(db, `users/${auth.currentUser.uid}/compoundingPlans`));
    const unsubscribe = onSnapshot(plansQuery, (snapshot) => {
      const plansData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CompoundingPlan));
      setPlans(plansData);
      if (plansData.length > 0 && !selectedPlan) {
        setSelectedPlan(plansData[0]);
      }
    });

    return () => unsubscribe();
  }, [selectedPlan]);

  useEffect(() => {
    if (!auth.currentUser || !selectedPlan) return;

    const daysQuery = query(collection(db, `users/${auth.currentUser.uid}/compoundingPlans/${selectedPlan.id}/days`));
    const unsubscribe = onSnapshot(daysQuery, (snapshot) => {
      const daysData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CompoundingDay));
      setDays(daysData.sort((a, b) => a.dayNumber - b.dayNumber));
    });

    return () => unsubscribe();
  }, [selectedPlan]);

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    if (!isSubscribed) {
      window.location.href = '/subscription';
      return;
    }

    const planData: Omit<CompoundingPlan, 'id'> = {
      ...newPlan,
      userId: auth.currentUser.uid,
      startDate: new Date().toISOString(),
      currentStreak: 0,
      bestStreak: 0,
      currentDay: 1,
    };

    const planRef = await addDoc(collection(db, `users/${auth.currentUser.uid}/compoundingPlans`), planData);
    
    // Generate days
    let currentBalance = newPlan.startingBalance;
    for (let i = 1; i <= newPlan.totalDays; i++) {
      const targetBalance = currentBalance * (1 + newPlan.dailyTargetPercent / 100);
      await addDoc(collection(db, `users/${auth.currentUser.uid}/compoundingPlans/${planRef.id}/days`), {
        planId: planRef.id,
        dayNumber: i,
        targetBalance,
        status: 'Pending',
        date: addDays(new Date(), i - 1).toISOString(),
        isFrozen: false,
      });
      currentBalance = targetBalance;
    }

    setShowNewPlan(false);
  };

  const handleUpdateDayStatus = async (dayId: string, status: 'Done' | 'Failed' | 'Pending') => {
    if (!auth.currentUser || !selectedPlan) return;
    const dayRef = doc(db, `users/${auth.currentUser.uid}/compoundingPlans/${selectedPlan.id}/days`, dayId);
    
    // Freeze the day if it's being marked as Done or Failed
    const isFrozen = status !== 'Pending';
    await updateDoc(dayRef, { status, isFrozen });

    // Recalculate streaks
    const updatedDays = days.map(d => d.id === dayId ? { ...d, status } : d);
    let currentStreak = 0;
    let bestStreak = selectedPlan.bestStreak || 0;

    for (const day of updatedDays) {
      if (day.status === 'Done') {
        currentStreak++;
      } else if (day.status === 'Failed') {
        currentStreak = 0;
      } else {
        // Pending days don't break the streak but stop the count
        break;
      }
      if (currentStreak > bestStreak) {
        bestStreak = currentStreak;
      }
    }

    const planRef = doc(db, `users/${auth.currentUser.uid}/compoundingPlans`, selectedPlan.id);
    
    // If marking as Done, increment currentDay if it's the current day
    let nextDay = selectedPlan.currentDay;
    const dayObj = days.find(d => d.id === dayId);
    if (status === 'Done' && dayObj && dayObj.dayNumber === selectedPlan.currentDay) {
      nextDay = Math.min(selectedPlan.totalDays, selectedPlan.currentDay + 1);
    }

    await updateDoc(planRef, { currentStreak, bestStreak, currentDay: nextDay });

    // Check for plan completion
    if (updatedDays.every(d => d.status === 'Done')) {
      setShowCelebration(true);
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#3b82f6', '#6366f1', '#f59e0b']
      });
    }

    // Update user discipline score
    const totalDaysAcrossPlans = plans.reduce((acc, p) => acc + p.totalDays, 0);
    const totalDoneDays = plans.reduce((acc, p) => acc + (p.id === selectedPlan.id ? updatedDays : []).filter(d => d.status === 'Done').length, 0);
    // This is a bit complex to calculate perfectly without fetching all days for all plans, 
    // so let's just use the current plan's progress for now as a proxy.
    const currentPlanProgress = (updatedDays.filter(d => d.status === 'Done').length / updatedDays.length) * 100;
    const userRef = doc(db, 'users', auth.currentUser.uid);
    await updateDoc(userRef, { disciplineScore: Math.round(currentPlanProgress) });
  };

  const completedDays = days.filter(d => d.status === 'Done').length;
  const progress = days.length > 0 ? (completedDays / days.length) * 100 : 0;

  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeletePlan = async () => {
    if (!auth.currentUser || !selectedPlan) return;
    await deleteDoc(doc(db, `users/${auth.currentUser.uid}/compoundingPlans`, selectedPlan.id));
    setSelectedPlan(null);
    setIsDeleting(false);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Compounding</h1>
          <p className="text-zinc-500 mt-1">Plan your growth and track your discipline daily.</p>
        </div>
        <Button onClick={() => {
          if (!isSubscribed) {
            window.location.href = '/subscription';
            return;
          }
          setShowNewPlan(true);
        }} className="flex items-center space-x-2">
          <Plus className="w-5 h-5" />
          <span>New Plan</span>
        </Button>
      </header>

      {showNewPlan && (
        <Card className="p-6 border-blue-500/20 bg-blue-500/5">
          <form onSubmit={handleCreatePlan} className="space-y-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-lg font-bold">Create Growth Plan</h3>
              <button type="button" onClick={() => setShowNewPlan(false)}><X className="w-6 h-6 text-zinc-500" /></button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Plan Name</label>
                <input 
                  type="text" 
                  value={newPlan.name}
                  onChange={(e) => setNewPlan(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Starting Balance ($)</label>
                <input 
                  type="number" 
                  value={newPlan.startingBalance}
                  onChange={(e) => setNewPlan(prev => ({ ...prev, startingBalance: parseFloat(e.target.value) || 0 }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Daily Target (%)</label>
                <input 
                  type="number" 
                  value={newPlan.dailyTargetPercent}
                  onChange={(e) => setNewPlan(prev => ({ ...prev, dailyTargetPercent: parseFloat(e.target.value) || 0 }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase">Total Days</label>
                <input 
                  type="number" 
                  value={newPlan.totalDays}
                  onChange={(e) => setNewPlan(prev => ({ ...prev, totalDays: parseInt(e.target.value) || 0 }))}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-500">Generate Compounding Plan</Button>
          </form>
        </Card>
      )}

      {plans.length > 0 ? (
        <div className="space-y-6">
          <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-hide">
            {plans.map(plan => (
              <button
                key={plan.id}
                onClick={() => setSelectedPlan(plan)}
                className={cn(
                  "px-6 py-3 rounded-2xl text-sm font-bold whitespace-nowrap transition-all duration-300 border",
                  selectedPlan?.id === plan.id 
                    ? "bg-blue-500/20 border-blue-500 text-blue-400" 
                    : "bg-white/5 border-white/5 text-zinc-500 hover:bg-white/10"
                )}
              >
                {plan.name}
              </button>
            ))}
          </div>

          {selectedPlan && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <Card className="p-0 overflow-hidden">
                  <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <h3 className="font-bold text-lg">Plan Schedule</h3>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">Progress</div>
                        <div className="text-sm font-bold text-blue-400">{completedDays} / {days.length} Days</div>
                      </div>
                      <div className="w-24 h-2 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  </div>
                    <div className="overflow-x-auto p-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {days.map((day) => {
                          const isTodayRow = isSameDay(new Date(day.date), new Date());
                          return (
                            <motion.div
                              key={day.id}
                              whileHover={day.isFrozen ? {} : { scale: 1.02, translateY: -5 }}
                              className={cn(
                                "relative p-6 rounded-[32px] border-2 transition-all duration-500 overflow-hidden group",
                                day.status === 'Done' 
                                  ? "bg-blue-500/10 border-blue-500/30 shadow-[0_10px_30px_rgba(59,130,246,0.1)]" :
                                day.status === 'Failed' 
                                  ? "bg-red-500/10 border-red-500/30 shadow-[0_10px_30px_rgba(239,68,68,0.1)]" :
                                isTodayRow 
                                  ? "bg-indigo-500/10 border-indigo-500/50 shadow-[0_10px_30px_rgba(99,102,241,0.2)]" :
                                "bg-white/5 border-white/10 hover:border-white/20"
                              )}
                            >
                              {/* 3D Glass Effect Overlay */}
                              <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
                              
                              <div className="relative z-10">
                                <div className="flex justify-between items-start mb-6">
                                  <div className="flex flex-col">
                                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Day</span>
                                    <span className="text-3xl font-black text-white leading-none">{day.dayNumber}</span>
                                  </div>
                                  <div className={cn(
                                    "px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border",
                                    day.status === 'Done' ? "bg-blue-500/20 border-blue-500/30 text-blue-400" :
                                    day.status === 'Failed' ? "bg-red-500/20 border-red-500/30 text-red-400" :
                                    "bg-zinc-500/20 border-zinc-500/30 text-zinc-500"
                                  )}>
                                    {day.status}
                                  </div>
                                </div>

                                <div className="space-y-2 mb-8">
                                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">{format(new Date(day.date), 'EEEE, MMM dd')}</p>
                                  <div className="flex flex-col">
                                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Target Balance</span>
                                    <p className="text-2xl font-black text-blue-400">
                                      ${day.targetBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex gap-3">
                                  {!day.isFrozen ? (
                                    <>
                                      <button 
                                        onClick={() => handleUpdateDayStatus(day.id, 'Done')}
                                        className="flex-1 py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase tracking-widest transition-all duration-300 shadow-lg shadow-blue-500/20"
                                      >
                                        Complete
                                      </button>
                                      <button 
                                        onClick={() => handleUpdateDayStatus(day.id, 'Failed')}
                                        className="flex-1 py-4 rounded-2xl bg-red-600 hover:bg-red-500 text-white text-[10px] font-black uppercase tracking-widest transition-all duration-300 shadow-lg shadow-red-500/20"
                                      >
                                        Fail
                                      </button>
                                    </>
                                  ) : (
                                    <div className="w-full py-4 rounded-2xl bg-white/5 border border-white/5 text-zinc-500 text-[10px] font-black uppercase tracking-widest text-center flex items-center justify-center">
                                      <ShieldCheck className="w-4 h-4 mr-2" />
                                      Day Frozen
                                    </div>
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                </Card>
              </div>

              <div className="space-y-6">
                <Card className="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border-blue-500/20">
                  <div className="flex items-center space-x-3 mb-6">
                    <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400">
                      <Zap className="w-5 h-5 fill-blue-400" />
                    </div>
                    <h3 className="font-bold">Plan Summary</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span className="text-zinc-500 text-sm">Starting</span>
                      <span className="font-bold">${selectedPlan.startingBalance}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500 text-sm">Daily Target</span>
                      <span className="font-bold text-blue-400">{selectedPlan.dailyTargetPercent}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500 text-sm">Total Days</span>
                      <span className="font-bold">{selectedPlan.totalDays}</span>
                    </div>
                    <div className="pt-4 border-t border-white/5 flex justify-between">
                      <span className="text-zinc-500 text-sm">Final Target</span>
                      <span className="font-bold text-xl text-blue-400">
                        ${days[days.length - 1]?.targetBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center space-x-3 mb-6">
                    <div className="p-2 rounded-xl bg-orange-500/10 text-orange-400">
                      <Zap className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold">Streaks</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/5 text-center">
                      <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider mb-1">Current</div>
                      <div className="text-2xl font-bold text-orange-400">{selectedPlan.currentStreak}</div>
                    </div>
                    <div className="p-4 bg-white/5 rounded-2xl border border-white/5 text-center">
                      <div className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider mb-1">Best</div>
                      <div className="text-2xl font-bold text-blue-400">{selectedPlan.bestStreak}</div>
                    </div>
                  </div>
                </Card>

                {isDeleting ? (
                  <div className="flex flex-col space-y-2">
                    <p className="text-xs text-red-400 text-center font-bold uppercase">Are you sure?</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="danger" size="sm" onClick={handleDeletePlan}>Yes, Delete</Button>
                      <Button variant="secondary" size="sm" onClick={() => setIsDeleting(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <Button 
                    variant="danger" 
                    className="w-full"
                    onClick={() => setIsDeleting(true)}
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Plan
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        !isSubscribed ? (
          <Card className="py-20 text-center border-pink-500/20 bg-pink-500/5 backdrop-blur-xl">
            <Crown className="w-12 h-12 text-pink-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">প্রিমিয়াম ফিচার</h3>
            <p className="text-zinc-400 text-sm mb-6 max-w-md mx-auto">
              কম্পাউন্ডিং প্ল্যান তৈরি করতে এবং আপনার প্রফিট টার্গেট ট্র্যাক করতে প্রিমিয়াম সাবস্ক্রিপশন প্রয়োজন।
            </p>
            <Button 
              onClick={() => { window.location.href = '/subscription'; }}
              className="px-8 py-4 bg-pink-600 hover:bg-pink-500"
            >
              সাবস্ক্রাইব করুন
            </Button>
          </Card>
        ) : (
          <div className="text-center py-20 bg-white/5 rounded-3xl border border-dashed border-white/10">
            <CalcIcon className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
            <p className="text-zinc-500 mb-6">You don't have any growth plans yet.</p>
            <Button onClick={() => setShowNewPlan(true)}>Create Your First Plan</Button>
          </div>
        )
      )}

      {/* Congratulations Popup */}
      <AnimatePresence>
        {showCelebration && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.5, rotate: -10 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: 10 }}
              className="w-full max-w-lg text-center"
            >
              <div className="relative">
                <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-40 h-40 bg-blue-500/20 blur-[60px] rounded-full" />
                <div className="relative z-10 p-12 rounded-[40px] bg-zinc-900 border-2 border-blue-500/30 shadow-[0_0_50px_rgba(59,130,246,0.2)]">
                  <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center shadow-2xl shadow-blue-500/40 mx-auto mb-8 transform -rotate-12">
                    <Trophy className="w-12 h-12 text-white" />
                  </div>
                  
                  <h2 className="text-5xl font-black tracking-tighter text-white mb-4 uppercase">
                    CONGRATULATIONS!
                  </h2>
                  <p className="text-zinc-400 text-lg mb-8 font-medium">
                    You've successfully completed your compounding plan. Your discipline is unmatched!
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4 mb-8">
                    <div className="p-4 rounded-3xl bg-white/5 border border-white/10">
                      <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Total Days</div>
                      <div className="text-2xl font-black text-white">{selectedPlan?.totalDays}</div>
                    </div>
                    <div className="p-4 rounded-3xl bg-white/5 border border-white/10">
                      <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Final Balance</div>
                      <div className="text-2xl font-black text-blue-400">
                        ${days[days.length - 1]?.targetBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </div>
                    </div>
                  </div>

                  <Button 
                    onClick={() => setShowCelebration(false)}
                    className="w-full py-5 rounded-3xl bg-blue-600 hover:bg-blue-500 text-lg font-black shadow-xl shadow-blue-500/20"
                  >
                    CONTINUE TRADING
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
