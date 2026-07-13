import { PrismaClient } from '@prisma/client';

// Global serialization helper for BigInt
(BigInt.prototype as any).toJSON = function () {
  return this.toString();
};

const prisma = new PrismaClient();

export default prisma;
