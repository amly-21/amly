import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export function createPrisma() {
  return new PrismaClient({
    transactionOptions: { maxWait: 12000 },
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 12000,
    }),
  });
}
