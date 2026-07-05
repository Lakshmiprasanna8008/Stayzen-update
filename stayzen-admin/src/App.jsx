import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Login from './pages/Login/Login';
import DashboardLayout from './components/layout/DashboardLayout';
import Dashboard from './pages/Dashboard/Dashboard';
import Properties from './pages/Properties/Properties';
import Bookings from './pages/Bookings/Bookings';
import Promotions from './pages/Promotions/Promotions';

import Alerts from './pages/Alerts/Alerts';
import Settings from './pages/Settings/Settings';
import Feedback from './pages/Feedback/Feedback';
import HelpCenter from './pages/HelpCenter/HelpCenter';
import Users from './pages/Users/Users';
import Blogs from './pages/Blogs/Blogs';
import RoommateMatching from './pages/RoommateMatching/RoommateMatching';
import SiteSettings from './pages/SiteSettings/SiteSettings';
import BankApprovals from './pages/BankApprovals/BankApprovals';
import './App.css';

import { auth, db } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Double check admin role in Firestore for persistence security
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          const userData = userDoc.exists() ? userDoc.data() : null;
          
          if (userData && (userData.role === 'admin' || userData.isAdmin === true) || user.email === 'stayzenconnect@gmail.com') {
            setIsLoggedIn(true);
            localStorage.setItem('adminLoggedIn', 'true');
          } else {
            setIsLoggedIn(false);
            localStorage.removeItem('adminLoggedIn');
          }
        } catch (error) {
          console.error("Error verifying admin role:", error);
          setIsLoggedIn(false);
        }
      } else {
        setIsLoggedIn(false);
        localStorage.removeItem('adminLoggedIn');
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
      localStorage.removeItem('adminLoggedIn');
      setIsLoggedIn(false);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>StayZen Security Sync...</p>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={!isLoggedIn ? <Login onLogin={handleLogin} /> : <Navigate to="/dashboard" replace />} />
      
      <Route element={isLoggedIn ? <DashboardLayout onLogout={handleLogout} /> : <NavigateWithState to="/" />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/properties" element={<Properties />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/promotions" element={<Promotions />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/feedback" element={<Feedback />} />
        <Route path="/help-center" element={<HelpCenter />} />
        <Route path="/users" element={<Users />} />
        <Route path="/roommate-matching" element={<RoommateMatching />} />
        <Route path="/blogs" element={<Blogs />} />
        <Route path="/site-settings" element={<SiteSettings />} />
        <Route path="/bank-approvals" element={<BankApprovals />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

// Helper component to preserve location state during redirect to login
function NavigateWithState({ to }) {
  const location = useLocation();
  return <Navigate to={to} state={{ from: location.pathname }} replace />;
}


export default App;
