import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { 
  FileText, Search, Download, Printer, RefreshCw, 
  ChevronLeft, ChevronRight 
} from 'lucide-react';

interface StationMaster {
  stationId: string;
  location: string;
  wardNo: string | null;
}

interface ReportRow {
  stationId: string;
  wardNo: string;
  location: string;
  averageDistance: number | null;
  latestDistance: number | null;
  minDistance: number | null;
  maxDistance: number | null;
  timestamp: string;
  sensorHealth: string;
  battery: number | null;
  csq: number | null;
  rssi: number | null;
  solarVoltage: number | null;
  solarCurrent: number | null;
  solarPower: number | null;
}

export const Reports: React.FC = () => {
  const { token } = useAuth();

  // Filter states
  const [stationId, setStationId] = useState('');
  const [wardNo, setWardNo] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [health, setHealth] = useState('');

  // Loaded report records
  const [reportRecords, setReportRecords] = useState<ReportRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 15;

  // 1. Fetch Station List for filters
  const { data: stations } = useQuery<StationMaster[]>({
    queryKey: ['reportStations'],
    queryFn: async () => {
      const res = await fetch('/api/sensors/master', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load stations');
      return res.json();
    }
  });

  const uniqueWards = Array.from(
    new Set((stations || []).map((s) => s.wardNo).filter(Boolean))
  ) as string[];

  // Fetch Report Data
  const handleQueryReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setSearched(true);
    setCurrentPage(1);

    try {
      const queryParams = new URLSearchParams();
      if (stationId) queryParams.append('stationId', stationId);
      if (wardNo) queryParams.append('wardNo', wardNo);
      if (startDate) queryParams.append('startDate', new Date(startDate).toISOString());
      if (endDate) queryParams.append('endDate', new Date(endDate).toISOString());
      if (health) queryParams.append('health', health);

      const res = await fetch(`/api/reports/export?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) throw new Error('Failed to fetch report');
      const data = await res.json();
      setReportRecords(data);
    } catch (error) {
      console.error(error);
      alert('Error fetching report logs.');
    } finally {
      setSearching(false);
    }
  };

  const handleExport = (format: 'csv' | 'xls') => {
    if (reportRecords.length === 0) return;

    const headers = [
      'Station ID', 'Ward Number', 'Location', 'Average Distance (mm)', 
      'Battery (V)', 'Solar Voltage (V)', 'Solar Current (A)', 
      'Solar Power (W)', 'CSQ', 'RSSI (dBm)', 'Sensor Health', 'Timestamp'
    ];

    const rows = reportRecords.map(r => [
      r.stationId,
      r.wardNo,
      `"${r.location.replace(/"/g, '""')}"`,
      r.averageDistance !== null ? `${r.averageDistance} mm` : 'N/A',
      r.battery ?? 'N/A',
      r.solarVoltage ?? 'N/A',
      r.solarCurrent ?? 'N/A',
      r.solarPower ?? 'N/A',
      r.csq ?? 'N/A',
      r.rssi ?? 'N/A',
      r.sensorHealth,
      new Date(r.timestamp).toISOString()
    ]);

    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `SOLOGIX_Historical_Report_${Date.now()}.${format === 'csv' ? 'csv' : 'xls'}`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const triggerPrint = () => {
    window.print();
  };

  const formatTimestamp = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' + 
      date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  // Pagination logic
  const totalRows = reportRecords.length;
  const totalPages = Math.ceil(totalRows / rowsPerPage) || 1;
  const paginatedRows = reportRecords.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Reports & Historical Logs</h2>
          <p className="text-xs text-slate-500 mt-1">Export sensor logs directly to CSV, Excel, or PDF</p>
        </div>

        {reportRecords.length > 0 && (
          <div className="flex items-center gap-3">
            <button 
              onClick={() => handleExport('csv')}
              className="flex items-center px-4 py-2 bg-[#0B3C5D] text-white rounded-lg text-xs font-bold shadow hover:bg-[#072a44] transition-colors"
            >
              <Download className="h-4 w-4 mr-2" />
              EXPORT CSV
            </button>
            <button 
              onClick={() => handleExport('xls')}
              className="flex items-center px-4 py-2 bg-[#328CC1] text-white rounded-lg text-xs font-bold shadow hover:bg-sky-700 transition-colors"
            >
              <Download className="h-4 w-4 mr-2" />
              EXPORT EXCEL
            </button>
            <button 
              onClick={triggerPrint}
              className="flex items-center px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold shadow hover:bg-slate-50 transition-colors"
            >
              <Printer className="h-4 w-4 mr-2 text-slate-500" />
              PRINT PDF
            </button>
          </div>
        )}
      </div>

      {/* Query Filters panel */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm print:hidden">
        <form onSubmit={handleQueryReport} className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Station dropdown */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Station ID</label>
              <select
                value={stationId}
                onChange={(e) => setStationId(e.target.value)}
                className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Stations</option>
                {stations?.map(s => (
                  <option key={s.stationId} value={s.stationId}>{s.stationId}</option>
                ))}
              </select>
            </div>

            {/* Ward dropdown */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Ward No.</label>
              <select
                value={wardNo}
                onChange={(e) => setWardNo(e.target.value)}
                className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Wards</option>
                {uniqueWards.map(w => (
                  <option key={w} value={w}>Ward {w}</option>
                ))}
              </select>
            </div>

            {/* Start Date */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Start Date & Time</label>
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="block w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">End Date & Time</label>
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="block w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Health dropdown */}
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Sensor Health</label>
              <select
                value={health}
                onChange={(e) => setHealth(e.target.value)}
                className="block w-full px-3 py-2 border border-slate-300 bg-white rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All States</option>
                <option value="OK">OK</option>
                <option value="FAULT">FAULT</option>
                <option value="UNKNOWN">UNKNOWN</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={searching}
              className="flex items-center px-6 py-2.5 bg-[#0B3C5D] text-white rounded-lg text-xs font-bold shadow hover:bg-[#072a44] disabled:opacity-60 transition-colors"
            >
              {searching ? (
                <>
                  <RefreshCw className="animate-spin h-4 w-4 mr-2" />
                  QUERYING TELEMETRY...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 mr-2" />
                  GENERATE HISTORICAL REPORT
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Query Results Table */}
      {searched && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden print:border-none print:shadow-none">
          <div className="p-6 border-b border-slate-200 flex items-center justify-between print:border-none print:px-0">
            <div className="flex items-center space-x-2">
              <FileText className="h-5 w-5 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-800">Generated Historical Log Preview</h3>
            </div>
            <span className="text-xs font-mono text-slate-500 font-bold bg-slate-50 border border-slate-200 px-3 py-1 rounded">
              {totalRows} records found
            </span>
          </div>

          {reportRecords.length > 0 ? (
            <>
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
                      <th className="p-3 text-xs font-bold tracking-wider">Station ID</th>
                      <th className="p-3 text-xs font-bold tracking-wider">Ward</th>
                      <th className="p-3 text-xs font-bold tracking-wider">Location</th>
                      <th className="p-3 text-xs font-bold tracking-wider">Average Distance</th>
                      <th className="p-3 text-xs font-bold tracking-wider">Battery</th>
                      <th className="p-3 text-xs font-bold">Solar (V/I/P)</th>
                      <th className="p-3 text-xs font-bold">CSQ / RSSI</th>
                      <th className="p-3 text-xs font-bold tracking-wider">Health</th>
                      <th className="p-3 text-xs font-bold tracking-wider">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {paginatedRows.map((r, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-3 font-mono font-bold text-slate-700">{r.stationId}</td>
                        <td className="p-3 font-medium text-slate-600">Ward {r.wardNo}</td>
                        <td className="p-3 max-w-[160px] truncate text-slate-600" title={r.location}>{r.location}</td>
                        <td className="p-3 font-semibold">{r.averageDistance !== null ? `${r.averageDistance} mm` : '--'}</td>
                        <td className="p-3 font-mono">{r.battery !== null ? `${Number(r.battery).toFixed(2)} V` : '--'}</td>
                        <td className="p-3 font-mono text-slate-600">
                          {r.solarVoltage !== null ? `${r.solarVoltage.toFixed(2)}V` : '--'} /{' '}
                          {r.solarCurrent !== null ? `${r.solarCurrent.toFixed(2)}A` : '--'} /{' '}
                          {r.solarPower !== null ? `${r.solarPower.toFixed(2)}W` : '--'}
                        </td>
                        <td className="p-3">
                          CSQ: {r.csq ?? '--'} / <span className="font-mono">{r.rssi !== null ? `${r.rssi} dBm` : '--'}</span>
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.sensorHealth === 'OK' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                            {r.sensorHealth}
                          </span>
                        </td>
                        <td className="p-3 text-slate-500 font-mono whitespace-nowrap">{formatTimestamp(r.timestamp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="bg-white border-t border-slate-200 px-6 py-4 flex items-center justify-between print:hidden">
                <span className="text-xs text-slate-500">
                  Showing Page <span className="font-bold text-slate-700">{currentPage}</span> of{' '}
                  <span className="font-bold text-slate-700">{totalPages}</span>
                </span>
                <div className="flex items-center space-x-1">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(currentPage - 1)}
                    className="p-1 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(currentPage + 1)}
                    className="p-1 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-12 text-center text-slate-400 font-medium">
              No historical records found for the selected parameters.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
