import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { 
  Users, UserPlus, ShieldAlert, KeyRound, UserCheck, UserX, Trash2, 
  History, Eye, RefreshCw, Layers, ShieldCheck
} from 'lucide-react';

interface UserPermission {
  moduleName: string;
  enabled: boolean;
}

interface UserRecord {
  userId: string;
  username: string;
  role: 'ADMIN' | 'USER';
  createdAt: string;
  isActive: boolean;
  permissions: UserPermission[];
}

interface ActiveSessionRecord {
  id: number;
  userId: string;
  username: string;
  role: string;
  token: string;
  createdAt: string;
  expiresAt: string;
}

interface LoginHistoryRecord {
  id: number;
  userId: string;
  username: string;
  ipAddress: string;
  userAgent: string;
  loginTime: string;
}

interface UserActivityRecord {
  id: number;
  userId: string;
  username: string;
  action: string;
  details: string;
  timestamp: string;
}

interface AuditResponse {
  activeSessions: ActiveSessionRecord[];
  loginHistory: LoginHistoryRecord[];
  activityLog: UserActivityRecord[];
}

export const AdminPanel: React.FC = () => {
  const { token, user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'users' | 'sessions' | 'logs'>('users');

  // Form states
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'USER' | 'ADMIN'>('USER');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    'Dashboard', 'Live Monitoring', 'Sensor Master', 'Sensor Data', 'Sensor Health', 'Map', 'Analytics', 'Reports', 'Export'
  ]);
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [resetPasswordUserId, setResetPasswordUserId] = useState<string | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const MODULES_LIST = [
    'Dashboard', 'Live Monitoring', 'Sensor Master', 'Sensor Data', 'Sensor Health', 'Map', 'Analytics', 'Reports', 'Export', 'Settings', 'Users'
  ];

  // 1. Fetch Users Query
  const { data: users, isLoading: isUsersLoading } = useQuery<UserRecord[]>({
    queryKey: ['adminUsers'],
    queryFn: async () => {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load users');
      return res.json();
    }
  });

  // 2. Fetch Audit Logs Query (sessions, login history, activity logs)
  const { data: auditData, isLoading: isAuditLoading, refetch: refetchAudit } = useQuery<AuditResponse>({
    queryKey: ['adminAuditLogs'],
    queryFn: async () => {
      const res = await fetch('/api/users/audit-logs', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load audit logs');
      return res.json();
    }
  });

  // 3. Create User Mutation
  const createUserMutation = useMutation({
    mutationFn: async (newUser: any) => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(newUser)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create user');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      refetchAudit();
      setNewUsername('');
      setNewPassword('');
      setSelectedPermissions([
        'Dashboard', 'Live Monitoring', 'Sensor Master', 'Sensor Data', 'Sensor Health', 'Map', 'Analytics', 'Reports', 'Export'
      ]);
      setSuccessMsg('User account created successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
      setTimeout(() => setErrorMsg(null), 4000);
    }
  });

  // 4. Update User Fields Mutation (status, permissions, password)
  const updateUserMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update user');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      refetchAudit();
      setEditUserId(null);
      setResetPasswordUserId(null);
      setResetPasswordVal('');
      setSuccessMsg('User configuration modified successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
      setTimeout(() => setErrorMsg(null), 4000);
    }
  });

  // 5. Delete User Mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/users/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete user');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      refetchAudit();
      setSuccessMsg('User account removed permanently.');
      setTimeout(() => setSuccessMsg(null), 3000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
      setTimeout(() => setErrorMsg(null), 4000);
    }
  });

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newPassword) return;

    createUserMutation.mutate({
      username: newUsername.trim(),
      password: newPassword,
      role: newRole,
      permissions: selectedPermissions
    });
  };

  const handleToggleModulePermission = (modName: string) => {
    if (selectedPermissions.includes(modName)) {
      setSelectedPermissions(selectedPermissions.filter(p => p !== modName));
    } else {
      setSelectedPermissions([...selectedPermissions, modName]);
    }
  };

  const handleUserToggleStatus = (u: UserRecord) => {
    updateUserMutation.mutate({
      id: u.userId,
      payload: { isActive: !u.isActive }
    });
  };

  const handleDeleteUser = (u: UserRecord) => {
    if (confirm(`Are you absolutely sure you want to permanently delete user "${u.username}"?`)) {
      deleteUserMutation.mutate(u.userId);
    }
  };

  const handleResetPassword = (userId: string) => {
    if (!resetPasswordVal.trim()) return;
    updateUserMutation.mutate({
      id: userId,
      payload: { password: resetPasswordVal.trim() }
    });
  };

  const handleSavePermissions = (userId: string, activePerms: string[]) => {
    updateUserMutation.mutate({
      id: userId,
      payload: { permissions: activePerms }
    });
  };

  if (isUsersLoading || isAuditLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <RefreshCw className="animate-spin h-10 w-10 text-blue-600" />
        <p className="text-sm font-semibold text-slate-500">Opening Admin Portal...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Security & User Control</h2>
        <p className="text-xs text-slate-500 mt-1">Configure credentials, toggle system access, and inspect audit histories</p>
      </div>

      {/* Messages */}
      {errorMsg && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded text-xs font-semibold text-emerald-700">
          {successMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200 flex items-center space-x-1 print:hidden">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'users'
              ? 'border-[#0B3C5D] text-[#0B3C5D]'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center">
            <Users className="h-4 w-4 mr-2" /> User Accounts
          </div>
        </button>
        <button
          onClick={() => setActiveTab('sessions')}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'sessions'
              ? 'border-[#0B3C5D] text-[#0B3C5D]'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center">
            <History className="h-4 w-4 mr-2" /> Active Sessions
          </div>
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-5 py-3 text-xs font-bold border-b-2 transition-all ${
            activeTab === 'logs'
              ? 'border-[#0B3C5D] text-[#0B3C5D]'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <div className="flex items-center">
            <Layers className="h-4 w-4 mr-2" /> Audit Trail
          </div>
        </button>
      </div>

      {/* Tab Content: Users */}
      {activeTab === 'users' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          {/* User Create Form */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 print:hidden">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <UserPlus className="h-5 w-5 mr-2 text-[#328CC1]" /> Create New Operator Account
            </h3>
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Username</label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="e.g. operator_ward5"
                  className="block w-full px-3 py-2 border border-slate-300 rounded-lg text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full px-3 py-2 border border-slate-300 rounded-lg text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">System Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none"
                >
                  <option value="USER">USER (Operator - restricted modules)</option>
                  <option value="ADMIN">ADMIN (Full supervisor control)</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Module-Level Permissions</label>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border border-slate-100 p-3 rounded-lg bg-slate-50">
                  {MODULES_LIST.map((mod) => (
                    <label key={mod} className="flex items-center space-x-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPermissions.includes(mod)}
                        onChange={() => handleToggleModulePermission(mod)}
                        className="rounded text-[#328CC1] focus:ring-[#328CC1] h-3.5 w-3.5"
                      />
                      <span>{mod}</span>
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={createUserMutation.isPending}
                className="w-full flex items-center justify-center py-2.5 px-4 bg-[#0B3C5D] text-white rounded-lg text-xs font-bold shadow hover:bg-[#072a44] disabled:opacity-60 transition-colors"
              >
                {createUserMutation.isPending ? 'CREATING...' : 'PROVISION USER'}
              </button>
            </form>
          </div>

          {/* Users List */}
          <div className="xl:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800 flex items-center">
                <Users className="h-5 w-5 mr-2 text-blue-600" /> Active Users Index
              </h3>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <th className="p-4 text-xs font-bold tracking-wider">Username</th>
                    <th className="p-4 text-xs font-bold tracking-wider">Role</th>
                    <th className="p-4 text-xs font-bold tracking-wider">Status</th>
                    <th className="p-4 text-xs font-bold tracking-wider">Permissions Assigned</th>
                    <th className="p-4 text-xs font-bold tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {users?.map((u) => {
                    const isSelf = currentUser?.userId === u.userId;
                    const isAdminUser = u.username === 'admin';
                    const activePerms = u.permissions.filter(p => p.enabled).map(p => p.moduleName);

                    return (
                      <tr key={u.userId} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-4">
                          <div className="font-bold text-slate-700">{u.username}</div>
                          <div className="text-[10px] text-slate-400">Created: {new Date(u.createdAt).toLocaleDateString()}</div>
                        </td>
                        <td className="p-4 font-mono font-bold text-slate-600">{u.role}</td>
                        <td className="p-4">
                          <button
                            disabled={isAdminUser || isSelf || updateUserMutation.isPending}
                            onClick={() => handleUserToggleStatus(u)}
                            className={`inline-flex items-center px-2 py-1 rounded-full text-[10px] font-bold ${
                              u.isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            } disabled:opacity-85`}
                            title={isAdminUser ? "Primary admin cannot be disabled" : isSelf ? "You cannot disable yourself" : "Toggle active status"}
                          >
                            {u.isActive ? (
                              <><UserCheck className="h-3 w-3 mr-1" /> ACTIVE</>
                            ) : (
                              <><UserX className="h-3 w-3 mr-1" /> DISABLED</>
                            )}
                          </button>
                        </td>
                        <td className="p-4 max-w-xs">
                          {u.role === 'ADMIN' ? (
                            <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded">Bypassed (All Modules)</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {activePerms.length > 0 ? (
                                activePerms.map(p => (
                                  <span key={p} className="text-[9px] font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">{p}</span>
                                ))
                              ) : (
                                <span className="text-[9px] font-bold text-red-500">No Access</span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center space-x-2">
                            {/* Change Permissions */}
                            {u.role !== 'ADMIN' && (
                              <button
                                onClick={() => {
                                  setEditUserId(editUserId === u.userId ? null : u.userId);
                                  setSelectedPermissions(activePerms);
                                }}
                                className="p-1.5 border border-slate-200 rounded text-slate-600 hover:bg-slate-100"
                                title="Edit Module Permissions"
                              >
                                <ShieldCheck className="h-4 w-4" />
                              </button>
                            )}

                            {/* Reset Password */}
                            <button
                              onClick={() => {
                                setResetPasswordUserId(resetPasswordUserId === u.userId ? null : u.userId);
                                setResetPasswordVal('');
                              }}
                              className="p-1.5 border border-slate-200 rounded text-slate-600 hover:bg-slate-100"
                              title="Reset Password"
                            >
                              <KeyRound className="h-4 w-4" />
                            </button>

                            {/* Delete User */}
                            <button
                              disabled={isAdminUser || isSelf}
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 border border-slate-200 rounded text-red-600 hover:bg-red-50 disabled:opacity-40"
                              title="Delete Account"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {/* inline edits */}
                          {editUserId === u.userId && (
                            <div className="mt-4 p-4 border border-[#328CC1]/20 rounded-lg bg-blue-50/50 space-y-3">
                              <h4 className="font-bold text-[#0B3C5D]">Edit Authorized Modules:</h4>
                              <div className="grid grid-cols-2 gap-2">
                                {MODULES_LIST.map(mod => (
                                  <label key={mod} className="flex items-center space-x-1.5 text-xs text-slate-700 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={selectedPermissions.includes(mod)}
                                      onChange={() => {
                                        if (selectedPermissions.includes(mod)) {
                                          setSelectedPermissions(selectedPermissions.filter(p => p !== mod));
                                        } else {
                                          setSelectedPermissions([...selectedPermissions, mod]);
                                        }
                                      }}
                                      className="rounded"
                                    />
                                    <span>{mod}</span>
                                  </label>
                                ))}
                              </div>
                              <div className="flex justify-end space-x-2">
                                <button onClick={() => setEditUserId(null)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded text-[10px]">Cancel</button>
                                <button 
                                  onClick={() => handleSavePermissions(u.userId, selectedPermissions)} 
                                  className="px-3 py-1 bg-[#0B3C5D] text-white rounded text-[10px] font-bold"
                                >
                                  Save Permissions
                                </button>
                              </div>
                            </div>
                          )}

                          {resetPasswordUserId === u.userId && (
                            <div className="mt-4 p-4 border border-slate-200 rounded-lg bg-slate-50 space-y-2">
                              <h4 className="font-bold text-slate-700">Enter New Password:</h4>
                              <input
                                type="password"
                                value={resetPasswordVal}
                                onChange={(e) => setResetPasswordVal(e.target.value)}
                                placeholder="Min 6 characters"
                                className="w-full px-2.5 py-1 border border-slate-300 rounded text-xs"
                              />
                              <div className="flex justify-end space-x-2 pt-1">
                                <button onClick={() => setResetPasswordUserId(null)} className="px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded text-[10px]">Cancel</button>
                                <button 
                                  onClick={() => handleResetPassword(u.userId)}
                                  className="px-3 py-1 bg-amber-500 text-slate-900 rounded text-[10px] font-bold"
                                >
                                  Change Password
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Active Sessions */}
      {activeTab === 'sessions' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-800 flex items-center">
              <History className="h-5 w-5 mr-2 text-[#328CC1]" /> Monitored Session Devices
            </h3>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <th className="p-4 text-xs font-bold tracking-wider">Username</th>
                  <th className="p-4 text-xs font-bold tracking-wider">Session Key</th>
                  <th className="p-4 text-xs font-bold tracking-wider">Established</th>
                  <th className="p-4 text-xs font-bold tracking-wider">Expires At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {auditData?.activeSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-slate-700">{s.username}</div>
                      <div className="text-[10px] font-mono text-slate-400">UID: {s.userId}</div>
                    </td>
                    <td className="p-4 font-mono text-slate-500">{s.token}</td>
                    <td className="p-4 text-slate-600">{new Date(s.createdAt).toLocaleString()}</td>
                    <td className="p-4 text-slate-600 font-medium">{new Date(s.expiresAt).toLocaleString()}</td>
                  </tr>
                ))}
                {auditData?.activeSessions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400 font-medium">No active system sessions tracked.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Content: Logs */}
      {activeTab === 'logs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Login History */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center">
                <Eye className="h-5 w-5 mr-2 text-indigo-600" /> Recent User Logins
              </h3>
            </div>
            <div className="max-h-[500px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-slate-600">
                    <th className="p-3 text-xs font-bold">Username</th>
                    <th className="p-3 text-xs font-bold">IP Address</th>
                    <th className="p-3 text-xs font-bold">Login Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-xs">
                  {auditData?.loginHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/20">
                      <td className="p-3 font-bold text-slate-700">{h.username}</td>
                      <td className="p-3 font-mono text-slate-600">{h.ipAddress}</td>
                      <td className="p-3 text-slate-500 font-mono">{new Date(h.loginTime).toLocaleString()}</td>
                    </tr>
                  ))}
                  {auditData?.loginHistory.length === 0 && (
                    <tr>
                      <td colSpan={3} className="p-6 text-center text-slate-400">No login events recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* User Activity logs */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 flex items-center">
                <ShieldAlert className="h-5 w-5 mr-2 text-red-500" /> Audit Log Activity
              </h3>
            </div>
            <div className="max-h-[500px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-slate-600">
                    <th className="p-3 text-xs font-bold">Operator</th>
                    <th className="p-3 text-xs font-bold">Action</th>
                    <th className="p-3 text-xs font-bold">Event Details</th>
                    <th className="p-3 text-xs font-bold">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-xs">
                  {auditData?.activityLog.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/20">
                      <td className="p-3 font-bold text-slate-700">{a.username}</td>
                      <td className="p-3">
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold ${
                          a.action.includes('FAILURE') || a.action.includes('DELETE')
                            ? 'bg-red-50 text-red-700'
                            : 'bg-blue-50 text-blue-700'
                        }`}>
                          {a.action}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600 font-medium">{a.details}</td>
                      <td className="p-3 text-slate-500 font-mono">{new Date(a.timestamp).toLocaleString()}</td>
                    </tr>
                  ))}
                  {auditData?.activityLog.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-slate-400">No events audited.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
