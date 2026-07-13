"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUserAuditLogs = exports.deleteUser = exports.updateUser = exports.createUser = exports.getAllUsers = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const db_1 = __importDefault(require("../db"));
const MODULES_LIST = [
    'Dashboard',
    'Live Monitoring',
    'Sensor Master',
    'Sensor Data',
    'Sensor Health',
    'Map',
    'Analytics',
    'Reports',
    'Export',
    'Settings',
    'Users'
];
const getAllUsers = async (req, res) => {
    try {
        const users = await db_1.default.user.findMany({
            select: {
                userId: true,
                username: true,
                role: true,
                createdAt: true,
                isActive: true,
                permissions: {
                    select: {
                        moduleName: true,
                        enabled: true
                    }
                }
            },
            orderBy: { userId: 'asc' }
        });
        // Formatting bigint for response
        const formatted = users.map((u) => ({
            ...u,
            userId: u.userId.toString()
        }));
        return res.json(formatted);
    }
    catch (error) {
        console.error('Error fetching users:', error);
        return res.status(500).json({ error: 'Failed to fetch users.' });
    }
};
exports.getAllUsers = getAllUsers;
const createUser = async (req, res) => {
    const { username, password, role, permissions } = req.body;
    if (!username || !password || !role) {
        return res.status(400).json({ error: 'Username, password and role are required.' });
    }
    try {
        const existing = await db_1.default.user.findUnique({
            where: { username }
        });
        if (existing) {
            return res.status(400).json({ error: 'Username already exists.' });
        }
        const passwordHash = await bcrypt_1.default.hash(password, 10);
        const newUser = await db_1.default.user.create({
            data: {
                username,
                passwordHash,
                role: role.toUpperCase(),
                isActive: true
            }
        });
        // Create permissions
        const permissionsToCreate = MODULES_LIST.map((mod) => ({
            userId: newUser.userId,
            moduleName: mod,
            enabled: Array.isArray(permissions) ? permissions.includes(mod) : false
        }));
        await db_1.default.userPermission.createMany({
            data: permissionsToCreate
        });
        // Log admin activity
        if (req.user) {
            await db_1.default.userActivity.create({
                data: {
                    userId: BigInt(req.user.userId),
                    action: 'CREATE_USER',
                    details: `Created user: ${username} with role: ${role}`
                }
            });
        }
        return res.status(201).json({
            message: 'User created successfully.',
            userId: newUser.userId.toString()
        });
    }
    catch (error) {
        console.error('Error creating user:', error);
        return res.status(500).json({ error: 'Failed to create user.' });
    }
};
exports.createUser = createUser;
const updateUser = async (req, res) => {
    const { id } = req.params;
    const { isActive, permissions, password, role } = req.body;
    try {
        const targetUserId = BigInt(id);
        const userToUpdate = await db_1.default.user.findUnique({
            where: { userId: targetUserId }
        });
        if (!userToUpdate) {
            return res.status(404).json({ error: 'User not found.' });
        }
        // Prevent disabling/editing the primary admin or self if it affects authorization
        if (userToUpdate.username === 'admin' && isActive === false) {
            return res.status(400).json({ error: 'The primary Admin account cannot be disabled.' });
        }
        const dataToUpdate = {};
        if (isActive !== undefined)
            dataToUpdate.isActive = isActive;
        if (role !== undefined)
            dataToUpdate.role = role.toUpperCase();
        if (password) {
            dataToUpdate.passwordHash = await bcrypt_1.default.hash(password, 10);
        }
        await db_1.default.$transaction(async (tx) => {
            // Update basic fields
            await tx.user.update({
                where: { userId: targetUserId },
                data: dataToUpdate
            });
            // Update permissions if provided
            if (Array.isArray(permissions)) {
                for (const mod of MODULES_LIST) {
                    await tx.userPermission.upsert({
                        where: {
                            userId_moduleName: {
                                userId: targetUserId,
                                moduleName: mod
                            }
                        },
                        update: { enabled: permissions.includes(mod) },
                        create: {
                            userId: targetUserId,
                            moduleName: mod,
                            enabled: permissions.includes(mod)
                        }
                    });
                }
            }
        });
        // Log admin activity
        if (req.user) {
            await db_1.default.userActivity.create({
                data: {
                    userId: BigInt(req.user.userId),
                    action: 'UPDATE_USER',
                    details: `Updated user: ${userToUpdate.username}. Fields changed: ${Object.keys(dataToUpdate).join(', ')}`
                }
            });
        }
        return res.json({ message: 'User updated successfully.' });
    }
    catch (error) {
        console.error('Error updating user:', error);
        return res.status(500).json({ error: 'Failed to update user.' });
    }
};
exports.updateUser = updateUser;
const deleteUser = async (req, res) => {
    const { id } = req.params;
    try {
        const targetUserId = BigInt(id);
        if (req.user && req.user.userId === id) {
            return res.status(400).json({ error: 'You cannot delete your own account.' });
        }
        const userToDelete = await db_1.default.user.findUnique({
            where: { userId: targetUserId }
        });
        if (!userToDelete) {
            return res.status(404).json({ error: 'User not found.' });
        }
        if (userToDelete.username === 'admin') {
            return res.status(400).json({ error: 'The primary Admin account cannot be deleted.' });
        }
        // Cascade delete via database tables or prisma transaction
        await db_1.default.user.delete({
            where: { userId: targetUserId }
        });
        // Log activity
        if (req.user) {
            await db_1.default.userActivity.create({
                data: {
                    userId: BigInt(req.user.userId),
                    action: 'DELETE_USER',
                    details: `Deleted user: ${userToDelete.username}`
                }
            });
        }
        return res.json({ message: 'User deleted successfully.' });
    }
    catch (error) {
        console.error('Error deleting user:', error);
        return res.status(500).json({ error: 'Failed to delete user.' });
    }
};
exports.deleteUser = deleteUser;
const getUserAuditLogs = async (req, res) => {
    try {
        const activeSessions = await db_1.default.activeSession.findMany({
            include: {
                user: {
                    select: { username: true, role: true }
                }
            },
            orderBy: { createdAt: 'desc' }
        });
        const loginHistory = await db_1.default.loginHistory.findMany({
            include: {
                user: {
                    select: { username: true }
                }
            },
            orderBy: { loginTime: 'desc' },
            take: 100
        });
        const activityLog = await db_1.default.userActivity.findMany({
            include: {
                user: {
                    select: { username: true }
                }
            },
            orderBy: { timestamp: 'desc' },
            take: 100
        });
        const formattedSessions = activeSessions.map((s) => ({
            id: s.id,
            userId: s.userId.toString(),
            username: s.user.username,
            role: s.user.role,
            token: s.token.substring(0, 15) + '...',
            createdAt: s.createdAt,
            expiresAt: s.expiresAt
        }));
        const formattedHistory = loginHistory.map((h) => ({
            id: h.id,
            userId: h.userId.toString(),
            username: h.user.username,
            ipAddress: h.ipAddress,
            userAgent: h.userAgent,
            loginTime: h.loginTime
        }));
        const formattedActivity = activityLog.map((a) => ({
            id: a.id,
            userId: a.userId.toString(),
            username: a.user.username,
            action: a.action,
            details: a.details,
            timestamp: a.timestamp
        }));
        return res.json({
            activeSessions: formattedSessions,
            loginHistory: formattedHistory,
            activityLog: formattedActivity
        });
    }
    catch (error) {
        console.error('Error fetching audit logs:', error);
        return res.status(500).json({ error: 'Failed to fetch user audit logs.' });
    }
};
exports.getUserAuditLogs = getUserAuditLogs;
