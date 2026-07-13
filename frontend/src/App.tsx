import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardLayout } from './components/DashboardLayout';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { LiveMonitoring } from './pages/LiveMonitoring';
import { SensorMap } from './pages/SensorMap';
import { Analytics } from './pages/Analytics';
import { Reports } from './pages/Reports';
import { AdminPanel } from './pages/AdminPanel';
import { ShieldAlert } from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

// Guard component for authentication and module-level permissions
const ProtectedRoute: React.FC<{ children: React.ReactNode; permission?: string; adminOnly?: boolean }> = ({ 
  children, 
  permission,
  adminOnly
}) => {
  const { user, token } = useAuth();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (adminOnly && user?.role !== 'ADMIN') {
    return <AccessDenied reason="ADMIN_ONLY" />;
  }

  if (permission && user?.role !== 'ADMIN' && !user?.permissions.includes(permission)) {
    return <AccessDenied reason={permission} />;
  }

  return <DashboardLayout>{children}</DashboardLayout>;
};

// Access Denied Screen Component
const AccessDenied: React.FC<{ reason: string }> = ({ reason }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
      <ShieldAlert className="h-14 w-14 text-red-500 mb-3" />
      <h3 className="text-lg font-bold text-slate-800">Restricted Access Module</h3>
      <p className="text-xs text-slate-500 mt-2 max-w-md">
        {reason === 'ADMIN_ONLY' 
          ? 'This panel is exclusive to system Administrators. Standard operator accounts are forbidden.'
          : `Your account does not possess the required module permission: "${reason}". Please contact a system supervisor.`}
      </p>
    </div>
  );
};

// Public Route Guard (Redirects to dashboard if logged in)
const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  if (token) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

const AppContent: React.FC = () => {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <RefreshCw className="animate-spin h-10 w-10 text-blue-600" />
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        {/* Public auth route */}
        <Route 
          path="/login" 
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          } 
        />

        {/* Protected Dashboard routes */}
        <Route 
          path="/" 
          element={
            <ProtectedRoute permission="Dashboard">
              <Home />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/live" 
          element={
            <ProtectedRoute permission="Live Monitoring">
              <LiveMonitoring />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/map" 
          element={
            <ProtectedRoute permission="Map">
              <SensorMap />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/analytics" 
          element={
            <ProtectedRoute permission="Analytics">
              <Analytics />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/reports" 
          element={
            <ProtectedRoute permission="Reports">
              <Reports />
            </ProtectedRoute>
          } 
        />

        {/* Admin only route */}
        <Route 
          path="/admin" 
          element={
            <ProtectedRoute adminOnly>
              <AdminPanel />
            </ProtectedRoute>
          } 
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

// Helper for spinner in guard loader
const RefreshCw: React.FC<{ className: string }> = ({ className: className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/>
    <path d="M21 3v5h-5"/>
  </svg>
);

const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
