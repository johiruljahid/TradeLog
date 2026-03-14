import React, { useEffect, useState } from 'react';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Card, Button } from '../components/UI';
import { Trade, TradeResult } from '../types';
import { Search, ChevronRight, TrendingUp, TrendingDown, Minus, Calendar, Trash2, X, ExternalLink, BarChart2, Target, Shield, FileText, List } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import TradingReport from '../components/TradingReport';

export default function History() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterPair, setFilterPair] = useState('');
  const [filterResult, setFilterResult] = useState<TradeResult | 'All'>('All');
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [activeTab, setActiveTab] = useState<'trades' | 'reports'>('trades');

  useEffect(() => {
    if (!auth.currentUser) return;

    const tradesQuery = query(
      collection(db, `users/${auth.currentUser.uid}/trades`),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(tradesQuery, (snapshot) => {
      const tradesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Trade));
      setTrades(tradesData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filteredTrades = trades.filter(t => {
    const matchPair = t.pair.toLowerCase().includes(filterPair.toLowerCase());
    const matchResult = filterResult === 'All' || t.result === filterResult;
    return matchPair && matchResult;
  });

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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Trade History & Reports</h1>
          <p className="text-zinc-500 mt-1">Review your past performance and generate professional reports.</p>
        </div>
        <div className="flex bg-white/5 p-1 rounded-2xl border border-white/5">
          <button
            onClick={() => setActiveTab('trades')}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300",
              activeTab === 'trades' ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "text-zinc-500 hover:text-white"
            )}
          >
            <List className="w-4 h-4" />
            Trade List
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all duration-300",
              activeTab === 'reports' ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "text-zinc-500 hover:text-white"
            )}
          >
            <FileText className="w-4 h-4" />
            Smart Reports
          </button>
        </div>
      </header>

      {activeTab === 'trades' ? (
        <>
          {/* Filters */}
          <Card className="p-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input 
                  type="text" 
                  placeholder="Filter by pair..."
                  value={filterPair}
                  onChange={(e) => setFilterPair(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
              <div className="flex gap-2">
                {(['All', 'Win', 'Loss', 'Breakeven'] as const).map(res => (
                  <button
                    key={res}
                    onClick={() => setFilterResult(res)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold border transition-all duration-300",
                      filterResult === res 
                        ? "bg-blue-500/20 border-blue-500 text-blue-400" 
                        : "bg-white/5 border-white/5 text-zinc-500 hover:bg-white/10"
                    )}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* History Table/List */}
          <div className="space-y-4">
            {filteredTrades.length === 0 ? (
              <div className="text-center py-20 bg-white/5 rounded-3xl border border-dashed border-white/10">
                <Calendar className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
                <p className="text-zinc-500">No trades found matching your filters.</p>
              </div>
            ) : (
              filteredTrades.map((trade) => (
                <div key={trade.id} onClick={() => setSelectedTrade(trade)}>
                  <Card className="p-4 hover:bg-white/5 transition-colors cursor-pointer group">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center",
                        trade.result === 'Win' ? "bg-blue-500/10 text-blue-400" :
                        trade.result === 'Loss' ? "bg-red-500/10 text-red-400" :
                        "bg-zinc-500/10 text-zinc-400"
                      )}>
                        {trade.result === 'Win' ? <TrendingUp className="w-6 h-6" /> :
                         trade.result === 'Loss' ? <TrendingDown className="w-6 h-6" /> :
                         <Minus className="w-6 h-6" />}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-lg">{trade.pair}</span>
                          <span className={cn(
                            "text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider",
                            trade.type === 'Buy' ? "bg-blue-500/10 text-blue-400" : "bg-orange-500/10 text-orange-400"
                          )}>
                            {trade.type}
                          </span>
                        </div>
                        <div className="text-xs text-zinc-500 font-medium">
                          {format(new Date(trade.date), 'MMM dd, yyyy • HH:mm')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-8">
                      <div className="hidden md:block text-right">
                        <div className="text-xs text-zinc-500 font-bold uppercase tracking-wider mb-1">Amount</div>
                        <div className="font-bold">${trade.amount.toLocaleString()}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-zinc-500 font-bold uppercase tracking-wider mb-1">Profit/Loss</div>
                        <div className={cn(
                          "font-bold text-lg",
                          trade.netProfitLoss >= 0 ? "text-blue-400" : "text-red-400"
                        )}>
                          {trade.netProfitLoss >= 0 ? '+' : ''}${trade.netProfitLoss.toLocaleString()}
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-zinc-700 group-hover:text-blue-400 transition-colors" />
                    </div>
                  </div>
                </Card>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <TradingReport trades={trades} />
      )}
    </div>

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
    </>
  );
}
