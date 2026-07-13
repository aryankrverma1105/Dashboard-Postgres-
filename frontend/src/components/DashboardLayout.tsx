import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, 
  Activity, 
  Map as MapIcon, 
  BarChart3, 
  FileSpreadsheet, 
  Users as UsersIcon, 
  LogOut, 
  
  
} from 'lucide-react';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const hasAccess = (moduleName: string) => {
    if (user.role === 'ADMIN') return true;
    return user.permissions.includes(moduleName);
  };

  // Nav items configuration
  const navigationItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, permission: 'Dashboard' },
    { name: 'Live Monitoring', path: '/live', icon: Activity, permission: 'Live Monitoring' },
    { name: 'Live Map', path: '/map', icon: MapIcon, permission: 'Map' },
    { name: 'Analytics', path: '/analytics', icon: BarChart3, permission: 'Analytics' },
    { name: 'Reports & Logs', path: '/reports', icon: FileSpreadsheet, permission: 'Reports' },
  ];

  return (
    <div className="flex h-screen bg-[#F1F5F9] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-[#0B3C5D] text-white flex flex-col shadow-lg z-10">
        {/* Branding header */}
        <div className="p-6 border-b border-[#328CC1]/30">
          <h2 className="text-xl font-bold tracking-wider text-white">SOLOGIX</h2>
          <p className="text-xs text-blue-200 mt-1 font-medium">Flood Monitoring Suite</p>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <div className="text-[11px] font-bold text-blue-200/50 uppercase tracking-widest px-3 mb-2">
            Monitoring Modules
          </div>

          {navigationItems.map((item) => {
            if (!hasAccess(item.permission)) return null;
            const Icon = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#328CC1] text-white shadow-md'
                    : 'text-blue-100 hover:bg-[#328CC1]/20 hover:text-white'
                }`}
              >
                <Icon className="mr-3 h-5 w-5 opacity-90" />
                {item.name}
              </Link>
            );
          })}

          {/* Admin Panel Link */}
          {user.role === 'ADMIN' && (
            <>
              <div className="text-[11px] font-bold text-blue-200/50 uppercase tracking-widest px-3 pt-6 mb-2">
                Administration
              </div>
              <Link
                to="/admin"
                className={`flex items-center px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                  location.pathname === '/admin'
                    ? 'bg-[#D9B310] text-slate-900 shadow-md font-semibold'
                    : 'text-blue-100 hover:bg-[#328CC1]/20 hover:text-white'
                }`}
              >
                <UsersIcon className="mr-3 h-5 w-5 opacity-90" />
                User Access Panel
              </Link>
            </>
          )}
        </nav>

        {/* Sidebar Footer User Info */}
        <div className="p-4 border-t border-[#328CC1]/20 bg-[#072a44] flex flex-col">
          <div className="flex items-center justify-between">
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">{user.username}</p>
              <p className="text-[10px] text-blue-200/70 font-mono tracking-wider">{user.role}</p>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              title="Logout"
              className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="bg-white border-b border-slate-200 h-16 flex items-center justify-between px-8 shadow-sm">
          <div className="flex items-center space-x-3">
            <h1 className="text-lg font-bold text-slate-800 tracking-tight">SOLOGIX PVT. LTD.</h1>
            <span className="text-slate-300">|</span>
            <a 
              href="https://www.sologixenergy.in/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-xs text-blue-600 hover:underline"
            >
              sologixenergy.in
            </a>
          </div>

          <div className="flex items-center space-x-4">
            {/* Live Indicator */}
            <div className="flex items-center space-x-2 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 pulsing-beacon"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-bold text-emerald-700 tracking-wider">LIVE TELEMETRY ACTIVE</span>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 overflow-auto p-8">
          <div className="max-w-7xl mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
