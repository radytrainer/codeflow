import { PrismaClient } from "@prisma/client";
const store = globalThis as unknown as { __cfPrisma?: PrismaClient };
export const db = (store.__cfPrisma ??= new PrismaClient());
