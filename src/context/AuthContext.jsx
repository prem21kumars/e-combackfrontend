import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService, DEMO_USERS } from '../services/authService';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [authData, setAuthData] = useState(() => authService.getCurrentUser());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check initial session
    const current = authService.getCurrentUser();
    setAuthData(current);

    const handleSessionExpired = () => {
      setAuthData(null);
    };
    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => window.removeEventListener('auth:session-expired', handleSessionExpired);
  }, []);

  const login = async (email, password, role = 'customer') => {
    setLoading(true);
    try {
      const res = await authService.login(email, password, role);
      if (res?.mfaRequired) {
        return { success: true, mfaRequired: true, preAuthToken: res.preAuthToken };
      }
      setAuthData(authService.getCurrentUser());
      return { success: true, user: res };
    } catch (err) {
      setAuthData(null);
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  };

  const verifyMfa = async (preAuthToken, code) => {
    setLoading(true);
    try {
      const user = await authService.verifyMfa(preAuthToken, code);
      setAuthData(authService.getCurrentUser());
      return { success: true, user };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  };

  const loginWithGoogle = async (idToken = null, userEmail = null) => {
    setLoading(true);
    try {
      const res = await authService.loginWithGoogle(idToken, userEmail);
      if (res?.mfaRequired) {
        return { success: true, mfaRequired: true, preAuthToken: res.preAuthToken };
      }
      setAuthData(authService.getCurrentUser());
      return { success: true, user: res };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  };

  const setMfaStatus = (enabled) => {
    const cur = authService.getCurrentUser();
    if (cur) {
      cur.mfaEnabled = enabled;
      localStorage.setItem('ecommerce_user', JSON.stringify({ ...JSON.parse(localStorage.getItem('ecommerce_user') || '{}'), user: cur }));
      setAuthData({ ...authData, user: cur });
    }
  };

  const register = async (userData) => {
    setLoading(true);
    try {
      const user = await authService.register(userData);
      setAuthData(authService.getCurrentUser());
      return { success: true, user };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (updatedData) => {
    try {
      const updatedUser = await authService.updateProfile(updatedData);
      setAuthData(authService.getCurrentUser());
      return { success: true, user: updatedUser };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const logout = async () => {
    await authService.logout();
    setAuthData(null);
  };

  // Quick 1-click demo helpers
  const demoLoginCustomer = () => {
    return login(DEMO_USERS.customer.email, DEMO_USERS.customer.password, 'customer');
  };

  const demoLoginAdmin = () => {
    return login(DEMO_USERS.admin.email, DEMO_USERS.admin.password, 'admin');
  };

  const user = authData?.user || null;
  const isLoggedIn = !!user;
  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn,
        isAdmin,
        loading,
        login,
        loginWithGoogle,
        verifyMfa,
        setMfaStatus,
        register,
        logout,
        updateProfile,
        demoLoginCustomer,
        demoLoginAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
