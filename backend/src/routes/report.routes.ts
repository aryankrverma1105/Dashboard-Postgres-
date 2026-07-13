import { Router } from 'express';
import { getExportReportData } from '../controllers/report.controller';
import { authenticateJWT, requirePermission } from '../middleware/auth.middleware';

const router = Router();

// Protect all report routes
router.use(authenticateJWT);

router.get('/export', requirePermission('Reports'), getExportReportData);

export default router;
