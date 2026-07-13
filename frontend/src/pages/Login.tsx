import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AlertCircle, Lock, User as UserIcon, Loader } from 'lucide-react';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  // Form states
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    
    if (!username.trim() || !password) {
      setError('Please provide both username and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, rememberMe }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Login failed. Please check credentials.');
      }

      // Context login
      login(data.token, data.user, rememberMe);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!username.trim()) {
      setError('Please fill in your username first to request a password reset.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Reset request failed.');
      }

      setInfo(data.message);
    } catch (err: any) {
      setError(err.message || 'Error processing request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        {/* Top Header branding banner */}
        <div className="bg-[#0B3C5D] px-8 py-6 text-center">
          <h2 className="text-2xl font-bold tracking-widest text-white">SOLOGIX</h2>
          <p className="text-xs text-blue-200 uppercase tracking-widest font-semibold mt-1">
            Flood Monitoring & Telemetry Control
          </p>
        </div>

        <div className="px-8 py-8">
          <div className="text-center mb-6">
            <h3 className="text-lg font-bold text-slate-800">Administrator & Operator Portal</h3>
            <p className="text-xs text-slate-500 mt-1">Provide credentials to access live sensors and telemetry</p>
          </div>

          {/* Feedback alerts */}
          {error && (
            <div className="mb-4 bg-red-50 border-l-4 border-red-500 p-4 rounded text-sm text-red-700 flex items-start">
              <AlertCircle className="h-5 w-5 mr-2 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="mb-4 bg-blue-50 border-l-4 border-[#328CC1] p-4 rounded text-sm text-[#0B3C5D] flex items-start">
              <AlertCircle className="h-5 w-5 mr-2 shrink-0 text-[#328CC1]" />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="username" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <UserIcon className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#328CC1] focus:border-[#328CC1] transition-all"
                  placeholder="admin"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#328CC1] focus:border-[#328CC1] transition-all"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="rememberMe"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 text-[#328CC1] focus:ring-[#328CC1] border-slate-300 rounded"
                />
                <label htmlFor="rememberMe" className="ml-2 block text-xs text-slate-600 font-medium">
                  Remember Me
                </label>
              </div>

              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center py-3 px-4 border border-transparent rounded-lg text-sm font-bold text-white bg-[#0B3C5D] hover:bg-[#072a44] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0B3C5D] disabled:opacity-60 transition-colors shadow"
            >
              {loading ? (
                <>
                  <Loader className="animate-spin h-5 w-5 mr-2" />
                  AUTHENTICATING...
                </>
              ) : (
                'SIGN IN TO SYSTEM'
              )}
            </button>
          </form>

          <div className="mt-8 text-center border-t border-slate-100 pt-6">
            <p className="text-[10px] text-slate-400 font-mono">
              SECURE TELEMETRY LINK | SOLOGIX ENERGY SOLUTIONS
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
