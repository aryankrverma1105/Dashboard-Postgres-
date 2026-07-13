"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.forgotPassword = exports.checkSession = exports.logout = exports.login = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const db_1 = __importDefault(require("../db"));
const login = async (req, res) => {
    const { username, password, rememberMe } = req.body;
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required.' });
    }
    try {
        // Find user
        const user = await db_1.default.user.findUnique({
            where: { username },
            include: { permissions: true }
        });
        if (!user) {
            return res.status(401).json({ error: 'Invalid username or password.' });
        }
        if (!user.isActive) {
            return res.status(403).json({ error: 'User account is disabled. Contact administrator.' });
        }
        // Verify password (plain text legacy match OR bcrypt hash match)
        let isPasswordValid = false;
        let needsRehash = false;
        if (user.passwordHash) {
            if (user.passwordHash.startsWith('$2b$') || user.passwordHash.startsWith('$2a$')) {
                isPasswordValid = await bcrypt_1.default.compare(password, user.passwordHash);
            }
            else {
                // Plain text fallback (for legacy admin account)
                isPasswordValid = password === user.passwordHash;
                if (isPasswordValid) {
                    needsRehash = true;
                }
            }
        }
        if (!isPasswordValid) {
            // Log failed attempt as user activity if user exists
            await db_1.default.userActivity.create({
                data: {
                    userId: user.userId,
                    action: 'LOGIN_FAILURE',
                    details: `Failed login attempt from IP ${req.ip}`
                }
            });
            return res.status(401).json({ error: 'Invalid username or password.' });
        }
        // If password was legacy plain text, re-hash it to bcrypt now!
        if (needsRehash) {
            const hashed = await bcrypt_1.default.hash(password, 10);
            await db_1.default.user.update({
                where: { userId: user.userId },
                data: { passwordHash: hashed }
            });
        }
        // Generate JWT Token
        const jwtSecret = process.env.JWT_SECRET || 'sologix_secure_jwt_token_key_2026';
        const expiresIn = rememberMe ? '7d' : '2h';
        const token = jsonwebtoken_1.default.sign({ userId: user.userId.toString(), username: user.username, role: user.role }, jwtSecret, { expiresIn });
        // Set expiry date for DB session tracking
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + (rememberMe ? 168 : 2));
        // Store active session in DB
        await db_1.default.activeSession.create({
            data: {
                userId: user.userId,
                token,
                expiresAt
            }
        });
        // Create login history record
        await db_1.default.loginHistory.create({
            data: {
                userId: user.userId,
                ipAddress: req.ip || '127.0.0.1',
                userAgent: req.headers['user-agent'] || 'Unknown'
            }
        });
        // Log user activity
        await db_1.default.userActivity.create({
            data: {
                userId: user.userId,
                action: 'LOGIN_SUCCESS',
                details: `Successful login. Remember me: ${!!rememberMe}`
            }
        });
        // Send response
        const activePermissions = user.permissions
            .filter((p) => p.enabled)
            .map((p) => p.moduleName);
        return res.json({
            token,
            user: {
                userId: user.userId.toString(),
                username: user.username,
                role: user.role,
                permissions: activePermissions
            }
        });
    }
    catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ error: 'An error occurred during login.' });
    }
};
exports.login = login;
const logout = async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(400).json({ error: 'No authorization header.' });
    }
    const token = authHeader.split(' ')[1];
    try {
        if (req.user) {
            const uId = BigInt(req.user.userId);
            // Remove active session
            await db_1.default.activeSession.deleteMany({
                where: { token }
            });
            // Log activity
            await db_1.default.userActivity.create({
                data: {
                    userId: uId,
                    action: 'LOGOUT',
                    details: 'User logged out successfully'
                }
            });
        }
        return res.json({ message: 'Logged out successfully.' });
    }
    catch (error) {
        console.error('Logout error:', error);
        return res.status(500).json({ error: 'An error occurred during logout.' });
    }
};
exports.logout = logout;
const checkSession = async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized.' });
    }
    return res.json({ user: req.user });
};
exports.checkSession = checkSession;
const forgotPassword = async (req, res) => {
    const { username } = req.body;
    if (!username) {
        return res.status(400).json({ error: 'Username is required.' });
    }
    try {
        const user = await db_1.default.user.findUnique({
            where: { username }
        });
        if (!user) {
            return res.status(404).json({ error: 'Username not found.' });
        }
        // Log request
        await db_1.default.userActivity.create({
            data: {
                userId: user.userId,
                action: 'PASSWORD_RESET_REQUEST',
                details: 'User requested password reset. Admin action required.'
            }
        });
        return res.json({
            message: 'Password reset request submitted. Please contact your system Administrator to reset your password.'
        });
    }
    catch (error) {
        console.error('Forgot password error:', error);
        return res.status(500).json({ error: 'An error occurred.' });
    }
};
exports.forgotPassword = forgotPassword;
