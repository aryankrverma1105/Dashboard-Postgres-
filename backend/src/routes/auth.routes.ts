import { Router } from 'express';
import { login, logout, checkSession, forgotPassword } from '../controllers/auth.controller';
import { authenticateJWT } from '../middleware/auth.middleware';

const router = Router();

router.post('/login', login);
router.post('/logout', authenticateJWT, logout);
router.get('/session', authenticateJWT, checkSession);
router.post('/forgot-password', forgotPassword);

export default router;
