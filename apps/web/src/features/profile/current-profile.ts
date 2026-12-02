import "server-only";
import { NotFoundError, ZodError, type ProfileDto } from "@sano/core";
import { getWebCore } from "@sano/core/web";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";

/** Ciasteczko z id wybranego profilu (ADR 005). Odczyt w Server Components, zapis w akcjach. */
export const PROFILE_COOKIE = "sano-profile";

/** Rok: profil to wybór urządzenia, nie sesji. */
export const PROFILE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * Wybrany profil albo `null` (brak ciasteczka, profil usunięty, inna baza). Brak profilu to nie
 * błąd: strona pokazuje wtedy wybór profilu. Jeden odczyt na żądanie (React `cache`).
 */
export const loadCurrentProfile = cache(async (): Promise<ProfileDto | null> => {
  await connection();
  const profileId = (await cookies()).get(PROFILE_COOKIE)?.value;
  if (!profileId) return null;
  try {
    return await getWebCore().profiles.get.execute({ profileId });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ZodError) return null;
    throw error;
  }
});
