import { Router } from 'express';
import { getDashboardStats, getLiveSensors, getSensorHistory, getSensorMasters, deleteSensor } from '../controllers/sensor.controller';
import { authenticateJWT, requirePermission } from '../middleware/auth.middleware';

const router = Router();

// Protect all sensor routes for authenticated users
router.use(authenticateJWT);

router.get('/stats', requirePermission('Dashboard'), getDashboardStats);
router.get('/live', requirePermission('Live Monitoring'), getLiveSensors);
router.get('/history/:stationId', requirePermission('Analytics'), getSensorHistory);
router.get('/master', requirePermission('Sensor Master'), getSensorMasters);
router.delete('/:stationId', requirePermission('Sensor Master'), deleteSensor);

export default router;
