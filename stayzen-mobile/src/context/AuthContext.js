import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, db } from '../firebase';
import { 
  onAuthStateChanged, 
  signOut, 
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check persisted login on startup
  useEffect(() => {
    const checkPersistedUser = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('stayzen_user');
        if (storedUser) {
          setUser(JSON.parse(storedUser));
          setLoading(false);
          return;
        }
      } catch (e) {
        console.log('Persistence check error:', e);
      }

      // Fallback to real Firebase listener if no mock user is persisted
      const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser) {
          try {
            const userDocRef = doc(db, 'users', firebaseUser.uid);
            const userDocSnap = await getDoc(userDocRef);
            let docData = {};
            if (userDocSnap.exists()) {
              docData = userDocSnap.data();
            }
            
            const userObj = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: docData.fullName || docData.displayName || firebaseUser.displayName || firebaseUser.email.split('@')[0],
              photoURL: docData.photoURL || firebaseUser.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80',
              phone: docData.phone || docData.phoneNumber || '',
              role: docData.role || 'user',
              ...docData
            };
            setUser(userObj);
            await AsyncStorage.setItem('stayzen_user', JSON.stringify(userObj));
          } catch (err) {
            console.log('Error fetching user document in auth listener:', err);
            // Fallback to auth profile if firestore fails
            const userObj = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
              photoURL: firebaseUser.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80',
            };
            setUser(userObj);
            await AsyncStorage.setItem('stayzen_user', JSON.stringify(userObj));
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      });
      return unsubscribe;
    };

    checkPersistedUser();
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    try {
      // Try real Firebase login
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = credential.user;
      
      // Fetch user profile from firestore
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      const userDocSnap = await getDoc(userDocRef);
      let docData = {};
      if (userDocSnap.exists()) {
        docData = userDocSnap.data();
      }

      const userObj = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: docData.fullName || docData.displayName || firebaseUser.displayName || firebaseUser.email.split('@')[0],
        photoURL: docData.photoURL || firebaseUser.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80',
        phone: docData.phone || docData.phoneNumber || '',
        role: docData.role || 'user',
        ...docData
      };
      
      setUser(userObj);
      await AsyncStorage.setItem('stayzen_user', JSON.stringify(userObj));
      return { success: true };
    } catch (err) {
      console.error('Firebase login failed:', err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    setLoading(true);
    try {
      if (Platform.OS !== 'web') {
        throw new Error('Google Sign-In popup is only supported on Web targets. Native devices require custom integration.');
      }
      
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(auth, provider);
      const firebaseUser = credential.user;
      
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      const userDocSnap = await getDoc(userDocRef);
      let docData = {};
      
      if (!userDocSnap.exists()) {
        docData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
          fullName: firebaseUser.displayName || firebaseUser.email.split('@')[0],
          photoURL: firebaseUser.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80',
          role: 'user',
          createdAt: new Date().toISOString()
        };
        await setDoc(userDocRef, docData);
      } else {
        docData = userDocSnap.data();
      }

      const userObj = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: docData.fullName || docData.displayName || firebaseUser.displayName || firebaseUser.email.split('@')[0],
        photoURL: docData.photoURL || firebaseUser.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80',
        phone: docData.phone || docData.phoneNumber || '',
        role: docData.role || 'user',
        ...docData
      };

      setUser(userObj);
      await AsyncStorage.setItem('stayzen_user', JSON.stringify(userObj));
      return { success: true };
    } catch (err) {
      console.error('Google Sign-In failed:', err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (e) {}
    try {
      await AsyncStorage.removeItem('stayzen_user');
    } catch (e) {}
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
