"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const user_controller_1 = require("../controllers/user.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// Protect all user routes for ADMIN role only
router.use(auth_middleware_1.authenticateJWT);
router.use((0, auth_middleware_1.requireRole)(['ADMIN']));
router.get('/', user_controller_1.getAllUsers);
router.post('/', user_controller_1.createUser);
router.put('/:id', user_controller_1.updateUser);
router.delete('/:id', user_controller_1.deleteUser);
router.get('/audit-logs', user_controller_1.getUserAuditLogs);
exports.default = router;
