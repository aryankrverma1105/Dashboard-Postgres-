declare const google: any;
import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { RefreshCw, MapPin, AlertTriangle } from 'lucide-react';

interface SensorRecord {
  stationId: string;
  wardNo: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  averageDistance: number | null;
  timestamp: string | null;
  sensorHealth: string;
  battery: number | null;
  csq: number | null;
  rssi: number | null;
  solarVoltage: number | null;
  solarCurrent: number | null;
  solarPower: number | null;
}

declare global {
  interface Window {
    initGoogleMapCallback?: () => void;
  }
}

export const SensorMap: React.FC = () => {
  const { token } = useAuth();
  const mapRef = useRef<HTMLDivElement | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const mapInstanceRef = useRef<any | null>(null);
  const markersRef = useRef<any[]>([]);

  // Fetch telemetry records every 5 seconds
  const { data: records, isLoading, isError } = useQuery<SensorRecord[]>({
    queryKey: ['mapSensors'],
    queryFn: async () => {
      const res = await fetch('/api/sensors/live', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load sensors');
      return res.json();
    },
    refetchInterval: 5000
  });

  // Google Maps API Script Loader
  useEffect(() => {
    if ((window as any).google?.maps) {
      setMapLoaded(true);
      return;
    }

    const apiKey = ((import.meta as any).env.VITE_GOOGLE_MAPS_KEY as string) || '';
    if (!apiKey) {
      setLoadError('Google Maps API Key is missing. Please add VITE_GOOGLE_MAPS_KEY to your environment variables.');
      return;
    }

    // Set global callback
    window.initGoogleMapCallback = () => {
      setMapLoaded(true);
    };

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&callback=initGoogleMapCallback`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      setLoadError('Failed to load Google Maps SDK. Please check network connection and API key permissions.');
    };

    document.head.appendChild(script);

    return () => {
      delete window.initGoogleMapCallback;
    };
  }, []);

  // Initialize and update markers
  useEffect(() => {
    if (!mapLoaded || !records || !mapRef.current) return;

    const google = (window as any).google;

    // Filter stations with valid coordinates
    const stationsWithCoords = records.filter(
      (r) => r.latitude !== null && r.longitude !== null
    );

    if (stationsWithCoords.length === 0) return;

    // Center map on average coords if not initialized
    if (!mapInstanceRef.current) {
      const avgLat = stationsWithCoords.reduce((acc, curr) => acc + (curr.latitude || 0), 0) / stationsWithCoords.length;
      const avgLng = stationsWithCoords.reduce((acc, curr) => acc + (curr.longitude || 0), 0) / stationsWithCoords.length;

      mapInstanceRef.current = new google.maps.Map(mapRef.current, {
        center: { lat: avgLat, lng: avgLng },
        zoom: 13,
        styles: [
          {
            featureType: 'administrative.land_parcel',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }]
          },
          {
            featureType: 'poi',
            elementType: 'labels.text',
            stylers: [{ visibility: 'off' }]
          }
        ]
      });
    }

    // Clear old markers
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    // Add new markers
    stationsWithCoords.forEach((r) => {
      // Color coding logic:
      // Red: Sensor Offline (updated > 10m ago)
      // Yellow: Battery Low (battery < 5.0 V)
      // Orange: Weak Signal (rssi < -85 dBm or csq < 12)
      // Green: Sensor OK
      let markerColor = 'green';
      
      const oneHourAgo = new Date();
      oneHourAgo.setHours(oneHourAgo.getHours() - 1);
      const isOffline = !r.timestamp || new Date(r.timestamp) < oneHourAgo;

      if (isOffline) {
        markerColor = 'red';
      } else if (r.battery !== null && r.battery < 5.0) {
        markerColor = 'yellow';
      } else if ((r.rssi !== null && r.rssi < -85) || (r.csq !== null && r.csq < 12)) {
        markerColor = 'orange';
      } else if (r.sensorHealth === 'OK') {
        markerColor = 'green';
      } else {
        markerColor = 'red'; // Default offline/fault
      }

      const pinUrl = `https://maps.google.com/mapfiles/ms/icons/${markerColor}-dot.png`;

      const marker = new google.maps.Marker({
        position: { lat: r.latitude!, lng: r.longitude! },
        map: mapInstanceRef.current!,
        title: r.stationId,
        icon: pinUrl
      });

      // Info window popup content matching requirements
      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div style="font-family: Inter, sans-serif; padding: 12px; max-width: 280px; color: #1e293b;">
            <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 8px;">
              <span style="font-weight: 800; font-size: 13px; font-family: monospace; color: #0B3C5D;">${r.stationId}</span>
              <span style="font-size: 11px; font-weight: bold; background-color: #f1f5f9; padding: 2px 6px; border-radius: 4px;">Ward ${r.wardNo || '--'}</span>
            </div>
            <div style="font-size: 11px; margin-bottom: 6px;">
              <strong>Location:</strong> ${r.location || 'N/A'}
            </div>
            <div style="display: grid; grid-template-columns: 1fr; gap: 4px; font-size: 10px; margin-bottom: 8px; background-color: #f8fafc; padding: 8px; border-radius: 6px;">
              <div><strong>Avg Distance:</strong> ${r.averageDistance !== null ? `${r.averageDistance} mm` : '--'}</div>
              <div><strong>Battery:</strong> ${r.battery !== null ? `${Number(r.battery).toFixed(2)} V` : '--'}</div>
              <div><strong>Solar (V/I/P):</strong> ${r.solarVoltage !== null ? `${Number(r.solarVoltage).toFixed(2)}V` : '--'} / ${r.solarCurrent !== null ? `${Number(r.solarCurrent).toFixed(2)}A` : '--'} / ${r.solarPower !== null ? `${Number(r.solarPower).toFixed(2)}W` : '--'}</div>
              <div><strong>CSQ / RSSI:</strong> CSQ: ${r.csq ?? '--'} | ${r.rssi !== null ? `${r.rssi} dBm` : '--'}</div>
              <div><strong>Sensor Health:</strong> <span style="font-weight: bold; color: ${r.sensorHealth === 'OK' ? '#10b981' : '#ef4444'}">${r.sensorHealth}</span></div>
            </div>
            <div style="font-size: 9px; color: #94a3b8; font-family: monospace;">
              Last Update: ${r.timestamp ? new Date(r.timestamp).toLocaleString('en-IN') : '--'}
            </div>
          </div>
        `
      });

      marker.addListener('click', () => {
        infoWindow.open(mapInstanceRef.current, marker);
      });

      markersRef.current.push(marker);
    });
  }, [mapLoaded, records]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <RefreshCw className="animate-spin h-10 w-10 text-blue-600" />
        <p className="text-sm font-semibold text-slate-500">Loading map stations...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-800 p-6 rounded-xl flex items-center justify-between">
        <div>
          <h4 className="font-bold">GIS Connection Lost</h4>
          <p className="text-xs text-red-700 mt-1">Failed to load live data coordinates from backend.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Geographical Live Monitoring</h2>
        <p className="text-xs text-slate-500 mt-1">Live station coordinates plotted directly from PostgreSQL database</p>
      </div>

      {/* Map Container */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm relative">
        {loadError ? (
          <div className="h-[500px] bg-slate-50 rounded-xl flex flex-col items-center justify-center p-8 text-center border border-dashed border-slate-300">
            <AlertTriangle className="h-12 w-12 text-amber-500 mb-3" />
            <h4 className="font-bold text-slate-800">Map Loading Restricted</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-md">{loadError}</p>
            <div className="mt-4 p-3 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs max-w-lg text-left">
              <strong>Instructions:</strong> To enable dynamic maps:
              <ol className="list-decimal list-inside mt-1 space-y-1">
                <li>Create a Google Maps API Key via GCP Console.</li>
                <li>Add it as <code>VITE_GOOGLE_MAPS_KEY=your_key</code> in <code>frontend/.env</code>.</li>
                <li>Rebuild or restart the docker compose container.</li>
              </ol>
            </div>
          </div>
        ) : (
          <>
            <div 
              ref={mapRef} 
              className="w-full h-[550px] rounded-xl border border-slate-200 overflow-hidden"
              id="google-live-map"
            ></div>
            
            {/* Color Legend */}
            <div className="absolute bottom-8 left-8 bg-white border border-slate-200 p-3 rounded-lg shadow-md text-xs space-y-2 z-10">
              <p className="font-bold text-slate-800 mb-1 border-b border-slate-100 pb-1.5 flex items-center">
                <MapPin className="h-4 w-4 mr-1 text-[#0B3C5D]" /> Legend
              </p>
              <div className="flex items-center space-x-2">
                <span className="h-3 w-3 rounded-full bg-emerald-500"></span>
                <span className="text-slate-600">Sensor OK</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="h-3 w-3 rounded-full bg-yellow-400"></span>
                <span className="text-slate-600">Battery Low (&lt; 5.0 V)</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="h-3 w-3 rounded-full bg-orange-400"></span>
                <span className="text-slate-600">Weak Signal (RSSI &lt; -85 or CSQ &lt; 12)</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="h-3 w-3 rounded-full bg-red-500"></span>
                <span className="text-slate-600">Sensor Offline (&gt; 1h)</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
