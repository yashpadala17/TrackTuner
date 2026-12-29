import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from '../services/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function checkAuth() {
      const token = localStorage.getItem('tracktuner_token');
      if (token) {
        try {
          const data = await api.getMe();
          setUser(data.user);
        } catch (err) {
          console.error('Auth verification failed:', err);
          localStorage.removeItem('tracktuner_token');
          setUser(null);
        }
      }
      setLoading(false);
    }
    checkAuth();
  }, []);

  const login = async (credentials) => {
    setError(null);
    try {
      // 1. Authenticate with Firebase Authentication Web SDK
      let firebaseUid = null;
      let idToken = null;

      if (auth) {
        try {
          const userCredential = await signInWithEmailAndPassword(auth, credentials.emailOrPhone, credentials.password);
          firebaseUid = userCredential.user.uid;
          idToken = await userCredential.user.getIdToken();
        } catch (fbErr) {
          console.warn('Firebase Web SDK auth notice:', fbErr.message);
          // Fallback to backend authentication if Firebase SDK isn't linked to live project yet
        }
      }

      // 2. Exchange token/credentials with Backend API & verify role & status
      const res = await api.login({
        ...credentials,
        firebaseUid,
        idToken
      });

      localStorage.setItem('tracktuner_token', res.token);
      setUser(res.user);
      return res.user;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const registerStudent = async (studentData) => {
    setError(null);
    try {
      // 1. Create User in Firebase Authentication
      let firebaseUid = null;
      let idToken = null;

      if (auth) {
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, studentData.email, studentData.password);
          firebaseUid = userCredential.user.uid;
          idToken = await userCredential.user.getIdToken();
        } catch (fbErr) {
          console.warn('Firebase registration notice:', fbErr.message);
        }
      }

      // 2. Register Profile on Backend
      const res = await api.registerStudent({
        ...studentData,
        firebaseUid,
        idToken
      });

      return res;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const resetPassword = async (email) => {
    setError(null);
    if (!auth) {
      const msg = 'Password reset requires Firebase Auth configuration. Please contact the Transport Office.';
      setError(msg);
      throw new Error(msg);
    }
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true, message: 'Password reset link sent to registered email address.' };
    } catch (err) {
      setError(err.message);
      throw err;
    }
  };

  const logout = async () => {
    if (auth) {
      try {
        await signOut(auth);
      } catch (e) {
        // Ignore sign out errors
      }
    }
    localStorage.removeItem('tracktuner_token');
    setUser(null);
  };

  const value = {
    user,
    loading,
    error,
    login,
    registerStudent,
    resetPassword,
    logout,
    isAuthenticated: !!user,
    role: user?.role || null
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
