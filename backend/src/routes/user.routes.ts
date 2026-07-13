import { Router } from 'express';
import { getAllUsers, createUser, updateUser, deleteUser, getUserAuditLogs } from '../controllers/user.controller';
import { authenticateJWT, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Protect all user routes for ADMIN role only
router.use(authenticateJWT);
router.use(requireRole(['ADMIN']));

router.get('/', getAllUsers);
router.post('/', createUser);
router.put('/:id', updateUser);
router.delete('/:id', deleteUser);
router.get('/audit-logs', getUserAuditLogs);

export default router;
