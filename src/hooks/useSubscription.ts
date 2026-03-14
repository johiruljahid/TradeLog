import { useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { UserProfile } from '../types';

export function useSubscription() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      if (user) {
        const unsubscribeDoc = onSnapshot(doc(db, 'users', user.uid), (snap) => {
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            setUserProfile(data);
            
            const isTrialActive = data.createdAt ? new Date() < new Date(new Date(data.createdAt).getTime() + 5 * 24 * 60 * 60 * 1000) : false;
            
            const active = data.role === 'admin' || 
                         data.email === 'johiruljahid48@gmail.com' || 
                         isTrialActive ||
                         (data.subscriptionExpiresAt && new Date(data.subscriptionExpiresAt) > new Date());
            
            setIsSubscribed(!!active);
          }
          setLoading(false);
        });
        return () => unsubscribeDoc();
      } else {
        setIsSubscribed(false);
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  return { isSubscribed, loading, userProfile };
}
