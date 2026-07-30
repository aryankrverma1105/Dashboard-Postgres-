import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  Radio, 
  ShieldCheck, 
  WifiOff, 
  BatteryLow, 
  Clock, 
  RefreshCw,
  MapPin,
  X,
  History,
  TrendingUp,
  Grid,
  Trash2
} from 'lucide-react';

interface StatsData {
  totalStations: number;
  healthySensors: number;
  offlineSensors: number;
  batteryLowSensors: number;
  lastDatabaseUpdate: string | null;
}

interface SensorRecord {
  stationId: string;
  wardNo: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  radarSensorSno: string | null;
  pitDepth: number | null;
  jeName: string | null;
  contactNo: string | null;
  jeEmail: string | null;
  commissionerContact: string | null;
  
  // Distances
  distanceValues: number[];
  averageDistance: number | null;
  latestDistance: number | null;
  minDistance: number | null;
  maxDistance: number | null;
  timestamp: string | null;

  // Health / Network / Power
  sensorHealth: string;
  battery: number | null;
  csq: number | null;
  rssi: number | null;
  solarVoltage: number | null;
  solarCurrent: number | null;
  solarPower: number | null;
}

interface HistoryItem {
  timestamp: string;
  averageDistance: number | null;
  latestDistance: number | null;
  minDistance: number | null;
  maxDistance: number | null;
  battery: number | null;
  csq: number | null;
  rssi: number | null;
  solarVoltage: number | null;
  solarCurrent: number | null;
  solarPower: number | null;
  sensorHealth: string | null;
}

export const Home: React.FC = () => {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();

  const deleteSensorMutation = useMutation({
    mutationFn: async (stationId: string) => {
      const res = await fetch(`/api/sensors/${stationId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete sensor');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['liveSensors'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      queryClient.invalidateQueries({ queryKey: ['liveSensorsCards'] });
      setSelectedSensorId(null);
    },
    onError: (err: any) => {
      alert(err.message || 'An error occurred while deleting the sensor.');
    }
  });

  const handleDeleteSensor = (stationId: string) => {
    if (confirm(`Are you absolutely sure you want to permanently delete sensor "${stationId}" and all its telemetry data? This action cannot be undone.`)) {
      deleteSensorMutation.mutate(stationId);
    }
  };

  const canDeleteSensor = user?.role === 'ADMIN' || user?.permissions.includes('Sensor Master');
  
  // 1. Fetch Overview Stats
  const { data: stats, isLoading: isStatsLoading } = useQuery<StatsData>({
    queryKey: ['dashboardStats'],
    queryFn: async () => {
      const res = await fetch('/api/sensors/stats', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load stats');
      return res.json();
    },
    refetchInterval: 5000
  });

  // 2. Fetch Live Sensors list for the cards
  const { data: sensors, isLoading: isSensorsLoading } = useQuery<SensorRecord[]>({
    queryKey: ['liveSensorsCards'],
    queryFn: async () => {
      const res = await fetch('/api/sensors/live', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load sensors');
      return res.json();
    },
    refetchInterval: 5000
  });

  // State for selected sensor history modal
  const [selectedSensorId, setSelectedSensorId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'charts' | 'table'>('charts');

  // 3. Fetch Selected Sensor History
  const { data: historyRes, isLoading: isHistoryLoading } = useQuery<{ stationId: string; history: HistoryItem[] }>({
    queryKey: ['sensorHistoryHome', selectedSensorId],
    queryFn: async () => {
      if (!selectedSensorId) return { stationId: '', history: [] };
      const res = await fetch(`/api/sensors/history/${selectedSensorId}?limit=50`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load history');
      return res.json();
    },
    enabled: !!selectedSensorId
  });

  const history = historyRes?.history || [];

  const formatLastUpdate = (isoString: string | null) => {
    if (!isoString) return 'No updates';
    const date = new Date(isoString);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' + 
      date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const getStatusColor = (r: SensorRecord) => {
    const oneHourAgo = new Date();
    oneHourAgo.setHours(oneHourAgo.getHours() - 1);
    const isOffline = !r.timestamp || new Date(r.timestamp) < oneHourAgo;

    if (isOffline) return { dot: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', label: 'OFFLINE' };
    if (r.battery !== null && r.battery < 5.0) return { dot: 'bg-amber-400', text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', label: 'BATTERY LOW' };
    if ((r.rssi !== null && r.rssi < -85) || (r.csq !== null && r.csq < 12)) return { dot: 'bg-orange-400', text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200', label: 'WEAK SIGNAL' };
    if (r.sensorHealth === 'OK') return { dot: 'bg-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', label: 'ONLINE' };
    return { dot: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', label: 'FAULT' };
  };

  const kpis = [
    {
      title: 'Total Stations',
      value: stats?.totalStations ?? 0,
      icon: Radio,
      bgColor: 'bg-blue-50',
      iconColor: 'text-[#0B3C5D]',
      borderColor: 'border-blue-200'
    },
    {
      title: 'Healthy Sensors',
      value: stats?.healthySensors ?? 0,
      icon: ShieldCheck,
      bgColor: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      borderColor: 'border-emerald-200'
    },
    {
      title: 'Offline Sensors',
      value: stats?.offlineSensors ?? 0,
      icon: WifiOff,
      bgColor: 'bg-slate-50',
      iconColor: 'text-slate-600',
      borderColor: 'border-slate-200'
    },
    {
      title: 'Battery Low Sensors',
      value: stats?.batteryLowSensors ?? 0,
      icon: BatteryLow,
      bgColor: 'bg-red-50',
      iconColor: 'text-red-600',
      borderColor: 'border-red-200'
    }
  ];

  if ((isStatsLoading && !stats) || (isSensorsLoading && !sensors)) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <RefreshCw className="animate-spin h-10 w-10 text-blue-600" />
        <p className="text-sm font-semibold text-slate-500">Retrieving Sologix live metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">System Status Overview</h2>
          <p className="text-xs text-slate-500 mt-1">Real-time status summaries compiled from PostgreSQL</p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-mono text-slate-600 bg-white border border-slate-200 px-4 py-2 rounded-lg shadow-sm">
          <Clock className="h-4 w-4 text-blue-600" />
          <span>Last DB Update: {formatLastUpdate(stats?.lastDatabaseUpdate ?? null)}</span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {kpis.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div 
              key={idx} 
              className={`bg-white border ${card.borderColor} rounded-2xl p-5 shadow-sm flex items-center space-x-4`}
            >
              <div className={`p-3 rounded-xl ${card.bgColor} ${card.iconColor}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{card.title}</p>
                <h3 className="text-2xl font-black text-slate-800 mt-0.5">{card.value}</h3>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid Header */}
      <div>
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center">
          <Grid className="h-4 w-4 mr-2 text-[#0B3C5D]" /> Live Sensor Stations
        </h3>
        <p className="text-[10px] text-slate-400 mt-0.5">Click on any station card below to view its historical telemetry data logs and trends.</p>
      </div>

      {/* Interactive Sensor Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {sensors?.map((s) => {
          const status = getStatusColor(s);
          return (
            <div 
              key={s.stationId}
              onClick={() => { setSelectedSensorId(s.stationId); setActiveTab('charts'); }}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover-card cursor-pointer transition-all hover:border-[#328CC1] flex flex-col justify-between space-y-4"
            >
              {/* Card Top */}
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-sm font-mono font-black text-slate-800">{s.stationId}</h4>
                  <div className="flex items-center space-x-1 text-[10px] text-slate-400 mt-0.5">
                    <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                    <span className="truncate max-w-[150px]">{s.location || 'Unknown'}</span>
                  </div>
                </div>
                
                {/* Status indicator */}
                <span className={`flex items-center space-x-1.5 px-2 py-0.5 rounded text-[9px] font-black tracking-wide border ${status.bg} ${status.text} ${status.border}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`}></span>
                  <span>{status.label}</span>
                </span>
              </div>

              {/* Card Data Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">Avg Distance</p>
                  <p className="font-extrabold text-slate-700 mt-0.5">{s.averageDistance !== null ? `${s.averageDistance} mm` : '--'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">Battery</p>
                  <p className="font-extrabold text-slate-700 mt-0.5">{s.battery !== null ? `${s.battery.toFixed(2)} V` : '--'}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">CSQ / RSSI</p>
                  <p className="font-extrabold text-slate-700 mt-0.5 text-[10px] truncate" title={`CSQ: ${s.csq ?? '--'} | RSSI: ${s.rssi ?? '--'} dBm`}>
                    {s.csq ?? '--'} / {s.rssi !== null ? `${s.rssi}dBm` : '--'}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">Solar (V/I/P)</p>
                  <p className="font-extrabold text-slate-700 mt-0.5 text-[10px] truncate" title={`${s.solarVoltage ?? '--'}V / ${s.solarCurrent ?? '--'}A / ${s.solarPower ?? '--'}W`}>
                    {s.solarVoltage !== null ? `${s.solarVoltage.toFixed(1)}V` : '--'}/
                    {s.solarCurrent !== null ? `${s.solarCurrent.toFixed(1)}A` : '--'}/
                    {s.solarPower !== null ? `${s.solarPower.toFixed(1)}W` : '--'}
                  </p>
                </div>
              </div>

              {/* Card Footer */}
              <div className="flex items-center justify-between text-[9px] text-slate-400 font-medium border-t border-slate-100 pt-2.5">
                <span className="flex items-center font-mono"><Clock className="h-3 w-3 mr-1" /> {s.timestamp ? new Date(s.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'No data'}</span>
                <span className="text-blue-500 font-bold hover:underline flex items-center"><History className="h-3 w-3 mr-0.5" /> View History</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Historical Data Modal */}
      {selectedSensorId && (
        <div className="fixed inset-0 overflow-y-auto z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity" onClick={() => setSelectedSensorId(null)}></div>

          {/* Modal Container */}
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl overflow-hidden transform transition-all z-10 flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="px-6 py-5 bg-[#0B3C5D] text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <History className="h-5 w-5 text-blue-200" />
                <div>
                  <h3 className="text-md font-bold font-mono tracking-wide">{selectedSensorId}</h3>
                  <p className="text-[10px] text-blue-200">Historical Telemetry Log & Charts</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedSensorId(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-blue-100 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-6 py-2.5">
              <button
                onClick={() => setActiveTab('charts')}
                className={`flex items-center space-x-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'charts' 
                    ? 'bg-[#0B3C5D] text-white shadow-sm' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <TrendingUp className="h-4 w-4" />
                <span>Historical Charts</span>
              </button>
              <button
                onClick={() => setActiveTab('table')}
                className={`flex items-center space-x-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all ml-2 ${
                  activeTab === 'table' 
                    ? 'bg-[#0B3C5D] text-white shadow-sm' 
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Grid className="h-4 w-4" />
                <span>Historical Table</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {isHistoryLoading ? (
                <div className="flex flex-col items-center justify-center py-20 space-y-3">
                  <RefreshCw className="animate-spin h-8 w-8 text-blue-600" />
                  <p className="text-xs text-slate-500 font-semibold">Fetching logs from PostgreSQL...</p>
                </div>
              ) : history.length === 0 ? (
                <div className="text-center py-16 text-slate-400 font-medium">
                  No historical telemetry logs exist inside PostgreSQL for this station.
                </div>
              ) : activeTab === 'charts' ? (
                <div className="space-y-6">
                  
                  {/* Graph 1: Distance Trend */}
                  <div className="border border-slate-200 rounded-2xl p-4 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">Distance Trend (mm)</h4>
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={history} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="timestamp" tickFormatter={(v) => new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} tick={{ fontSize: 8 }} />
                          <YAxis unit=" mm" tick={{ fontSize: 9 }} />
                          <Tooltip labelFormatter={(v) => new Date(v).toLocaleString()} />
                          <Line type="monotone" dataKey="averageDistance" name="Avg Distance" stroke="#0ea5e9" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Graph 2: Battery and RSSI Trend */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-slate-200 rounded-2xl p-4 shadow-sm">
                      <h4 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">Battery Trend (V)</h4>
                      <div className="h-44">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={history} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="timestamp" tickFormatter={(v) => new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} tick={{ fontSize: 8 }} />
                            <YAxis unit="V" tick={{ fontSize: 9 }} domain={['dataMin - 0.2', 'dataMax + 0.2']} />
                            <Tooltip labelFormatter={(v) => new Date(v).toLocaleString()} />
                            <Line type="monotone" dataKey="battery" name="Battery" stroke="#eab308" strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-2xl p-4 shadow-sm">
                      <h4 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">Signal Strength (RSSI)</h4>
                      <div className="h-44">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={history} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="timestamp" tickFormatter={(v) => new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} tick={{ fontSize: 8 }} />
                            <YAxis unit="dB" tick={{ fontSize: 9 }} />
                            <Tooltip labelFormatter={(v) => new Date(v).toLocaleString()} />
                            <Line type="monotone" dataKey="rssi" name="RSSI" stroke="#6366f1" strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {/* Graph 3: Solar Output Trend */}
                  <div className="border border-slate-200 rounded-2xl p-4 shadow-sm">
                    <h4 className="text-xs font-bold text-slate-800 mb-3 uppercase tracking-wider">Solar Power Output (Watts)</h4>
                    <div className="h-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={history} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="timestamp" tickFormatter={(v) => new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} tick={{ fontSize: 8 }} />
                          <YAxis unit="W" tick={{ fontSize: 9 }} />
                          <Tooltip labelFormatter={(v) => new Date(v).toLocaleString()} />
                          <Line type="monotone" dataKey="solarPower" name="Solar Power" stroke="#10b981" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                </div>
              ) : (
                /* Historical Table */
                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                  <div className="overflow-x-auto max-h-[45vh]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider">
                          <th className="p-3">Timestamp</th>
                          <th className="p-3">Distance</th>
                          <th className="p-3">Battery</th>
                          <th className="p-3">CSQ / RSSI</th>
                          <th className="p-3">Solar (V/I/P)</th>
                          <th className="p-3">Health</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-[11px] font-medium text-slate-600">
                        {history.map((h, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="p-3 font-mono text-slate-500 whitespace-nowrap">
                              {new Date(h.timestamp).toLocaleString('en-IN')}
                            </td>
                            <td className="p-3 font-semibold text-slate-800">
                              {h.averageDistance !== null ? `${h.averageDistance} mm` : '--'}
                            </td>
                            <td className="p-3 font-mono">
                              {h.battery !== null ? `${h.battery.toFixed(2)} V` : '--'}
                            </td>
                            <td className="p-3">
                              CSQ: {h.csq ?? '--'} / {h.rssi !== null ? `${h.rssi} dBm` : '--'}
                            </td>
                            <td className="p-3 font-mono">
                              {h.solarVoltage !== null ? `${h.solarVoltage.toFixed(2)}V` : '--'} /{' '}
                              {h.solarCurrent !== null ? `${h.solarCurrent.toFixed(2)}A` : '--'} /{' '}
                              {h.solarPower !== null ? `${h.solarPower.toFixed(2)}W` : '--'}
                            </td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                h.sensorHealth === 'OK' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                              }`}>
                                {h.sensorHealth || 'UNKNOWN'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className={`px-6 py-4 border-t border-slate-200 bg-slate-50 flex ${canDeleteSensor ? 'justify-between' : 'justify-end'}`}>
              {canDeleteSensor && (
                <button
                  onClick={() => handleDeleteSensor(selectedSensorId)}
                  disabled={deleteSensorMutation.isPending}
                  className="flex items-center px-4 py-2 bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 hover:text-red-900 transition-colors text-xs font-bold rounded-lg disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {deleteSensorMutation.isPending ? 'REMOVING...' : 'REMOVE SENSOR'}
                </button>
              )}
              <button 
                onClick={() => setSelectedSensorId(null)}
                className="px-5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-lg shadow-sm hover:bg-slate-50"
              >
                CLOSE
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};
