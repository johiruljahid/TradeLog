import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, doc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from '../firebase';
import { useSubscription } from '../hooks/useSubscription';
import { Card, Button } from '../components/UI';
import { Strategy } from '../types';
import { BookOpen, Plus, Trash2, Camera, X, ExternalLink, Lightbulb, CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function Strategies() {
  const { isSubscribed } = useSubscription();
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    rules: [''],
  });
  const [image, setImage] = useState<File | null>(null);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, `users/${auth.currentUser.uid}/strategies`));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Strategy[];
      setStrategies(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleAddRuleField = () => {
    setFormData(prev => ({ ...prev, rules: [...prev.rules, ''] }));
  };

  const handleRuleChange = (index: number, value: string) => {
    const newRules = [...formData.rules];
    newRules[index] = value;
    setFormData(prev => ({ ...prev, rules: newRules }));
  };

  const handleRemoveRuleField = (index: number) => {
    setFormData(prev => ({ ...prev, rules: prev.rules.filter((_, i) => i !== index) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || !formData.name.trim()) return;

    if (!isSubscribed) {
      window.location.href = '/subscription';
      return;
    }

    setSubmitting(true);

    try {
      let screenshotUrl = '';
      if (image) {
        const storageRef = ref(storage, `strategies/${auth.currentUser.uid}/${Date.now()}_${image.name}`);
        await uploadBytes(storageRef, image);
        screenshotUrl = await getDownloadURL(storageRef);
      }

      await addDoc(collection(db, `users/${auth.currentUser.uid}/strategies`), {
        userId: auth.currentUser.uid,
        name: formData.name,
        description: formData.description,
        screenshotUrl,
        rules: formData.rules.filter(r => r.trim() !== ''),
        createdAt: new Date().toISOString()
      });

      setFormData({ name: '', description: '', rules: [''] });
      setImage(null);
      setShowAdd(false);
    } catch (error) {
      console.error("Error adding strategy:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const deleteStrategy = async (id: string) => {
    if (!auth.currentUser) return;
    await deleteDoc(doc(db, `users/${auth.currentUser.uid}/strategies`, id));
  };

  return (
    <div className="space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black tracking-tighter bg-gradient-to-r from-white to-zinc-500 bg-clip-text text-transparent uppercase">
            Strategy & Learning Hub
          </h1>
          <p className="text-zinc-500 mt-1 font-medium italic">
            "আপনার ট্রেডিং স্ট্র্যাটেজি এবং লার্নিং নোটস এখানে সেভ করুন।"
          </p>
        </div>
        <Button 
          onClick={() => {
            if (!isSubscribed) {
              window.location.href = '/subscription';
              return;
            }
            setShowAdd(!showAdd);
          }}
          className="rounded-2xl bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-500/20"
        >
          {showAdd ? <X className="w-5 h-5 mr-2" /> : <Plus className="w-5 h-5 mr-2" />}
          {showAdd ? 'বন্ধ করুন' : 'নতুন স্ট্র্যাটেজি'}
        </Button>
      </header>

      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card className="border-blue-500/20 bg-blue-500/5 backdrop-blur-xl">
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">স্ট্র্যাটেজির নাম</label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="যেমন: SMC Break of Structure"
                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-blue-500 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">বিবরণ (Description)</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="স্ট্র্যাটেজি সম্পর্কে বিস্তারিত লিখুন..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-blue-500 transition-all resize-none"
                        rows={4}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">স্ক্রিনশট (Screenshot)</label>
                      <label className="group relative flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-white/10 rounded-3xl cursor-pointer hover:border-blue-500/50 hover:bg-blue-500/5 transition-all overflow-hidden">
                        {image ? (
                          <div className="absolute inset-0 flex items-center justify-center bg-blue-500/10">
                            <CheckCircle2 className="w-8 h-8 text-blue-400" />
                            <span className="ml-2 text-xs font-bold text-blue-400">{image.name}</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center">
                            <Camera className="w-8 h-8 text-zinc-500 group-hover:text-blue-400 transition-colors" />
                            <span className="text-[10px] text-zinc-500 mt-2 font-bold uppercase">Upload Example</span>
                          </div>
                        )}
                        <input type="file" className="hidden" onChange={(e) => setImage(e.target.files?.[0] || null)} />
                      </label>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">চেকলিস্ট / নিয়মসমূহ</label>
                      <button 
                        type="button" 
                        onClick={handleAddRuleField}
                        className="text-[10px] font-black text-blue-400 hover:text-blue-300 uppercase tracking-widest flex items-center"
                      >
                        <Plus className="w-3 h-3 mr-1" /> নিয়ম যোগ করুন
                      </button>
                    </div>
                    <div className="space-y-3">
                      {formData.rules.map((rule, index) => (
                        <div key={index} className="flex items-center space-x-2">
                          <input
                            type="text"
                            value={rule}
                            onChange={(e) => handleRuleChange(index, e.target.value)}
                            placeholder={`নিয়ম ${index + 1}`}
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-all"
                          />
                          {formData.rules.length > 1 && (
                            <button 
                              type="button" 
                              onClick={() => handleRemoveRuleField(index)}
                              className="p-2 text-zinc-600 hover:text-red-400 transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t border-white/5">
                  <Button 
                    type="submit" 
                    loading={submitting}
                    className="px-12 py-4 rounded-2xl bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-500/20"
                  >
                    সেভ স্ট্র্যাটেজি
                  </Button>
                </div>
              </form>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-10 h-10 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
        </div>
      ) : strategies.length === 0 ? (
        <Card className="py-20 text-center border-dashed border-white/10">
          <BookOpen className="w-16 h-16 text-zinc-800 mx-auto mb-4" />
          <p className="text-zinc-500 font-medium">আপনার কোনো স্ট্র্যাটেজি সেভ করা নেই।</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {strategies.map((strategy) => (
            <motion.div
              key={strategy.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
            >
              <Card className="group h-full flex flex-col border-white/10 bg-zinc-900/50 hover:border-blue-500/30 transition-all duration-500">
                <div className="flex items-start justify-between mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400">
                      <Lightbulb className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white group-hover:text-blue-400 transition-colors">{strategy.name}</h3>
                      <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">
                        {new Date(strategy.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteStrategy(strategy.id)}
                    className="p-2 text-zinc-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 space-y-6">
                  {strategy.description && (
                    <p className="text-sm text-zinc-400 leading-relaxed italic">
                      "{strategy.description}"
                    </p>
                  )}

                  {strategy.rules.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Checklist</h4>
                      <div className="space-y-2">
                        {strategy.rules.map((rule, i) => (
                          <div key={i} className="flex items-center space-x-3 text-sm text-zinc-300">
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                            <span>{rule}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {strategy.screenshotUrl && (
                    <div className="mt-4">
                      <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-3">Reference Image</h4>
                      <a 
                        href={strategy.screenshotUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="block relative aspect-video rounded-2xl overflow-hidden border border-white/5 bg-white/5 group/img"
                      >
                        <img 
                          src={strategy.screenshotUrl} 
                          alt={strategy.name} 
                          className="w-full h-full object-cover transition-transform duration-700 group-hover/img:scale-110"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-blue-600/20 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                          <ExternalLink className="w-6 h-6 text-white" />
                        </div>
                      </a>
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
