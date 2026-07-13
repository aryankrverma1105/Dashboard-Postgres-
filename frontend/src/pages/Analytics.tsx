import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { RefreshCw, BarChart2, Zap, Wifi, Signal, Sun } from 'lucide-react';

interface StationMaster {
  stationId: string;
  location: string;
}

interface HistoryItem {
  timestamp: string;
  averageDistance: number | null;
  battery: number | null;
  csq: number | null;
  rssi: number | null;
  solarVoltage: number | null;
  solarCurrent: number | null;
  solarPower: number | null;
}

interface StationHistoryResponse {
  stationId: string;
  history: HistoryItem[];
}

export const Analytics: React.FC = () => {
  const { token } = useAuth();
  
  // 1. Fetch Station List
  const { data: stations, isLoading: isStationsLoading } = useQuery<StationMaster[]>({
    queryKey: ['sensorMasters'],
    queryFn: async () => {
      const res = await fetch('/api/sensors/master', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load stations');
      return res.json();
    }
  });

  const [selectedStation, setSelectedStation] = useState<string>('');

  React.useEffect(() => {
    if (stations && stations.length > 0 && !selectedStation) {
      setSelectedStation(stations[0].stationId);
    }
  }, [stations, selectedStation]);

  // 2. Fetch History
  const { data: historyRes, isLoading: isHistoryLoading, isError } = useQuery<StationHistoryResponse>({
    queryKey: ['sensorHistory', selectedStation],
    queryFn: async () => {
      if (!selectedStation) return { stationId: '', history: [] };
      const res = await fetch(`/api/sensors/history/${selectedStation}?limit=100`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load history');
      return res.json();
    },
    enabled: !!selectedStation
  });

  const history = historyRes?.history || [];

  const formatChartDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' + 
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  if (isStationsLoading || (isHistoryLoading && history.length === 0)) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <RefreshCw className="animate-spin h-10 w-10 text-blue-600" />
        <p className="text-sm font-semibold text-slate-500">Computing telemetry charts...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Telemetric Analytics</h2>
          <p className="text-xs text-slate-500 mt-1">Historical sensor telemetry records and electrical graphs</p>
        </div>

        {/* Station Selector */}
        <div className="flex items-center space-x-2">
          <label className="text-xs font-bold text-slate-600 whitespace-nowrap uppercase tracking-wider">Select Station:</label>
          <select
            value={selectedStation}
            onChange={(e) => setSelectedStation(e.target.value)}
            className="border border-slate-300 bg-white rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
          >
            {stations?.map((s) => (
              <option key={s.stationId} value={s.stationId}>
                {s.stationId} - {s.location.substring(0, 25)}...
              </option>
            ))}
          </select>
        </div>
      </div>

      {isError || history.length === 0 ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center">
          <h4 className="font-bold">Insufficient Telemetry Logs</h4>
          <p className="text-xs text-amber-700 mt-2">There is not enough historical data for {selectedStation} to plot trend lines.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Chart 1: Distance Trend (mm) */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <BarChart2 className="h-5 w-5 mr-2 text-blue-600" /> Distance Trend (mm)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="timestamp" tickFormatter={formatChartDate} tick={{ fontSize: 9 }} stroke="#94a3b8" />
                  <YAxis unit=" mm" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                  <Tooltip labelFormatter={(v) => `Time: ${new Date(v).toLocaleString()}`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="averageDistance" name="Average Distance (mm)" stroke="#0ea5e9" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Battery Voltage Trend */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <Zap className="h-5 w-5 mr-2 text-amber-500" /> Battery Voltage (Volts)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="timestamp" tickFormatter={formatChartDate} tick={{ fontSize: 9 }} stroke="#94a3b8" />
                  <YAxis unit="V" tick={{ fontSize: 10 }} stroke="#94a3b8" domain={['dataMin - 0.2', 'dataMax + 0.2']} />
                  <Tooltip labelFormatter={(v) => `Time: ${new Date(v).toLocaleString()}`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="battery" name="Battery (V)" stroke="#eab308" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: RSSI Trend */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <Wifi className="h-5 w-5 mr-2 text-indigo-500" /> Received Signal Strength (RSSI)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="timestamp" tickFormatter={formatChartDate} tick={{ fontSize: 9 }} stroke="#94a3b8" />
                  <YAxis unit=" dBm" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                  <Tooltip labelFormatter={(v) => `Time: ${new Date(v).toLocaleString()}`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="rssi" name="RSSI (dBm)" stroke="#6366f1" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: Signal Quality Trend (CSQ) */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <Signal className="h-5 w-5 mr-2 text-emerald-500" /> Signal Quality Index (CSQ)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="timestamp" tickFormatter={formatChartDate} tick={{ fontSize: 9 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 10 }} stroke="#94a3b8" />
                  <Tooltip labelFormatter={(v) => `Time: ${new Date(v).toLocaleString()}`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="csq" name="Signal (CSQ)" stroke="#10b981" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 5: Solar Voltage Trend */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <Sun className="h-5 w-5 mr-2 text-amber-600" /> Solar Voltage (Volts)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="timestamp" tickFormatter={formatChartDate} tick={{ fontSize: 9 }} stroke="#94a3b8" />
                  <YAxis unit="V" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                  <Tooltip labelFormatter={(v) => `Time: ${new Date(v).toLocaleString()}`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="solarVoltage" name="Solar Voltage (V)" stroke="#ea580c" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 6: Solar Current Trend */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <Sun className="h-5 w-5 mr-2 text-orange-500" /> Solar Current (Amperes)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="timestamp" tickFormatter={formatChartDate} tick={{ fontSize: 9 }} stroke="#94a3b8" />
                  <YAxis unit="A" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                  <Tooltip labelFormatter={(v) => `Time: ${new Date(v).toLocaleString()}`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="solarCurrent" name="Solar Current (A)" stroke="#f97316" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 7: Solar Power Trend */}
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm space-y-4 lg:col-span-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center border-b border-slate-100 pb-3">
              <Sun className="h-5 w-5 mr-2 text-yellow-500" /> Solar Panel Power Output (Watts)
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={history} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="timestamp" tickFormatter={formatChartDate} tick={{ fontSize: 9 }} stroke="#94a3b8" />
                  <YAxis unit="W" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                  <Tooltip labelFormatter={(v) => `Time: ${new Date(v).toLocaleString()}`} contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="solarPower" name="Solar Power (W)" stroke="#eab308" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};
