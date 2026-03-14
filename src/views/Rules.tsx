import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useSubscription } from '../hooks/useSubscription';
import { Card, Button } from '../components/UI';
import { TradingRule } from '../types';
import { ShieldCheck, Plus, Trash2, AlertCircle, CheckCircle2, ListChecks, Crown } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function Rules() {
  const { isSubscribed } = useSubscription();
  const [rules, setRules] = useState<TradingRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [newRule, setNewRule] = useState('');
  const [category, setCategory] = useState<TradingRule['category']>('General');

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, `users/${auth.currentUser.uid}/rules`));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rulesData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as TradingRule[];
      setRules(rulesData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !newRule.trim()) return;

    if (!isSubscribed) {
      window.location.href = '/subscription';
      return;
    }

    try {
      await addDoc(collection(db, `users/${auth.currentUser.uid}/rules`), {
        userId: auth.currentUser.uid,
        text: newRule,
        category,
        isActive: true,
        createdAt: new Date().toISOString()
      });
      setNewRule('');
    } catch (error) {
      console.error("Error adding rule:", error);
    }
  };

  const toggleRule = async (rule: TradingRule) => {
    if (!auth.currentUser) return;
    const ruleRef = doc(db, `users/${auth.currentUser.uid}/rules`, rule.id);
    await updateDoc(ruleRef, { isActive: !rule.isActive });
  };

  const deleteRule = async (id: string) => {
    if (!auth.currentUser) return;
    await deleteDoc(doc(db, `users/${auth.currentUser.uid}/rules`, id));
  };

  return (
    <div className="space-y-8 pb-20">
      <header>
        <h1 className="text-4xl font-black tracking-tighter bg-gradient-to-r from-white to-zinc-500 bg-clip-text text-transparent">
          TRADING RULES (ট্রেডিং নিয়মাবলী)
        </h1>
        <p className="text-zinc-500 mt-1 font-medium italic">
          "নিয়ম মেনে ট্রেড করুন, শৃঙ্খলা বজায় রাখুন।"
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Add Rule Section */}
        <div className="lg:col-span-1">
          {!isSubscribed ? (
            <Card className="sticky top-24 border-pink-500/20 bg-pink-500/5 backdrop-blur-xl p-8 text-center">
              <Crown className="w-12 h-12 text-pink-500 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">প্রিমিয়াম ফিচার</h3>
              <p className="text-zinc-400 text-sm mb-6">
                ট্রেডিং রুলস সেভ করতে এবং শৃঙ্খলা বজায় রাখতে প্রিমিয়াম সাবস্ক্রিপশন প্রয়োজন।
              </p>
              <Button 
                onClick={() => { window.location.href = '/subscription'; }}
                className="w-full py-4 bg-pink-600 hover:bg-pink-500"
              >
                সাবস্ক্রাইব করুন
              </Button>
            </Card>
          ) : (
            <Card className="sticky top-24 border-white/10 bg-zinc-900/50 backdrop-blur-xl">
              <h3 className="text-lg font-bold mb-6 flex items-center">
                <Plus className="w-5 h-5 mr-2 text-blue-400" />
                নতুন নিয়ম যোগ করুন
              </h3>
              <form onSubmit={handleAddRule} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">নিয়ম (Rule)</label>
                  <textarea
                    value={newRule}
                    onChange={(e) => setNewRule(e.target.value)}
                    placeholder="যেমন: ওভার ট্রেড করবো না..."
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                    rows={4}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">ক্যাটাগরি</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full bg-blue-500/10 border border-blue-500/30 rounded-2xl px-5 py-4 text-sm font-bold text-blue-400 focus:outline-none focus:border-blue-500 transition-all cursor-pointer hover:bg-blue-500/20"
                  >
                    <option value="Risk" className="bg-zinc-900 text-white">রিস্ক ম্যানেজমেন্ট (Risk)</option>
                    <option value="Psychology" className="bg-zinc-900 text-white">সাইকোলজি (Psychology)</option>
                    <option value="Technical" className="bg-zinc-900 text-white">টেকনিক্যাল (Technical)</option>
                    <option value="General" className="bg-zinc-900 text-white">সাধারণ (General)</option>
                  </select>
                </div>
                <Button type="submit" className="w-full py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/20">
                  সেভ করুন
                </Button>
              </form>
            </Card>
          )}
        </div>

        {/* Rules List Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold flex items-center">
              <ListChecks className="w-6 h-6 mr-2 text-blue-400" />
              আপনার নিয়মসমূহ
            </h3>
            <div className="px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-[10px] font-black text-blue-400 uppercase tracking-widest">
              {rules.filter(r => r.isActive).length} Active Rules
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
            </div>
          ) : rules.length === 0 ? (
            <Card className="py-20 text-center border-dashed border-white/10">
              <AlertCircle className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <p className="text-zinc-500 font-medium">এখনও কোনো নিয়ম যোগ করা হয়নি।</p>
            </Card>
          ) : (
            <div className="grid gap-4">
              <AnimatePresence mode="popLayout">
                {rules.map((rule) => (
                  <motion.div
                    key={rule.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                  >
                    <Card className={cn(
                      "group border-white/5 transition-all duration-300",
                      rule.isActive ? "bg-zinc-900/50" : "bg-zinc-950/30 opacity-60"
                    )}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start space-x-4">
                          <button
                            onClick={() => toggleRule(rule)}
                            className={cn(
                              "mt-1 p-1 rounded-full transition-colors",
                              rule.isActive ? "text-blue-500" : "text-zinc-700"
                            )}
                          >
                            <CheckCircle2 className={cn("w-6 h-6", rule.isActive && "fill-blue-500/20")} />
                          </button>
                          <div>
                            <div className="flex items-center space-x-2 mb-1">
                              <span className={cn(
                                "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md",
                                rule.category === 'Risk' ? "bg-red-500/10 text-red-400" :
                                rule.category === 'Psychology' ? "bg-purple-500/10 text-purple-400" :
                                rule.category === 'Technical' ? "bg-blue-500/10 text-blue-400" :
                                "bg-zinc-500/10 text-zinc-400"
                              )}>
                                {rule.category}
                              </span>
                            </div>
                            <p className={cn(
                              "text-sm font-medium leading-relaxed",
                              rule.isActive ? "text-white" : "text-zinc-500 line-through"
                            )}>
                              {rule.text}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => deleteRule(rule.id)}
                          className="p-2 text-zinc-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
