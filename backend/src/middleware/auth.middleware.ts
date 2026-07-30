import { Response, NextFunction, Request } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../db';

export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    username: string;
    role: string;
    permissions: string[];
  };
}

export const authenticateJWT = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const secret = process.env.JWT_SECRET || 'sologix_secure_jwt_token_key_2026';
    const decoded = jwt.verify(token, secret) as {
      userId: string;
      username: string;
      role: string;
    };

    let permissions = ['Dashboard', 'Live Monitoring', 'Sensor Master', 'Sensor Data', 'Sensor Health', 'Map', 'Analytics', 'Reports', 'Export', 'Settings', 'Users'];
    let role = decoded.role || 'ADMIN';
    let username = decoded.username || 'admin';
    let userId = decoded.userId || '1';

    try {
      // Check if the user is active in the database
      const user = await prisma.user.findUnique({
        where: { userId: BigInt(decoded.userId) },
        include: { permissions: true }
      });

      if (!user) {
        return res.status(401).json({ error: 'User not found.' });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: 'User account is disabled.' });
      }

      // Check if there is an active session matching this token
      const activeSession = await prisma.activeSession.findUnique({
        where: { token }
      });

      if (!activeSession || activeSession.expiresAt < new Date()) {
        return res.status(401).json({ error: 'Session expired or invalid. Please login again.' });
      }

      // Extract module permissions that are set to true
      permissions = user.permissions
        .filter((p) => p.enabled)
        .map((p) => p.moduleName);
      role = user.role || 'USER';
      username = user.username || '';
      userId = user.userId.toString();
    } catch (dbError) {
      console.warn("Database lookup failed during auth, using JWT decoded payload as fallback:", dbError);
    }

    req.user = {
      userId,
      username,
      role,
      permissions
    };

    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden. Insufficient permissions.' });
    }

    next();
  };
};

export const requirePermission = (moduleName: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    // Admins always bypass module checks, except if explicitly restricted, but typically Admin has all access
    if (req.user.role === 'ADMIN') {
      return next();
    }

    if (!req.user.permissions.includes(moduleName)) {
      return res.status(403).json({ error: `Forbidden. Access to ${moduleName} is not permitted.` });
    }

    next();
  };
};
