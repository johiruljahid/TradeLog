import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button } from '../components/UI';
import { Crown, Check, Zap, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { useSubscription } from '../hooks/useSubscription';
import { format, addDays } from 'date-fns';

export default function Subscription() {
  const navigate = useNavigate();
  const { userProfile } = useSubscription();

  const trialEndDate = userProfile?.createdAt 
    ? addDays(new Date(userProfile.createdAt), 5)
    : null;
  const isTrialActive = trialEndDate ? new Date() < trialEndDate : false;

  return (
    <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center px-4 py-20">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-blue-500/5 blur-[120px] rounded-full pointer-events-none" />
      
      <div className="w-full max-w-4xl">
        <div className="text-center mb-12">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-black uppercase tracking-widest mb-6"
          >
            <Crown className="w-4 h-4" />
            <span>{isTrialActive ? 'Free Trial Active' : 'Premium Access Required'}</span>
          </motion.div>
          
          {isTrialActive && trialEndDate && (
            <div className="mb-8 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 inline-block">
              <div className="flex items-center space-x-3 text-emerald-400">
                <Clock className="w-5 h-5" />
                <span className="text-sm font-bold">
                  আপনার ৫ দিনের ফ্রি ট্রায়াল চলছে। শেষ হবে: {format(trialEndDate, 'MMMM dd, yyyy')}
                </span>
              </div>
            </div>
          )}

          <h1 className="text-5xl font-black tracking-tighter text-white mb-4 uppercase">আপনার ট্রেডিং ক্যারিয়ারের পরবর্তী ধাপ</h1>
          <p className="text-zinc-500 text-lg max-w-2xl mx-auto">
            ট্রেডলগ-এর সকল প্রিমিয়াম ফিচার আনলক করুন এবং আপনার ট্রেডিং ডিসিপ্লিনকে নিয়ে যান এক অনন্য উচ্চতায়।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-1 gap-8 max-w-md mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="relative overflow-hidden border-blue-500/30 bg-zinc-900/50 backdrop-blur-xl p-8">
              <div className="absolute top-0 right-0 p-6">
                <Zap className="w-12 h-12 text-blue-500/20" />
              </div>
              
              <div className="mb-8">
                <h3 className="text-2xl font-bold text-white mb-2">মাসিক মেম্বারশিপ</h3>
                <div className="flex items-baseline space-x-2">
                  <span className="text-5xl font-black text-white">৳১০০</span>
                  <span className="text-zinc-500 font-bold">/ ৩০ দিন</span>
                </div>
              </div>

              <div className="space-y-4 mb-10">
                {[
                  'আনলিমিটেড ট্রেড লগিং',
                  'অ্যাডভান্সড কম্পাউন্ডিং প্ল্যান',
                  'সাইকোলজি অ্যানালাইসিস',
                  'ট্রেডিং রুলস ট্র্যাকিং',
                  'স্ট্র্যাটেজি ব্যাকটেস্টিং',
                  '২৪/৭ সাপোর্ট'
                ].map((feature, i) => (
                  <div key={i} className="flex items-center space-x-3">
                    <div className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <Check className="w-3 h-3 text-blue-400" />
                    </div>
                    <span className="text-sm text-zinc-300 font-medium">{feature}</span>
                  </div>
                ))}
              </div>

              <Button 
                onClick={() => navigate('/payment')}
                className="w-full py-4 text-lg bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-500/20"
              >
                এখনই আনলক করুন
              </Button>
              
              <p className="text-center text-[10px] text-zinc-500 mt-4 font-bold uppercase tracking-widest">
                নিরাপদ পেমেন্ট গেটওয়ে
              </p>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
