import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

export interface User {
  userId: string;
  username: string;
  role: 'ADMIN' | 'USER';
  permissions: string[];
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User, rememberMe: boolean) => void;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const timeoutRef = useRef<any | null>(null);

  // Constants
  const INACTIVITY_TIMEOUT = 10 * 60 * 1000; // 10 minutes session timeout

  // Initial load: check local/session storage
  useEffect(() => {
    const storedToken = localStorage.getItem('token') || sessionStorage.getItem('token');
    const storedUser = localStorage.getItem('user') || sessionStorage.getItem('user');

    if (storedToken && storedUser) {
      setToken(storedToken);
      setUser(JSON.parse(storedUser));
    }
    setIsLoading(false);
  }, []);

  // Activity listeners for session timeout
  useEffect(() => {
    if (!token) return;

    const resetTimer = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        alert('Session timed out due to inactivity.');
        logout();
      }, INACTIVITY_TIMEOUT);
    };

    // Events that denote active interaction
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach((name) => document.addEventListener(name, resetTimer));
    resetTimer(); // Start timer immediately on login

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      events.forEach((name) => document.removeEventListener(name, resetTimer));
    };
  }, [token]);

  const login = (jwtToken: string, userData: User, rememberMe: boolean) => {
    setToken(jwtToken);
    setUser(userData);
    
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('token', jwtToken);
    storage.setItem('user', JSON.stringify(userData));
  };

  const logout = () => {
    // Call server logout asynchronously
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      }).catch(err => console.error('Logout error on server:', err));
    }

    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
