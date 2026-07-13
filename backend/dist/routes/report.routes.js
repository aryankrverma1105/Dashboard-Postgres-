"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const report_controller_1 = require("../controllers/report.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const router = (0, express_1.Router)();
// Protect all report routes
router.use(auth_middleware_1.authenticateJWT);
router.get('/export', (0, auth_middleware_1.requirePermission)('Reports'), report_controller_1.getExportReportData);
exports.default = router;
