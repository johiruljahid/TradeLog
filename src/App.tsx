import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, db } from './firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import Layout from './components/Layout';
import Dashboard from './views/Dashboard';
import AddTrade from './views/AddTrade';
import History from './views/History';
import Calculator from './views/Calculator';
import Rules from './views/Rules';
import Strategies from './views/Strategies';
import Login from './views/Login';
import Subscription from './views/Subscription';
import Payment from './views/Payment';
import AdminPanel from './views/AdminPanel';
import { UserProfile } from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const isSubscriptionActive = () => {
    if (!profile) return false;
    if (profile.role === 'admin' || profile.email === 'johiruljahid48@gmail.com') return true;
    
    // 5-day free trial logic
    if (profile.createdAt) {
      const trialEndDate = new Date(profile.createdAt);
      trialEndDate.setDate(trialEndDate.getDate() + 5);
      if (new Date() < trialEndDate) return true;
    }

    if (!profile.subscriptionExpiresAt) return false;
    return new Date(profile.subscriptionExpiresAt) > new Date();
  };

  const isAdmin = () => {
    return profile?.role === 'admin' || profile?.email === 'johiruljahid48@gmail.com';
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        const isAdminMode = localStorage.getItem('isAdminMode') === 'true';
        
        if (userSnap.exists()) {
          const data = userSnap.data();
          
          if (isAdminMode) {
            if (data.role !== 'admin') {
              await updateDoc(userRef, { role: 'admin' });
            }
            setProfile({ uid: userSnap.id, ...data, role: 'admin' } as UserProfile);
            localStorage.removeItem('isAdminMode');
            window.location.href = '/admin';
          } else {
            setProfile({ uid: userSnap.id, ...data } as UserProfile);
          }
        } else {
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || 'user@tradelog.local',
            displayName: firebaseUser.displayName || 'Trader',
            currentBalance: 100,
            dailyProfitTargetPercent: 5,
            dailyMaxLossAmount: 100,
            disciplineScore: 100,
            role: (firebaseUser.email === 'johiruljahid48@gmail.com' || isAdminMode) ? 'admin' : 'user',
            createdAt: new Date().toISOString()
          };
          await setDoc(userRef, newProfile);
          setProfile(newProfile);
          if (isAdminMode) {
            localStorage.removeItem('isAdminMode');
            window.location.href = '/admin';
          }
        }
      } else {
        setProfile(null);
      }
      
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0c] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  const UserRoute = ({ children }: { children: React.ReactNode }) => {
    if (isAdmin()) {
      return <Navigate to="/admin" replace />;
    }
    return <>{children}</>;
  };

  const ProtectedUserRoute = ({ children }: { children: React.ReactNode }) => {
    if (isAdmin()) {
      return <Navigate to="/admin" replace />;
    }
    if (!isSubscriptionActive()) {
      return <Navigate to="/subscription" replace />;
    }
    return <>{children}</>;
  };

  const AdminRoute = ({ children }: { children: React.ReactNode }) => {
    if (!isAdmin()) {
      return <Navigate to="/" replace />;
    }
    return <>{children}</>;
  };

  return (
    <BrowserRouter>
      <Layout isAdmin={isAdmin()}>
        <Routes>
          <Route path="/" element={<UserRoute><Dashboard /></UserRoute>} />
          <Route path="/subscription" element={<UserRoute><Subscription /></UserRoute>} />
          <Route path="/payment" element={<UserRoute><Payment /></UserRoute>} />
          <Route path="/admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
          
          <Route path="/add-trade" element={<ProtectedUserRoute><AddTrade /></ProtectedUserRoute>} />
          <Route path="/history" element={<ProtectedUserRoute><History /></ProtectedUserRoute>} />
          <Route path="/calculator" element={<ProtectedUserRoute><Calculator /></ProtectedUserRoute>} />
          <Route path="/rules" element={<ProtectedUserRoute><Rules /></ProtectedUserRoute>} />
          <Route path="/strategies" element={<ProtectedUserRoute><Strategies /></ProtectedUserRoute>} />
          
          <Route path="*" element={<Navigate to={isAdmin() ? "/admin" : "/"} replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
