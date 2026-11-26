import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

export * from "./generated/prisma/client";

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Brak zmiennej środowiskowej DATABASE_URL");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// Singleton: hot reload w `next dev` nie może tworzyć nowej puli połączeń przy każdej zmianie.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  globalForPrisma.prisma ??= createPrismaClient();
  return globalForPrisma.prisma;
}
