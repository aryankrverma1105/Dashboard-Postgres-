import { Router } from 'express';
import { getDashboardStats, getLiveSensors, getSensorHistory, getSensorMasters } from '../controllers/sensor.controller';
import { authenticateJWT, requirePermission } from '../middleware/auth.middleware';

const router = Router();

// Protect all sensor routes for authenticated users
router.use(authenticateJWT);

router.get('/stats', requirePermission('Dashboard'), getDashboardStats);
router.get('/live', requirePermission('Live Monitoring'), getLiveSensors);
router.get('/history/:stationId', requirePermission('Analytics'), getSensorHistory);
router.get('/master', requirePermission('Sensor Master'), getSensorMasters);

export default router;
