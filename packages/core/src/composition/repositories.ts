import { getPrisma } from "@sano/db";
import type { Repositories } from "../application/repositories";
import { createPrismaRepositories } from "../infrastructure/prisma/repositories";

let repositories: Repositories | undefined;

/**
 * Wspólne repozytoria obu fasad. Leniwie: połączenie z bazą powstaje dopiero przy pierwszym
 * użyciu, nie podczas `next build` (strony czytające bazę wołają wcześniej `connection()`).
 */
export function sharedRepositories(): Repositories {
  repositories ??= createPrismaRepositories(getPrisma());
  return repositories;
}
