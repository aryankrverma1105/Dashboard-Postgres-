import { Request, Response } from 'express';
import prisma from '../db';

const adjustPrismaDateToUTC = (dateVal: Date | string | null): Date | null => {
  if (!dateVal) return null;
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getTime() - (5 * 60 + 30) * 60 * 1000);
};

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

export const getExportReportData = async (req: Request, res: Response) => {
  const { stationId, wardNo, startDate, endDate, health } = req.query;

  try {
    const whereClause: any = {};

    if (stationId) {
      whereClause.stationId = stationId as string;
    }

    if (wardNo) {
      whereClause.sensorMaster = {
        wardNo: wardNo as string
      };
    }

    if (startDate || endDate) {
      whereClause.timestamp = {};
      if (startDate) {
        whereClause.timestamp.gte = new Date(startDate as string);
      }
      if (endDate) {
        whereClause.timestamp.lte = new Date(endDate as string);
      }
    }

    // Fetch data
    const records = await prisma.sensorData.findMany({
      where: whereClause,
      include: {
        sensorMaster: {
          select: {
            wardNo: true,
            location: true
          }
        }
      },
      orderBy: { timestamp: 'desc' },
      take: 1000
    });

    // Fetch health data
    const healthWhereClause: any = {};
    if (stationId) {
      healthWhereClause.stationId = stationId as string;
    }
    if (startDate || endDate) {
      healthWhereClause.timestamp = {};
      if (startDate) {
        healthWhereClause.timestamp.gte = new Date(startDate as string);
      }
      if (endDate) {
        healthWhereClause.timestamp.lte = new Date(endDate as string);
      }
    }

    const healthRecords = await prisma.sensorHealth.findMany({
      where: healthWhereClause,
      orderBy: { timestamp: 'desc' },
      take: 2000
    });

    // Adjust timestamps to UTC
    const adjustedRecords = records.map(d => ({
      ...d,
      timestamp: adjustPrismaDateToUTC(d.timestamp) as Date
    }));

    const adjustedHealth = healthRecords.map(h => ({
      ...h,
      timestamp: adjustPrismaDateToUTC(h.timestamp) as Date
    }));

    let merged = adjustedRecords.map((d) => {
      const dTime = d.timestamp.getTime();
      
      // Find the closest health record in time for this station
      let match: any = null;
      let minDiff = Infinity;
      for (const h of adjustedHealth) {
        if (h.stationId !== d.stationId) continue;
        const diff = Math.abs(h.timestamp.getTime() - dTime);
        if (diff < minDiff) {
          minDiff = diff;
          match = h;
        }
      }
      
      // Only link if the closest health record is within 30 days (2,592,000,000 ms)
      if (minDiff > 30 * 24 * 60 * 60 * 1000) {
        match = null;
      }

      const parsedDist = parseDistanceString(d.distance);

      return {
        stationId: d.stationId,
        wardNo: d.sensorMaster?.wardNo || 'N/A',
        location: d.sensorMaster?.location || 'N/A',
        timestamp: d.timestamp,
        
        // Parsed Distance Metrics
        averageDistance: parsedDist.avg,
        latestDistance: parsedDist.latest,
        minDistance: parsedDist.min,
        maxDistance: parsedDist.max,

        // Health & Power
        sensorHealth: match ? match.sensorHealth : 'UNKNOWN',
        battery: match ? Number(match.battery) : null,
        csq: match ? match.signalStrength : null,
        rssi: match ? match.rssi : null,
        solarVoltage: match ? Number(match.solarVoltage) : null,
        solarCurrent: match ? Number(match.solarCurrent) : null,
        solarPower: match ? Number(match.solarPower) : null
      };
    });

    if (health) {
      merged = merged.filter((item) => item.sensorHealth === health);
    }

    return res.json(merged);
  } catch (error) {
    console.error('Error generating report data:', error);
    return res.status(500).json({ error: 'Failed to generate report logs.' });
  }
};
