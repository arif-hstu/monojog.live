import pkg from "@prisma/client";
import type { PrismaClient as PrismaClientT } from "@prisma/client";

const { PrismaClient } = pkg;

// One client per process, shared by the custom server (server.ts) and Next.js route handlers.
const g = globalThis as unknown as { __monojogPrisma?: PrismaClientT };
export const prisma: PrismaClientT = g.__monojogPrisma ?? (g.__monojogPrisma = new PrismaClient());
