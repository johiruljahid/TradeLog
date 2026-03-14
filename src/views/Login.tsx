import React, { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '../firebase';
import { Button, Card } from '../components/UI';
import { TrendingUp, ShieldCheck, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function Login() {
  const [adminCode, setAdminCode] = useState('');
  const [showAdminInput, setShowAdminInput] = useState(false);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error("Login failed:", error);
      if (error.code === 'auth/unauthorized-domain') {
        alert('এই ডোমেইনটি (tradelogbd.vercel.app) Firebase-এ অনুমোদিত নয়। অনুগ্রহ করে Firebase Console-এ এটি অ্যাড করুন।');
      } else {
        alert('লগইন ব্যর্থ হয়েছে: ' + error.message);
      }
    }
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminCode === 'Jahid') {
      localStorage.setItem('isAdminMode', 'true');
      handleLogin();
    } else {
      alert('ভুল কোড!');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center px-4 overflow-hidden relative">
      {/* Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-blue-500/10 blur-[120px] rounded-full pointer-events-none" />
      
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-400 to-indigo-500 shadow-2xl shadow-blue-500/20 mb-6">
            <TrendingUp className="text-white w-10 h-10" />
          </div>
          <h1 className="text-5xl font-black tracking-tighter text-white mb-3 uppercase">TradeLog</h1>
          <p className="text-zinc-400 text-lg">Master your discipline. Track your growth.</p>
        </div>

        <Card className="p-8 relative">
          <div className="space-y-6">
            <div className="flex items-start space-x-4 p-4 bg-white/5 rounded-2xl border border-white/5">
              <div className="mt-1">
                <ShieldCheck className="text-blue-400 w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">নিরাপদ ট্রেডিং জার্নাল</h3>
                <p className="text-xs text-zinc-500 mt-1">আপনার প্রতিটি ট্রেড এখন হবে সুরক্ষিত এবং লাভজনক। আপনার ডেটা সম্পূর্ণ এনক্রিপ্টেড, যা আপনার ট্রেডিং ক্যারিয়ারকে নিয়ে যাবে এক অনন্য উচ্চতায়।</p>
              </div>
            </div>

            <Button 
              onClick={handleLogin}
              className="w-full py-4 text-lg"
            >
              গুগল দিয়ে শুরু করুন
            </Button>
            
            <div className="text-center">
              <p className="text-xs text-zinc-500">
                এগিয়ে যাওয়ার মাধ্যমে আপনি আপনার ট্রেডিং ডিসিপ্লিন এবং সফলতার পথে এক ধাপ এগিয়ে গেলেন।
              </p>
            </div>
          </div>
        </Card>

        {/* Hidden Admin Access */}
        <div className="mt-8 flex justify-center">
          <button 
            onClick={() => setShowAdminInput(!showAdminInput)}
            className="w-2 h-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
            title="Admin Access"
          />
        </div>

        <AnimatePresence>
          {showAdminInput && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="mt-4"
            >
              <form onSubmit={handleAdminLogin} className="flex gap-2">
                <input 
                  type="password"
                  value={adminCode}
                  onChange={(e) => setAdminCode(e.target.value)}
                  placeholder="Code..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
                <Button type="submit" size="sm" className="px-4">
                  Enter
                </Button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
