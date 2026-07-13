"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
// Global serialization helper for BigInt
BigInt.prototype.toJSON = function () {
    return this.toString();
};
const prisma = new client_1.PrismaClient();
exports.default = prisma;
