"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteSensor = exports.getSensorMasters = exports.getSensorHistory = exports.getLiveSensors = exports.getDashboardStats = void 0;
const db_1 = __importDefault(require("../db"));
// Helper to adjust Prisma Date (IST interpreted as UTC) to correct UTC timestamp
const adjustPrismaDateToUTC = (dateVal) => {
    if (!dateVal)
        return null;
    const d = new Date(dateVal);
    if (isNaN(d.getTime()))
        return null;
    // Subtract 5 hours 30 minutes to convert the local IST values into true UTC
    return new Date(d.getTime() - (5 * 60 + 30) * 60 * 1000);
};
// Helper to parse comma-separated distance string
const parseDistanceString = (distStr) => {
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
        const dataStations = await db_1.default.$queryRaw `
      SELECT DISTINCT station_id as "stationId" FROM sensor_data WHERE station_id IS NOT NULL;
    `;
        const healthStations = await db_1.default.$queryRaw `
      SELECT DISTINCT station_id as "stationId" FROM sensor_health WHERE station_id IS NOT NULL;
    `;
        const foundStationIds = new Set();
        dataStations.forEach(s => {
            if (s.stationId)
                foundStationIds.add(s.stationId);
        });
        healthStations.forEach(s => {
            if (s.stationId)
                foundStationIds.add(s.stationId);
        });
        if (foundStationIds.size === 0)
            return;
        // 2. Get existing station_ids from sensor_master
        const existingMasters = await db_1.default.sensorMaster.findMany({
            select: { stationId: true }
        });
        const existingIds = new Set(existingMasters.map(m => m.stationId));
        // 3. Find missing stations
        const missingIds = Array.from(foundStationIds).filter(id => !existingIds.has(id));
        if (missingIds.length > 0) {
            console.log(`Auto-discovering and registering new sensors:`, missingIds);
            // Create missing master records
            await db_1.default.sensorMaster.createMany({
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
    }
    catch (error) {
        console.error('Error during auto-discovery of sensors:', error);
    }
};
const getDashboardStats = async (req, res) => {
    try {
        await autoDiscoverStations();
        const totalStations = await db_1.default.sensorMaster.count();
        // Latest telemetry data
        const latestDataRaw = await db_1.default.$queryRaw `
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
        const latestHealthRaw = await db_1.default.$queryRaw `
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
        const onlineStationIds = new Set(latestData
            .filter(d => d.timestamp !== null && d.timestamp >= oneHourAgo)
            .map(d => d.station_id));
        const offlineCount = totalStations - onlineStationIds.size;
        // Healthy counts
        const healthyCount = latestHealth.filter(h => h.sensor_health === 'OK').length;
        // Low battery counts (< 5.0 V)
        const batteryLowCount = latestHealth.filter(h => h.battery !== null && Number(h.battery) < 5.0).length;
        // Latest DB Update
        const lastUpdateRecord = await db_1.default.sensorData.findFirst({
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
    }
    catch (error) {
        console.error('Error fetching dashboard stats:', error);
        return res.status(500).json({ error: 'Failed to fetch dashboard stats.' });
    }
};
exports.getDashboardStats = getDashboardStats;
const getLiveSensors = async (req, res) => {
    try {
        await autoDiscoverStations();
        const masters = await db_1.default.sensorMaster.findMany();
        // Fetch latest data per station
        const latestData = await db_1.default.$queryRaw `
      SELECT DISTINCT ON (station_id)
        station_id as "stationId",
        distance,
        timestamp
      FROM sensor_data
      ORDER BY station_id, timestamp DESC;
    `;
        // Fetch latest health per station
        const latestHealth = await db_1.default.$queryRaw `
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
        const dataMap = new Map();
        latestData.forEach(d => {
            // Adjust raw date to correct UTC time
            d.timestamp = adjustPrismaDateToUTC(d.timestamp);
            dataMap.set(d.stationId, d);
        });
        const healthMap = new Map();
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
    }
    catch (error) {
        console.error('Error fetching live sensor report:', error);
        return res.status(500).json({ error: 'Failed to fetch live sensor data.' });
    }
};
exports.getLiveSensors = getLiveSensors;
const getSensorHistory = async (req, res) => {
    const { stationId } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit) : 50;
    try {
        const historyData = await db_1.default.sensorData.findMany({
            where: { stationId },
            orderBy: { timestamp: 'desc' },
            take: limit
        });
        const historyHealth = await db_1.default.sensorHealth.findMany({
            where: { stationId },
            orderBy: { timestamp: 'desc' },
            take: limit * 3
        });
        // Adjust dates for both sets
        const adjustedData = historyData.map(d => ({
            ...d,
            timestamp: adjustPrismaDateToUTC(d.timestamp)
        }));
        const adjustedHealth = historyHealth.map(h => ({
            ...h,
            timestamp: adjustPrismaDateToUTC(h.timestamp)
        }));
        const formattedData = adjustedData.map((d) => {
            const dTime = d.timestamp.getTime();
            // Find the closest health record in time for this station
            let matchingHealth = null;
            let minDiff = Infinity;
            for (const h of adjustedHealth) {
                if (h.stationId !== d.stationId)
                    continue;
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
    }
    catch (error) {
        console.error('Error fetching sensor history:', error);
        return res.status(500).json({ error: 'Failed to fetch sensor historical trends.' });
    }
};
exports.getSensorHistory = getSensorHistory;
const getSensorMasters = async (req, res) => {
    try {
        await autoDiscoverStations();
        const masters = await db_1.default.sensorMaster.findMany({
            orderBy: { stationId: 'asc' }
        });
        return res.json(masters);
    }
    catch (error) {
        console.error('Error fetching sensor masters:', error);
        return res.status(500).json({ error: 'Failed to fetch sensor master list.' });
    }
};
exports.getSensorMasters = getSensorMasters;
const deleteSensor = async (req, res) => {
    const { stationId } = req.params;
    try {
        // Execute transactional deletion of telemetry logs and master record
        await db_1.default.$transaction([
            db_1.default.sensorData.deleteMany({
                where: { stationId }
            }),
            db_1.default.sensorHealth.deleteMany({
                where: { stationId }
            }),
            db_1.default.sensorMaster.delete({
                where: { stationId }
            })
        ]);
        // Log user activity for auditing
        if (req.user) {
            await db_1.default.userActivity.create({
                data: {
                    userId: BigInt(req.user.userId),
                    action: 'DELETE_SENSOR',
                    details: `Deleted sensor: ${stationId}`
                }
            });
        }
        return res.json({ success: true, message: `Sensor ${stationId} and its telemetry records have been successfully deleted.` });
    }
    catch (error) {
        console.error(`Error deleting sensor ${stationId}:`, error);
        return res.status(500).json({ error: `Failed to delete sensor. ${error.message || ''}` });
    }
};
exports.deleteSensor = deleteSensor;
