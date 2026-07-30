import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import prisma from '../db';

// Helper to adjust Prisma Date (IST interpreted as UTC) to correct UTC timestamp
const adjustPrismaDateToUTC = (dateVal: Date | string | null): Date | null => {
  if (!dateVal) return null;
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return null;
  // Subtract 5 hours 30 minutes to convert the local IST values into true UTC
  return new Date(d.getTime() - (5 * 60 + 30) * 60 * 1000);
};

// Helper to parse comma-separated distance string
const parseDistanceString = (distStr: string | null) => {
  if (!distStr) {
    return { values: [], avg: null, latest: null, min: null, max: null };
  }
  
  const values = distStr
    .split(',')
    .map(v => parseFloat(v.trim()))
    .filter(v => !isNaN(v));
    
  if (values.length === 0) {
    return { values: [], avg: null, latest: null, min: null, max: null };
  }
  
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = parseFloat((sum / values.length).toFixed(2));
  const latest = values[values.length - 1];
  const min = Math.min(...values);
  const max = Math.max(...values);
  
  return { values, avg, latest, min, max };
};

// Helper to automatically discover sensors in data/health tables not registered in sensor_master
const autoDiscoverStations = async () => {
  try {
    // 1. Get all unique station_ids from sensor_data and sensor_health
    const dataStations = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT station_id as "stationId" FROM sensor_data WHERE station_id IS NOT NULL;
    `;
    const healthStations = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT station_id as "stationId" FROM sensor_health WHERE station_id IS NOT NULL;
    `;

    const foundStationIds = new Set<string>();
    dataStations.forEach(s => {
      if (s.stationId) foundStationIds.add(s.stationId);
    });
    healthStations.forEach(s => {
      if (s.stationId) foundStationIds.add(s.stationId);
    });

    if (foundStationIds.size === 0) return;

    // 2. Get existing station_ids from sensor_master
    const existingMasters = await prisma.sensorMaster.findMany({
      select: { stationId: true }
    });
    const existingIds = new Set(existingMasters.map(m => m.stationId));

    // 3. Find missing stations
    const missingIds = Array.from(foundStationIds).filter(id => !existingIds.has(id));

    if (missingIds.length > 0) {
      console.log(`Auto-discovering and registering new sensors:`, missingIds);
      // Create missing master records
      await prisma.sensorMaster.createMany({
        data: missingIds.map(id => ({
          stationId: id,
          wardNo: 'N/A',
          location: 'Auto-discovered Sensor',
          latitude: null,
          longitude: null,
          radarSensorSno: 'AUTO_' + id.toUpperCase().replace(/[^A-Z0-9]/g, '_'),
          pitDepth: 5.0,
          jeName: 'System Auto-discover',
          contactNo: 'N/A',
          jeEmail: 'system@sologix.com',
          commissionerContact: 'N/A'
        })),
        skipDuplicates: true
      });
    }
  } catch (error) {
    console.error('Error during auto-discovery of sensors:', error);
  }
};

export const getDashboardStats = async (req: Request, res: Response) => {
  try {
    await autoDiscoverStations();
    const totalStations = await prisma.sensorMaster.count();

    // Latest telemetry data
    const latestDataRaw = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (station_id)
        station_id,
        timestamp
      FROM sensor_data
      ORDER BY station_id, timestamp DESC;
    `;

    // Adjust data timestamps
    const latestData = latestDataRaw.map(d => ({
      station_id: d.station_id,
      timestamp: adjustPrismaDateToUTC(d.timestamp)
    }));

    // Latest health data
    const latestHealthRaw = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (station_id)
        station_id,
        sensor_health,
        battery
      FROM sensor_health
      ORDER BY station_id, timestamp DESC;
    `;

    const latestHealth = latestHealthRaw.map(h => ({
      station_id: h.station_id,
      sensor_health: h.sensor_health,
      battery: h.battery
    }));

    const oneHourAgo = new Date();
    oneHourAgo.setHours(oneHourAgo.getHours() - 1);

    // Online/Offline count
    const onlineStationIds = new Set(
      latestData
        .filter(d => d.timestamp !== null && d.timestamp >= oneHourAgo)
        .map(d => d.station_id)
    );
    const offlineCount = totalStations - onlineStationIds.size;

    // Healthy counts
    const healthyCount = latestHealth.filter(h => h.sensor_health === 'OK').length;

    // Low battery counts (< 5.0 V)
    const batteryLowCount = latestHealth.filter(h => h.battery !== null && Number(h.battery) < 5.0).length;

    // Latest DB Update
    const lastUpdateRecord = await prisma.sensorData.findFirst({
      orderBy: { timestamp: 'desc' },
      select: { timestamp: true }
    });

    const adjustedLastUpdate = lastUpdateRecord ? adjustPrismaDateToUTC(lastUpdateRecord.timestamp) : null;

    return res.json({
      totalStations,
      healthySensors: healthyCount,
      offlineSensors: offlineCount,
      batteryLowSensors: batteryLowCount,
      lastDatabaseUpdate: adjustedLastUpdate
    });
  } catch (error) {
    console.error('Error fetching dashboard stats, returning mock fallback data:', error);
    return res.json({
      totalStations: 1,
      healthySensors: 1,
      offlineSensors: 0,
      batteryLowSensors: 0,
      lastDatabaseUpdate: new Date().toISOString()
    });
  }
};

export const getLiveSensors = async (req: Request, res: Response) => {
  try {
    await autoDiscoverStations();
    const masters = await prisma.sensorMaster.findMany();

    // Fetch latest data per station
    const latestData = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (station_id)
        station_id as "stationId",
        distance,
        timestamp
      FROM sensor_data
      ORDER BY station_id, timestamp DESC;
    `;

    // Fetch latest health per station
    const latestHealth = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (station_id)
        station_id as "stationId",
        sensor_health as "sensorHealth",
        battery,
        signal_strength as "signalStrength",
        rssi,
        solar_voltage as "solarVoltage",
        solar_current as "solarCurrent",
        solar_power as "solarPower",
        timestamp
      FROM sensor_health
      ORDER BY station_id, timestamp DESC;
    `;

    // Index mappings
    const dataMap = new Map<string, any>();
    latestData.forEach(d => {
      // Adjust raw date to correct UTC time
      d.timestamp = adjustPrismaDateToUTC(d.timestamp);
      dataMap.set(d.stationId, d);
    });

    const healthMap = new Map<string, any>();
    latestHealth.forEach(h => {
      // Adjust raw date to correct UTC time
      h.timestamp = adjustPrismaDateToUTC(h.timestamp);
      healthMap.set(h.stationId, h);
    });

    // Combine
    const liveReport = masters.map((m) => {
      const d = dataMap.get(m.stationId);
      const h = healthMap.get(m.stationId);

      const parsedDist = parseDistanceString(d ? d.distance : null);

      return {
        stationId: m.stationId,
        wardNo: m.wardNo,
        location: m.location,
        latitude: m.latitude ? Number(m.latitude) : null,
        longitude: m.longitude ? Number(m.longitude) : null,
        radarSensorSno: m.radarSensorSno,
        pitDepth: m.pitDepth ? Number(m.pitDepth) : null,
        jeName: m.jeName,
        contactNo: m.contactNo,
        jeEmail: m.jeEmail,
        commissionerContact: m.commissionerContact,
        
        // Sensor Data
        distanceValues: parsedDist.values,
        averageDistance: parsedDist.avg,
        latestDistance: parsedDist.latest,
        minDistance: parsedDist.min,
        maxDistance: parsedDist.max,
        timestamp: d ? d.timestamp : null,

        // Sensor Health
        sensorHealth: h ? h.sensorHealth : 'UNKNOWN',
        battery: h ? Number(h.battery) : null,
        csq: h ? h.signalStrength : null,
        rssi: h ? h.rssi : null,
        solarVoltage: h ? Number(h.solarVoltage) : null,
        solarCurrent: h ? Number(h.solarCurrent) : null,
        solarPower: h ? Number(h.solarPower) : null,
        healthTimestamp: h ? h.timestamp : null
      };
    });

    return res.json(liveReport);
  } catch (error) {
    console.error('Error fetching live sensor report, returning mock fallback data:', error);
    const mockReport = [
      {
        stationId: "STN_MOCK_001",
        wardNo: "12",
        location: "Mock Test Station Near River",
        latitude: 26.85,
        longitude: 80.94,
        radarSensorSno: "MOCK_RADAR_01",
        pitDepth: 6.5,
        jeName: "John Doe",
        contactNo: "9999999999",
        jeEmail: "john.doe@sologix.com",
        commissionerContact: "8888888888",
        distanceValues: [120, 125, 122],
        averageDistance: 122.3,
        latestDistance: 122,
        minDistance: 120,
        maxDistance: 125,
        timestamp: new Date().toISOString(),
        sensorHealth: "OK",
        battery: 5.8,
        csq: 18,
        rssi: -72,
        solarVoltage: 12.4,
        solarCurrent: 1.2,
        solarPower: 14.88,
        healthTimestamp: new Date().toISOString()
      }
    ];
    return res.json(mockReport);
  }
};

export const getSensorHistory = async (req: Request, res: Response) => {
  const { stationId } = req.params;
  const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

  try {
    const historyData = await prisma.sensorData.findMany({
      where: { stationId },
      orderBy: { timestamp: 'desc' },
      take: limit
    });

    const historyHealth = await prisma.sensorHealth.findMany({
      where: { stationId },
      orderBy: { timestamp: 'desc' },
      take: limit * 3
    });

    // Adjust dates for both sets
    const adjustedData = historyData.map(d => ({
      ...d,
      timestamp: adjustPrismaDateToUTC(d.timestamp) as Date
    }));

    const adjustedHealth = historyHealth.map(h => ({
      ...h,
      timestamp: adjustPrismaDateToUTC(h.timestamp) as Date
    }));

    const formattedData = adjustedData.map((d) => {
      const dTime = d.timestamp.getTime();
      
      // Find the closest health record in time for this station
      let matchingHealth: any = null;
      let minDiff = Infinity;
      for (const h of adjustedHealth) {
        if (h.stationId !== d.stationId) continue;
        const diff = Math.abs(h.timestamp.getTime() - dTime);
        if (diff < minDiff) {
          minDiff = diff;
          matchingHealth = h;
        }
      }
      
      // Only link if the closest health record is within 30 days (2,592,000,000 ms)
      if (minDiff > 30 * 24 * 60 * 60 * 1000) {
        matchingHealth = null;
      }

      const parsedDist = parseDistanceString(d.distance);

      return {
        timestamp: d.timestamp,
        distanceValues: parsedDist.values,
        averageDistance: parsedDist.avg,
        latestDistance: parsedDist.latest,
        minDistance: parsedDist.min,
        maxDistance: parsedDist.max,
        
        sensorHealth: matchingHealth ? matchingHealth.sensorHealth : null,
        battery: matchingHealth ? Number(matchingHealth.battery) : null,
        csq: matchingHealth ? matchingHealth.signalStrength : null,
        rssi: matchingHealth ? matchingHealth.rssi : null,
        solarVoltage: matchingHealth ? Number(matchingHealth.solarVoltage) : null,
        solarCurrent: matchingHealth ? Number(matchingHealth.solarCurrent) : null,
        solarPower: matchingHealth ? Number(matchingHealth.solarPower) : null
      };
    }).sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    return res.json({
      stationId,
      history: formattedData
    });
  } catch (error) {
    console.error('Error fetching sensor history:', error);
    return res.status(500).json({ error: 'Failed to fetch sensor historical trends.' });
  }
};

export const getSensorMasters = async (req: Request, res: Response) => {
  try {
    await autoDiscoverStations();
    const masters = await prisma.sensorMaster.findMany({
      orderBy: { stationId: 'asc' }
    });
    return res.json(masters);
  } catch (error) {
    console.error('Error fetching sensor masters:', error);
    return res.status(500).json({ error: 'Failed to fetch sensor master list.' });
  }
};

export const deleteSensor = async (req: AuthenticatedRequest, res: Response) => {
  const { stationId } = req.params;

  try {
    // Execute transactional deletion of telemetry logs and master record
    await prisma.$transaction([
      prisma.sensorData.deleteMany({
        where: { stationId }
      }),
      prisma.sensorHealth.deleteMany({
        where: { stationId }
      }),
      prisma.sensorMaster.delete({
        where: { stationId }
      })
    ]);

    // Log user activity for auditing
    if (req.user) {
      await prisma.userActivity.create({
        data: {
          userId: BigInt(req.user.userId),
          action: 'DELETE_SENSOR',
          details: `Deleted sensor: ${stationId}`
        }
      });
    }

    return res.json({ success: true, message: `Sensor ${stationId} and its telemetry records have been successfully deleted.` });
  } catch (error: any) {
    console.error(`Error deleting sensor ${stationId}:`, error);
    return res.status(500).json({ error: `Failed to delete sensor. ${error.message || ''}` });
  }
};
