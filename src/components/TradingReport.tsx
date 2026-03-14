import React, { useMemo, useRef } from 'react';
import { Trade } from '../types';
import { Card, Button } from './UI';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell, AreaChart, Area 
} from 'recharts';
import { Download, TrendingUp, Target, Zap, BarChart3, PieChart as PieIcon, Calendar } from 'lucide-react';
import { format, subDays, isAfter, startOfDay } from 'date-fns';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { cn } from '../lib/utils';

interface TradingReportProps {
  trades: Trade[];
}

export default function TradingReport({ trades }: TradingReportProps) {
  const reportRef = useRef<HTMLDivElement>(null);
  const [timeRange, setTimeRange] = React.useState<'7d' | '30d' | 'all'>('all');

  const filteredTrades = useMemo(() => {
    if (timeRange === 'all') return trades;
    const now = new Date();
    const days = timeRange === '7d' ? 7 : 30;
    const cutoff = subDays(startOfDay(now), days);
    return trades.filter(t => isAfter(new Date(t.date), cutoff));
  }, [trades, timeRange]);

  const stats = useMemo(() => {
    const totalTrades = filteredTrades.length;
    if (totalTrades === 0) return null;

    const winTrades = filteredTrades.filter(t => t.result === 'Win');
    const lossTrades = filteredTrades.filter(t => t.result === 'Loss');
    const winRate = (winTrades.length / totalTrades) * 100;
    const totalPL = filteredTrades.reduce((acc, t) => acc + t.netProfitLoss, 0);
    const avgWin = winTrades.length > 0 ? winTrades.reduce((acc, t) => acc + t.netProfitLoss, 0) / winTrades.length : 0;
    const avgLoss = lossTrades.length > 0 ? Math.abs(lossTrades.reduce((acc, t) => acc + t.netProfitLoss, 0) / lossTrades.length) : 0;
    const totalWinPL = winTrades.reduce((acc, t) => acc + t.netProfitLoss, 0);
    const totalLossPL = Math.abs(lossTrades.reduce((acc, t) => acc + t.netProfitLoss, 0));
    const profitFactor = totalLossPL !== 0 ? (totalWinPL / totalLossPL) : (totalWinPL > 0 ? 100 : 0);

    // Pair Analysis
    const pairStats: Record<string, { win: number, loss: number, pl: number }> = {};
    filteredTrades.forEach(t => {
      if (!pairStats[t.pair]) pairStats[t.pair] = { win: 0, loss: 0, pl: 0 };
      if (t.result === 'Win') pairStats[t.pair].win++;
      else if (t.result === 'Loss') pairStats[t.pair].loss++;
      pairStats[t.pair].pl += t.netProfitLoss;
    });

    const pairData = Object.entries(pairStats).map(([name, data]) => ({
      name,
      win: data.win,
      loss: data.loss,
      pl: data.pl
    })).sort((a, b) => b.pl - a.pl);

    // Strategy Analysis
    const strategyStats: Record<string, { win: number, loss: number, pl: number }> = {};
    filteredTrades.forEach(t => {
      const strategy = t.strategy || 'Unknown';
      if (!strategyStats[strategy]) strategyStats[strategy] = { win: 0, loss: 0, pl: 0 };
      if (t.result === 'Win') strategyStats[strategy].win++;
      else if (t.result === 'Loss') strategyStats[strategy].loss++;
      strategyStats[strategy].pl += t.netProfitLoss;
    });

    const strategyData = Object.entries(strategyStats).map(([name, data]) => ({
      name,
      win: data.win,
      loss: data.loss,
      pl: data.pl
    })).sort((a, b) => b.pl - a.pl);

    // Equity Curve
    let currentEquity = 0;
    const equityData = [...filteredTrades].reverse().map((t, i) => {
      currentEquity += t.netProfitLoss;
      return {
        index: i + 1,
        equity: currentEquity,
        date: format(new Date(t.date), 'MMM dd')
      };
    });

    return {
      totalTrades,
      winRate,
      totalPL,
      avgWin,
      avgLoss,
      profitFactor,
      pairData,
      strategyData,
      equityData,
      winCount: winTrades.length,
      lossCount: lossTrades.length
    };
  }, [filteredTrades]);

  const downloadPDF = async () => {
    if (!reportRef.current) return;
    const canvas = await html2canvas(reportRef.current, {
      scale: 2,
      backgroundColor: '#0a0a0c',
      logging: false,
      useCORS: true
    });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(`Trading_Report_${timeRange}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  if (!stats) {
    return (
      <div className="text-center py-20 bg-white/5 rounded-3xl border border-dashed border-white/10">
        <BarChart3 className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
        <p className="text-zinc-500">No trades found for this period to generate a report.</p>
      </div>
    );
  }

  const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/5 p-4 rounded-2xl border border-white/5">
        <div className="flex gap-2">
          {(['7d', '30d', 'all'] as const).map(range => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold border transition-all duration-300",
                timeRange === range 
                  ? "bg-blue-500/20 border-blue-500 text-blue-400" 
                  : "bg-white/5 border-white/5 text-zinc-500 hover:bg-white/10"
              )}
            >
              {range === '7d' ? 'Last 7 Days' : range === '30d' ? 'Last 30 Days' : 'All Time'}
            </button>
          ))}
        </div>
        <Button onClick={downloadPDF} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500">
          <Download className="w-4 h-4" />
          Download PDF Report
        </Button>
      </div>

      <div ref={reportRef} className="space-y-6 p-4 md:p-8 bg-[#0a0a0c] rounded-[2.5rem] border border-white/10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-black tracking-tighter text-white uppercase">Trading Performance Report</h2>
            <p className="text-zinc-500 font-medium">Period: {timeRange === '7d' ? 'Last 7 Days' : timeRange === '30d' ? 'Last 30 Days' : 'All Time'}</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-black text-blue-400">TradeLog</div>
            <div className="text-xs text-zinc-500 font-bold uppercase tracking-widest">{format(new Date(), 'MMMM dd, yyyy')}</div>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-6 bg-white/5 border-white/10">
            <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Total Trades</div>
            <div className="text-3xl font-black text-white">{stats.totalTrades}</div>
          </Card>
          <Card className="p-6 bg-white/5 border-white/10">
            <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Win Rate</div>
            <div className="text-3xl font-black text-blue-400">{stats.winRate.toFixed(1)}%</div>
          </Card>
          <Card className="p-6 bg-white/5 border-white/10">
            <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Total P/L</div>
            <div className={cn("text-3xl font-black", stats.totalPL >= 0 ? "text-emerald-400" : "text-red-400")}>
              ${stats.totalPL.toLocaleString()}
            </div>
          </Card>
          <Card className="p-6 bg-white/5 border-white/10">
            <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Profit Factor</div>
            <div className="text-3xl font-black text-purple-400">{stats.profitFactor.toFixed(2)}</div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Equity Curve */}
          <Card className="p-6 bg-white/5 border-white/10">
            <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500 mb-6 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" /> Equity Curve
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.equityData}>
                  <defs>
                    <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                  <XAxis dataKey="date" stroke="#666" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#666" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#121218', border: '1px solid #ffffff10', borderRadius: '12px' }}
                    itemStyle={{ color: '#3b82f6' }}
                  />
                  <Area type="monotone" dataKey="equity" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorEquity)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Win/Loss Distribution */}
          <Card className="p-6 bg-white/5 border-white/10">
            <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500 mb-6 flex items-center gap-2">
              <PieIcon className="w-4 h-4" /> Win/Loss Distribution
            </h3>
            <div className="h-64 flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Wins', value: stats.winCount },
                      { name: 'Losses', value: stats.lossCount }
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    <Cell fill="#3b82f6" />
                    <Cell fill="#ef4444" />
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#121218', border: '1px solid #ffffff10', borderRadius: '12px' }}
                  />
                  <Legend verticalAlign="bottom" height={36}/>
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-4 pr-8">
                <div className="text-center">
                  <div className="text-[10px] font-black text-zinc-500 uppercase">Avg Win</div>
                  <div className="text-xl font-black text-emerald-400">${stats.avgWin.toFixed(0)}</div>
                </div>
                <div className="text-center">
                  <div className="text-[10px] font-black text-zinc-500 uppercase">Avg Loss</div>
                  <div className="text-xl font-black text-red-400">${stats.avgLoss.toFixed(0)}</div>
                </div>
              </div>
            </div>
          </Card>

          {/* Pair Performance */}
          <Card className="p-6 bg-white/5 border-white/10">
            <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500 mb-6 flex items-center gap-2">
              <Zap className="w-4 h-4" /> Pair Performance (P/L)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.pairData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" horizontal={false} />
                  <XAxis type="number" stroke="#666" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis dataKey="name" type="category" stroke="#666" fontSize={10} tickLine={false} axisLine={false} width={80} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#121218', border: '1px solid #ffffff10', borderRadius: '12px' }}
                  />
                  <Bar dataKey="pl" radius={[0, 4, 4, 0]}>
                    {stats.pairData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.pl >= 0 ? '#3b82f6' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Strategy Performance */}
          <Card className="p-6 bg-white/5 border-white/10">
            <h3 className="text-sm font-black uppercase tracking-widest text-zinc-500 mb-6 flex items-center gap-2">
              <Target className="w-4 h-4" /> Strategy Performance (P/L)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.strategyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                  <XAxis dataKey="name" stroke="#666" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#666" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#121218', border: '1px solid #ffffff10', borderRadius: '12px' }}
                  />
                  <Bar dataKey="pl" radius={[4, 4, 0, 0]}>
                    {stats.strategyData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        {/* Improvement Insights */}
        <Card className="p-6 bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border-blue-500/20 mt-6">
          <h3 className="text-sm font-black uppercase tracking-widest text-blue-400 mb-4 flex items-center gap-2">
            <Zap className="w-4 h-4 fill-blue-400" /> Smart Insights & Improvement
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase">Best Performing Pair</div>
                  <p className="text-sm text-zinc-400">Your most profitable pair is <span className="text-emerald-400 font-bold">{stats.pairData[0]?.name}</span> with a total profit of ${stats.pairData[0]?.pl.toLocaleString()}.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                  <Target className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase">Winning Strategy</div>
                  <p className="text-sm text-zinc-400">The <span className="text-blue-400 font-bold">{stats.strategyData[0]?.name}</span> strategy is delivering your best results.</p>
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                  <Zap className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase">Improvement Metric</div>
                  <p className="text-sm text-zinc-400">Focus on reducing your average loss of <span className="text-red-400 font-bold">${stats.avgLoss.toFixed(0)}</span> to improve your profit factor.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-zinc-500/20 flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-4 h-4 text-zinc-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase">Trading Frequency</div>
                  <p className="text-sm text-zinc-400">You averaged <span className="text-white font-bold">{(stats.totalTrades / (timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 365)).toFixed(1)}</span> trades per day in this period.</p>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
