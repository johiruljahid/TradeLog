import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, query, where, onSnapshot } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Card, Button } from '../components/UI';
import { Phone, Copy, Check, Send, AlertCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function Payment() {
  const navigate = useNavigate();
  const [trxId, setTrxId] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pendingPayment, setPendingPayment] = useState<any>(null);
  const [checkingPending, setCheckingPending] = useState(true);

  const bkashNumber = '01915344445';

  useEffect(() => {
    if (!auth.currentUser) {
      setCheckingPending(false);
      return;
    }

    const q = query(
      collection(db, 'payments'),
      where('userId', '==', auth.currentUser.uid),
      where('status', '==', 'pending')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setPendingPayment({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
      } else {
        setPendingPayment(null);
      }
      setCheckingPending(false);
    });

    return () => unsubscribe();
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(bkashNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !trxId.trim()) return;

    setLoading(true);
    try {
      await addDoc(collection(db, 'payments'), {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email,
        userName: auth.currentUser.displayName || 'Unknown User',
        amount: 100,
        trxId: trxId.trim(),
        status: 'pending',
        createdAt: new Date().toISOString()
      });
      setShowSuccess(true);
    } catch (error) {
      console.error("Payment submission failed:", error);
      alert("পেমেন্ট সাবমিট করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  };

  if (checkingPending) {
    return (
      <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-pink-500/30 border-t-pink-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (pendingPayment) {
    return (
      <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center px-4 py-20">
        <div className="w-full max-w-md">
          <Card className="p-8 text-center border-blue-500/30 bg-zinc-900 shadow-2xl">
            <div className="w-20 h-20 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-6">
              <Clock className="w-10 h-10 text-blue-400" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">পেমেন্ট যাচাই করা হচ্ছে</h3>
            <p className="text-zinc-400 text-sm mb-8">
              আপনার পেমেন্ট রিকোয়েস্টটি (TrxID: {pendingPayment.trxId}) বর্তমানে অ্যাডমিন প্যানেলে পেন্ডিং অবস্থায় আছে। অ্যাপ্রুভ হওয়ার সাথে সাথেই আপনার প্রিমিয়াম এক্সেস চালু হয়ে যাবে।
            </p>
            <Button 
              onClick={() => navigate('/')}
              className="w-full py-4 rounded-2xl"
            >
              ড্যাশবোর্ডে ফিরে যান
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center px-4 py-20">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-pink-500/5 blur-[120px] rounded-full pointer-events-none" />
      
      <div className="w-full max-w-md">
        <Card className="p-8 border-white/10 bg-zinc-900/50 backdrop-blur-xl">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-pink-500/10 text-pink-500 mb-4">
              <Phone className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold text-white">বিকাশ পেমেন্ট</h2>
            <p className="text-sm text-zinc-500 mt-2">নিচের নির্দেশাবলী অনুসরণ করে পেমেন্ট সম্পন্ন করুন।</p>
          </div>

          <div className="space-y-6">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">বিকাশ নম্বর (Send Money)</span>
                {copied && <span className="text-[10px] font-bold text-pink-500 uppercase">Copied!</span>}
              </div>
              <div className="flex items-center justify-between bg-black/20 p-3 rounded-xl border border-white/5">
                <span className="text-lg font-mono font-bold text-white tracking-widest">{bkashNumber}</span>
                <button onClick={handleCopy} className="p-2 hover:bg-white/5 rounded-lg transition-colors">
                  <Copy className="w-4 h-4 text-zinc-500" />
                </button>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-400">পরিমাণ:</span>
                <span className="text-white font-bold">৳১০০</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-start space-x-3 text-xs text-zinc-500">
                <div className="mt-0.5"><Check className="w-3 h-3 text-pink-500" /></div>
                <p>বিকাশ অ্যাপ বা *২৪৭# ডায়াল করে 'Send Money' করুন।</p>
              </div>
              <div className="flex items-start space-x-3 text-xs text-zinc-500">
                <div className="mt-0.5"><Check className="w-3 h-3 text-pink-500" /></div>
                <p>সফলভাবে টাকা পাঠানোর পর প্রাপ্ত Transaction ID (TrxID) টি নিচে দিন।</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Transaction ID (TrxID)</label>
                <input 
                  type="text"
                  required
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="যেমন: 8N7A6S5D4F"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm font-bold text-white focus:outline-none focus:border-pink-500 transition-all"
                />
              </div>
              <Button 
                type="submit"
                loading={loading}
                className="w-full py-4 bg-pink-600 hover:bg-pink-500 shadow-xl shadow-pink-500/20"
              >
                <Send className="w-4 h-4 mr-2" />
                সাবমিট করুন
              </Button>
            </form>
          </div>
        </Card>
      </div>

      <AnimatePresence>
        {showSuccess && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="w-full max-w-sm"
            >
              <Card className="p-8 text-center border-blue-500/30 bg-zinc-900 shadow-2xl">
                <div className="w-20 h-20 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-6">
                  <Check className="w-10 h-10 text-blue-400" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">পেমেন্ট রিকোয়েস্ট সফল!</h3>
                <p className="text-zinc-400 text-sm mb-8">
                  আপনার পেমেন্টটি বর্তমানে যাচাই করা হচ্ছে। অ্যাডমিন অ্যাপ্রুভ করার সাথে সাথেই আপনার প্রিমিয়াম এক্সেস চালু হয়ে যাবে। সাধারণত ৫-৩০ মিনিট সময় লাগতে পারে।
                </p>
                <Button 
                  onClick={() => navigate('/')}
                  className="w-full py-4 rounded-2xl"
                >
                  ড্যাশবোর্ডে ফিরে যান
                </Button>
              </Card>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
