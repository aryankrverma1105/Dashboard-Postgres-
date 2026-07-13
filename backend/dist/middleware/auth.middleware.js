"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requirePermission = exports.requireRole = exports.authenticateJWT = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = __importDefault(require("../db"));
const authenticateJWT = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const secret = process.env.JWT_SECRET || 'sologix_secure_jwt_token_key_2026';
        const decoded = jsonwebtoken_1.default.verify(token, secret);
        // Check if the user is active in the database
        const user = await db_1.default.user.findUnique({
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
        const activeSession = await db_1.default.activeSession.findUnique({
            where: { token }
        });
        if (!activeSession || activeSession.expiresAt < new Date()) {
            return res.status(401).json({ error: 'Session expired or invalid. Please login again.' });
        }
        // Extract module permissions that are set to true
        const permissions = user.permissions
            .filter((p) => p.enabled)
            .map((p) => p.moduleName);
        req.user = {
            userId: user.userId.toString(),
            username: user.username || '',
            role: user.role || 'USER',
            permissions
        };
        next();
    }
    catch (error) {
        return res.status(401).json({ error: 'Invalid or expired token.' });
    }
};
exports.authenticateJWT = authenticateJWT;
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Unauthorized.' });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Forbidden. Insufficient permissions.' });
        }
        next();
    };
};
exports.requireRole = requireRole;
const requirePermission = (moduleName) => {
    return (req, res, next) => {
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
exports.requirePermission = requirePermission;
