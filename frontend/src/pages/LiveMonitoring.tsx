import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  Search, 
  ArrowUpDown, 
  Download, 
  Printer, 
  RefreshCw, 
  ChevronLeft, 
  ChevronRight,
  X,
  Trash2,
  Radio,
  Battery,
  Wifi,
  Sun,
  Shield,
  MapPin,
  Clock,
  Cpu
} from 'lucide-react';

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

export const LiveMonitoring: React.FC = () => {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRecord, setSelectedRecord] = useState<SensorRecord | null>(null);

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
      setSelectedRecord(null);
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

  // Polling data every 5 seconds
  const { data: records, isLoading, isError, refetch } = useQuery<SensorRecord[]>({
    queryKey: ['liveSensors'],
    queryFn: async () => {
      const res = await fetch('/api/sensors/live', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load sensors');
      return res.json();
    },
    refetchInterval: 5000
  });

  // Table states
  const [search, setSearch] = useState('');
  const [filterHealth, setFilterHealth] = useState('ALL');
  const [filterBattery, setFilterBattery] = useState('ALL');
  const [filterRssi, setFilterRssi] = useState('ALL');
  const [filterWard, setFilterWard] = useState('ALL');
  
  // Sorting states
  const [sortField, setSortField] = useState<keyof SensorRecord>('stationId');
  const [sortAsc, setSortAsc] = useState(true);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const handleSort = (field: keyof SensorRecord) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const formatTimestamp = (isoString: string | null) => {
    if (!isoString) return '--';
    const date = new Date(isoString);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' + 
      date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // 1. Filter records
  const filteredRecords = (records || []).filter((r) => {
    const matchesSearch = 
      r.stationId.toLowerCase().includes(search.toLowerCase()) ||
      (r.wardNo && r.wardNo.toLowerCase().includes(search.toLowerCase())) ||
      (r.location && r.location.toLowerCase().includes(search.toLowerCase()));

    const matchesHealth = filterHealth === 'ALL' || r.sensorHealth === filterHealth;
    
    // Battery filter
    let matchesBattery = true;
    if (filterBattery === 'LOW') {
      matchesBattery = r.battery !== null && r.battery < 5.0;
    } else if (filterBattery === 'NORMAL') {
      matchesBattery = r.battery !== null && r.battery >= 5.0;
    }

    // RSSI Filter
    let matchesRssi = true;
    if (filterRssi === 'WEAK') {
      matchesRssi = r.rssi !== null && r.rssi < -85;
    } else if (filterRssi === 'GOOD') {
      matchesRssi = r.rssi !== null && r.rssi >= -85;
    }

    const matchesWard = filterWard === 'ALL' || r.wardNo === filterWard;

    return matchesSearch && matchesHealth && matchesBattery && matchesRssi && matchesWard;
  });

  // 2. Sort records
  const sortedRecords = [...filteredRecords].sort((a, b) => {
    let valA = a[sortField];
    let valB = b[sortField];

    if (valA === null || valA === undefined) return sortAsc ? 1 : -1;
    if (valB === null || valB === undefined) return sortAsc ? -1 : 1;

    if (typeof valA === 'string' && typeof valB === 'string') {
      return sortAsc 
        ? valA.localeCompare(valB) 
        : valB.localeCompare(valA);
    } else if (Array.isArray(valA) && Array.isArray(valB)) {
      return sortAsc ? valA.length - valB.length : valB.length - valA.length;
    } else {
      return sortAsc 
        ? (valA as number) - (valB as number) 
        : (valB as number) - (valA as number);
    }
  });

  // Unique list of Wards
  const uniqueWards = Array.from(new Set((records || []).map(r => r.wardNo).filter(Boolean))) as string[];

  // Pagination bounds
  const totalRows = sortedRecords.length;
  const totalPages = Math.ceil(totalRows / rowsPerPage) || 1;
  const paginatedRecords = sortedRecords.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  // CSV Export
  const exportToCSV = (fileType: 'csv' | 'xls') => {
    const headers = [
      'Station ID', 'Ward', 'Location', 'Distance (mm)', 
      'Battery (V)', 'Solar Voltage (V)', 'Solar Current (A)', 
      'Solar Power (W)', 'CSQ', 'RSSI (dBm)', 'Sensor Health', 'Timestamp'
    ];

    const rows = sortedRecords.map(r => [
      r.stationId,
      r.wardNo || 'N/A',
      `"${r.location?.replace(/"/g, '""') || 'N/A'}"`,
      r.averageDistance !== null ? `${r.averageDistance} mm` : 'N/A',
      r.battery ?? 'N/A',
      r.solarVoltage ?? 'N/A',
      r.solarCurrent ?? 'N/A',
      r.solarPower ?? 'N/A',
      r.csq ?? 'N/A',
      r.rssi ?? 'N/A',
      r.sensorHealth,
      r.timestamp ? new Date(r.timestamp).toISOString() : 'N/A'
    ]);

    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `SOLOGIX_Telemetry_Logs_${Date.now()}.${fileType === 'csv' ? 'csv' : 'xls'}`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const triggerPrint = () => {
    window.print();
  };

  // Process data for the Recharts 60-second line chart
  const getChartData = () => {
    if (!selectedRecord || !selectedRecord.distanceValues) return [];
    return selectedRecord.distanceValues.map((val, idx) => ({
      second: idx + 1,
      distance: val
    }));
  };

  if (isLoading && !records) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <RefreshCw className="animate-spin h-10 w-10 text-blue-600" />
        <p className="text-sm font-semibold text-slate-500">Loading live sensor logs...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-800 p-6 rounded-xl flex items-center justify-between">
        <div>
          <h4 className="font-bold">Sync Error</h4>
          <p className="text-xs text-red-700 mt-1">Failed to gather live logs from VM.</p>
        </div>
        <button onClick={() => refetch()} className="bg-white border border-red-300 text-red-700 px-4 py-2 rounded-lg text-xs font-bold hover:bg-red-50">
          RETRY
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Live Sensor Monitoring</h2>
          <p className="text-xs text-slate-500 mt-1">Real-time telemetric logs and equipment health records</p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={() => exportToCSV('csv')}
            className="flex items-center px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-all"
          >
            <Download className="h-4 w-4 mr-2 text-slate-500" />
            CSV
          </button>
          <button 
            onClick={() => exportToCSV('xls')}
            className="flex items-center px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-all"
          >
            <Download className="h-4 w-4 mr-2 text-slate-500" />
            EXCEL
          </button>
          <button 
            onClick={triggerPrint}
            className="flex items-center px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-all"
          >
            <Printer className="h-4 w-4 mr-2 text-slate-500" />
            PRINT TABLE
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Global Search */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Search</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-slate-400" />
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                placeholder="ID, ward, location..."
                className="block w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
              />
            </div>
          </div>

          {/* Health Filter */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Sensor Health</label>
            <select
              value={filterHealth}
              onChange={(e) => { setFilterHealth(e.target.value); setCurrentPage(1); }}
              className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="ALL">All Health States</option>
              <option value="OK">OK</option>
              <option value="FAULT">FAULT</option>
              <option value="UNKNOWN">UNKNOWN</option>
            </select>
          </div>

          {/* Battery Filter */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Battery Status</label>
            <select
              value={filterBattery}
              onChange={(e) => { setFilterBattery(e.target.value); setCurrentPage(1); }}
              className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Levels</option>
              <option value="LOW">Low (&lt; 5.0 V)</option>
              <option value="NORMAL">Normal (&gt;= 5.0 V)</option>
            </select>
          </div>

          {/* RSSI Filter */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Signal Strength (RSSI)</label>
            <select
              value={filterRssi}
              onChange={(e) => { setFilterRssi(e.target.value); setCurrentPage(1); }}
              className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Signals</option>
              <option value="WEAK">Weak (&lt; -85 dBm)</option>
              <option value="GOOD">Good (&gt;= -85 dBm)</option>
            </select>
          </div>

          {/* Ward Filter */}
          <div>
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Ward No.</label>
            <select
              value={filterWard}
              onChange={(e) => { setFilterWard(e.target.value); setCurrentPage(1); }}
              className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Wards</option>
              {uniqueWards.map(w => (
                <option key={w} value={w}>Ward {w}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Table Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden print:border-none print:shadow-none">
        <style>{`
          .custom-scrollbar::-webkit-scrollbar {
            height: 8px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: #f8fafc;
            border-radius: 4px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #cbd5e1;
            border-radius: 4px;
            border: 2px solid #f8fafc;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
            background: #94a3b8;
          }
        `}</style>
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                <th className="p-3 text-xs font-bold cursor-pointer hover:bg-slate-100" onClick={() => handleSort('stationId')}>
                  <div className="flex items-center">Station ID <ArrowUpDown className="h-3 w-3 ml-1" /></div>
                </th>
                <th className="p-3 text-xs font-bold cursor-pointer hover:bg-slate-100" onClick={() => handleSort('wardNo')}>
                  <div className="flex items-center">Ward <ArrowUpDown className="h-3 w-3 ml-1" /></div>
                </th>
                <th className="p-3 text-xs font-bold">Location</th>
                <th className="p-3 text-xs font-bold cursor-pointer hover:bg-slate-100" onClick={() => handleSort('averageDistance')}>
                  <div className="flex items-center">Distance <ArrowUpDown className="h-3 w-3 ml-1" /></div>
                </th>
                <th className="p-3 text-xs font-bold cursor-pointer hover:bg-slate-100" onClick={() => handleSort('battery')}>
                  <div className="flex items-center">Battery <ArrowUpDown className="h-3 w-3 ml-1" /></div>
                </th>
                <th className="p-3 text-xs font-bold">Solar (V/I/P)</th>
                <th className="p-3 text-xs font-bold">CSQ / RSSI</th>
                <th className="p-3 text-xs font-bold cursor-pointer hover:bg-slate-100" onClick={() => handleSort('sensorHealth')}>
                  <div className="flex items-center">Health <ArrowUpDown className="h-3 w-3 ml-1" /></div>
                </th>
                <th className="p-3 text-xs font-bold cursor-pointer hover:bg-slate-100" onClick={() => handleSort('timestamp')}>
                  <div className="flex items-center">Updated <ArrowUpDown className="h-3 w-3 ml-1" /></div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {paginatedRecords.length > 0 ? (
                paginatedRecords.map((r) => {
                  const isBatteryLow = r.battery !== null && r.battery < 5.0;
                  const isRssiWeak = r.rssi !== null && r.rssi < -85;
                  const isHealthOk = r.sensorHealth === 'OK';

                  return (
                    <tr 
                      key={r.stationId} 
                      onClick={() => setSelectedRecord(r)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-all"
                    >
                      <td className="p-3 font-mono font-bold text-blue-900">{r.stationId}</td>
                      <td className="p-3 font-medium text-slate-600">Ward {r.wardNo || 'N/A'}</td>
                      <td className="p-3 max-w-[160px] truncate text-slate-600" title={r.location || ''}>{r.location || 'N/A'}</td>
                      <td className="p-3 font-semibold text-slate-800">
                        {r.averageDistance !== null ? `${r.averageDistance} mm` : '--'}
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isBatteryLow ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {r.battery !== null ? `${r.battery.toFixed(2)} V` : '--'}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600 font-mono">
                        {r.solarVoltage !== null ? `${r.solarVoltage.toFixed(2)}V` : '--'} /{' '}
                        {r.solarCurrent !== null ? `${r.solarCurrent.toFixed(2)}A` : '--'} /{' '}
                        {r.solarPower !== null ? `${r.solarPower.toFixed(2)}W` : '--'}
                      </td>
                      <td className="p-3 text-slate-600">
                        <span className="font-semibold">CSQ: {r.csq ?? '--'}</span>
                        <span className="text-slate-300 mx-1">|</span>
                        <span className={`font-mono ${isRssiWeak ? 'text-orange-600 font-bold' : ''}`}>
                          {r.rssi !== null ? `${r.rssi} dBm` : '--'}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          isHealthOk ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                        }`}>
                          {r.sensorHealth}
                        </span>
                      </td>
                      <td className="p-3 text-slate-500 font-mono whitespace-nowrap">{formatTimestamp(r.timestamp)}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400 font-medium">
                    No stations matched the selected search or filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalRows > 0 && (
          <div className="bg-white border-t border-slate-200 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
            <div className="text-xs text-slate-500">
              Showing <span className="font-bold text-slate-700">{Math.min(totalRows, (currentPage - 1) * rowsPerPage + 1)}</span> to{' '}
              <span className="font-bold text-slate-700">{Math.min(totalRows, currentPage * rowsPerPage)}</span> of{' '}
              <span className="font-bold text-slate-700">{totalRows}</span> stations
            </div>
            
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2">
                <span className="text-xs text-slate-500">Rows:</span>
                <select
                  value={rowsPerPage}
                  onChange={(e) => { setRowsPerPage(parseInt(e.target.value)); setCurrentPage(1); }}
                  className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <div className="flex items-center space-x-1">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                  className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono px-2">
                  {currentPage} of {totalPages}
                </span>
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                  className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Slide-over Detail Drawer Panel */}
      {selectedRecord && (
        <div className="fixed inset-0 overflow-hidden z-50 print:hidden">
          <div className="absolute inset-0 overflow-hidden">
            {/* Backdrop */}
            <div 
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" 
              onClick={() => setSelectedRecord(null)}
            />

            {/* Panel container */}
            <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
              <div className="pointer-events-auto w-screen max-w-2xl transform bg-white shadow-2xl transition-all duration-300 ease-in-out flex flex-col h-full border-l border-slate-200">
                
                {/* Header */}
                <div className="px-6 py-5 bg-[#0B3C5D] text-white flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Cpu className="h-5 w-5 text-blue-200 animate-pulse" />
                    <div>
                      <h2 className="text-md font-bold font-mono tracking-wide">{selectedRecord.stationId}</h2>
                      <p className="text-[10px] text-blue-200 font-medium">Ward {selectedRecord.wardNo || '--'} | {selectedRecord.location}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedRecord(null)}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-blue-100 hover:text-white transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Body Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  
                  {/* Geographic Details */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <h3 className="text-xs font-bold text-[#0B3C5D] flex items-center border-b border-slate-200 pb-2">
                      <MapPin className="h-4 w-4 mr-1.5 text-blue-600" /> Geographic Master Details
                    </h3>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div><strong className="text-slate-500">Location:</strong> <span className="text-slate-800">{selectedRecord.location || 'N/A'}</span></div>
                      <div><strong className="text-slate-500">Ward Number:</strong> <span className="text-slate-800">Ward {selectedRecord.wardNo || 'N/A'}</span></div>
                      <div><strong className="text-slate-500">Latitude:</strong> <span className="text-slate-800 font-mono">{selectedRecord.latitude ?? 'N/A'}</span></div>
                      <div><strong className="text-slate-500">Longitude:</strong> <span className="text-slate-800 font-mono">{selectedRecord.longitude ?? 'N/A'}</span></div>
                      <div><strong className="text-slate-500">Radar Serial No:</strong> <span className="text-slate-800 font-mono">{selectedRecord.radarSensorSno || 'N/A'}</span></div>
                      <div><strong className="text-slate-500">Pit Total Depth:</strong> <span className="text-slate-800">{selectedRecord.pitDepth !== null ? `${selectedRecord.pitDepth} m` : 'N/A'}</span></div>
                      <div><strong className="text-slate-500">JE Inspector:</strong> <span className="text-slate-800">{selectedRecord.jeName || 'N/A'} ({selectedRecord.contactNo || 'N/A'})</span></div>
                      <div><strong className="text-slate-500">JE Email:</strong> <span className="text-slate-800 truncate">{selectedRecord.jeEmail || 'N/A'}</span></div>
                    </div>
                  </div>

                  {/* Distance Statistics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-blue-50/50 border border-blue-200 p-4 rounded-xl text-center">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Latest Distance</p>
                      <h4 className="text-xl font-black text-[#0B3C5D] mt-1">
                        {selectedRecord.latestDistance !== null ? `${selectedRecord.latestDistance} mm` : '--'}
                      </h4>
                    </div>
                    <div className="bg-emerald-50/50 border border-emerald-200 p-4 rounded-xl text-center">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Average Distance</p>
                      <h4 className="text-xl font-black text-emerald-800 mt-1">
                        {selectedRecord.averageDistance !== null ? `${selectedRecord.averageDistance} mm` : '--'}
                      </h4>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Minimum Distance</p>
                      <h4 className="text-xl font-black text-slate-800 mt-1">
                        {selectedRecord.minDistance !== null ? `${selectedRecord.minDistance} mm` : '--'}
                      </h4>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-center">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Maximum Distance</p>
                      <h4 className="text-xl font-black text-slate-800 mt-1">
                        {selectedRecord.maxDistance !== null ? `${selectedRecord.maxDistance} mm` : '--'}
                      </h4>
                    </div>
                  </div>

                  {/* 60 Seconds Distance Line Chart */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                    <h3 className="text-xs font-bold text-slate-800 flex items-center border-b border-slate-100 pb-2 mb-3">
                      <Radio className="h-4 w-4 mr-1.5 text-blue-600" /> 60-Second Distance Telemetry
                    </h3>
                    {selectedRecord.distanceValues.length > 0 ? (
                      <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={getChartData()} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                            <XAxis dataKey="second" name="Second" stroke="#94a3b8" tick={{ fontSize: 9 }} />
                            <YAxis unit=" mm" stroke="#94a3b8" tick={{ fontSize: 10 }} domain={['dataMin - 5', 'dataMax + 5']} />
                            <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '8px' }} />
                            <Line type="monotone" dataKey="distance" name="Distance" stroke="#0ea5e9" strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-56 flex items-center justify-center text-slate-400 text-xs">
                        No second-by-second telemetric arrays recorded.
                      </div>
                    )}
                  </div>

                  {/* Health and Hardware Diagnostics */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <h3 className="text-xs font-bold text-[#0B3C5D] flex items-center border-b border-slate-200 pb-2">
                      <Shield className="h-4 w-4 mr-1.5 text-emerald-600" /> Telemetric Hardware Health
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs font-medium">
                      <div className="flex items-center space-x-2 bg-white border border-slate-200 p-2.5 rounded-lg">
                        <Battery className="h-4 w-4 text-amber-500" />
                        <div>
                          <p className="text-[10px] text-slate-400">Battery</p>
                          <p className="text-slate-800">{selectedRecord.battery !== null ? `${selectedRecord.battery.toFixed(2)} V` : '--'}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 bg-white border border-slate-200 p-2.5 rounded-lg">
                        <Wifi className="h-4 w-4 text-blue-500" />
                        <div>
                          <p className="text-[10px] text-slate-400">Signal (CSQ)</p>
                          <p className="text-slate-800">{selectedRecord.csq ?? '--'}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 bg-white border border-slate-200 p-2.5 rounded-lg">
                        <Wifi className="h-4 w-4 text-indigo-500" />
                        <div>
                          <p className="text-[10px] text-slate-400">RSSI</p>
                          <p className="text-slate-800">{selectedRecord.rssi !== null ? `${selectedRecord.rssi} dBm` : '--'}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 bg-white border border-slate-200 p-2.5 rounded-lg">
                        <Sun className="h-4 w-4 text-amber-600" />
                        <div>
                          <p className="text-[10px] text-slate-400">Solar Voltage</p>
                          <p className="text-slate-800">{selectedRecord.solarVoltage !== null ? `${selectedRecord.solarVoltage.toFixed(2)} V` : '--'}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 bg-white border border-slate-200 p-2.5 rounded-lg">
                        <Sun className="h-4 w-4 text-orange-500" />
                        <div>
                          <p className="text-[10px] text-slate-400">Solar Current</p>
                          <p className="text-slate-800">{selectedRecord.solarCurrent !== null ? `${selectedRecord.solarCurrent.toFixed(2)} A` : '--'}</p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 bg-white border border-slate-200 p-2.5 rounded-lg">
                        <Sun className="h-4 w-4 text-yellow-600" />
                        <div>
                          <p className="text-[10px] text-slate-400">Solar Power</p>
                          <p className="text-slate-800">{selectedRecord.solarPower !== null ? `${selectedRecord.solarPower.toFixed(2)} W` : '--'}</p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="pt-2 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                      <span className="flex items-center"><Clock className="h-3 w-3 mr-1" /> Telemetry: {formatTimestamp(selectedRecord.timestamp)}</span>
                      <span className="flex items-center"><Shield className="h-3 w-3 mr-1" /> Health: {selectedRecord.sensorHealth}</span>
                    </div>
                  </div>

                </div>

                {/* Footer buttons */}
                <div className={`px-6 py-4 border-t border-slate-200 bg-slate-50 flex ${canDeleteSensor ? 'justify-between' : 'justify-end'}`}>
                  {canDeleteSensor && (
                    <button
                      onClick={() => handleDeleteSensor(selectedRecord.stationId)}
                      disabled={deleteSensorMutation.isPending}
                      className="flex items-center px-4 py-2 bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 hover:text-red-900 transition-colors text-xs font-bold rounded-lg disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      {deleteSensorMutation.isPending ? 'REMOVING...' : 'REMOVE SENSOR'}
                    </button>
                  )}
                  <button 
                    onClick={() => setSelectedRecord(null)}
                    className="px-5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-lg shadow-sm hover:bg-slate-50"
                  >
                    CLOSE DETAILS
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
