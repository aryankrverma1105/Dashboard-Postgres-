"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const sensor_controller_1 = require("../controllers/sensor.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// Protect all sensor routes for authenticated users
router.use(auth_middleware_1.authenticateJWT);
router.get('/stats', (0, auth_middleware_1.requirePermission)('Dashboard'), sensor_controller_1.getDashboardStats);
router.get('/live', (0, auth_middleware_1.requirePermission)('Live Monitoring'), sensor_controller_1.getLiveSensors);
router.get('/history/:stationId', (0, auth_middleware_1.requirePermission)('Analytics'), sensor_controller_1.getSensorHistory);
router.get('/master', (0, auth_middleware_1.requirePermission)('Sensor Master'), sensor_controller_1.getSensorMasters);
router.delete('/:stationId', (0, auth_middleware_1.requirePermission)('Sensor Master'), sensor_controller_1.deleteSensor);
exports.default = router;
