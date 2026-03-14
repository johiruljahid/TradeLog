import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, PlusCircle, History, Calculator, TrendingUp, LogOut, ShieldCheck, BookOpen, Crown } from 'lucide-react';
import { cn } from '../lib/utils';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import { useSubscription } from '../hooks/useSubscription';

interface LayoutProps {
  children: React.ReactNode;
  isAdmin?: boolean;
}

export default function Layout({ children, isAdmin: manualIsAdmin }: LayoutProps) {
  const { isSubscribed, userProfile } = useSubscription();
  const isAdmin = manualIsAdmin || userProfile?.role === 'admin' || userProfile?.email === 'johiruljahid48@gmail.com';

  const userNavItems = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/add-trade', icon: PlusCircle, label: 'Add Trade' },
    { to: '/history', icon: History, label: 'History' },
    { to: '/calculator', icon: Calculator, label: 'Compounding' },
    { to: '/rules', icon: ShieldCheck, label: 'Rules' },
    { to: '/strategies', icon: BookOpen, label: 'Strategies' },
  ];

  const adminNavItems = [
    { to: '/admin', icon: ShieldCheck, label: 'Admin Panel' },
  ];

  const navItems = isAdmin ? adminNavItems : userNavItems;

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white font-sans selection:bg-blue-500/30">
      {/* Sidebar / Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#121218]/80 backdrop-blur-xl border-t border-white/5 md:top-0 md:bottom-0 md:w-64 md:border-t-0 md:border-r">
        <div className="flex flex-col h-full">
          <div className="hidden md:flex items-center px-6 py-8">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <TrendingUp className="text-white w-6 h-6" />
            </div>
            <span className="ml-3 text-2xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-white to-white/40 uppercase">
              TradeLog
            </span>
          </div>

          {!isSubscribed && !isAdmin && (
            <div className="hidden md:block px-4 mb-6">
              <Link 
                to="/subscription"
                className="block p-4 rounded-2xl bg-gradient-to-br from-pink-500/10 to-purple-500/10 border border-pink-500/20 group hover:border-pink-500/40 transition-all"
              >
                <div className="flex items-center gap-3 mb-2">
                  <Crown className="w-5 h-5 text-pink-500" />
                  <span className="text-sm font-bold text-white">Upgrade to Pro</span>
                </div>
                <p className="text-[10px] text-zinc-500 font-medium leading-relaxed">Unlock all premium features.</p>
              </Link>
            </div>
          )}

          <div className="flex md:flex-col items-center justify-around md:justify-start md:px-3 md:space-y-1 py-3 md:py-0 flex-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col md:flex-row items-center md:w-full px-3 py-2 md:py-3 rounded-xl transition-all duration-300 group",
                    isActive 
                      ? "text-blue-400 md:bg-blue-500/10" 
                      : "text-zinc-500 hover:text-zinc-300 md:hover:bg-white/5"
                  )
                }
              >
                <item.icon className="w-6 h-6 md:w-5 md:h-5" />
                <span className="text-[10px] md:text-sm md:ml-3 mt-1 md:mt-0 font-medium">{item.label}</span>
              </NavLink>
            ))}
          </div>

          <div className="hidden md:block p-4 border-t border-white/5">
            <button 
              onClick={() => signOut(auth)}
              className="flex items-center w-full px-4 py-3 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-300"
            >
              <LogOut className="w-5 h-5" />
              <span className="ml-3 text-sm font-medium">Logout</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pb-24 md:pb-0 md:pl-64 min-h-screen">
        <div className="max-w-5xl mx-auto px-4 py-8 md:px-8 md:py-12">
          {children}
        </div>
      </main>
    </div>
  );
}
