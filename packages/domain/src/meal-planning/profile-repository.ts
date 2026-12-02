import type { ProfileId } from "../shared/ids";
import type { Profile } from "./profile";

/** Port: profile. Implementacja w `packages/core` (infrastruktura). */
export interface ProfileRepository {
  /** Po nazwie (po polsku). */
  findAll(): Promise<Profile[]>;
  findById(id: ProfileId): Promise<Profile | null>;
  /** Czy nazwa jest zajęta (bez rozróżniania wielkości liter), z pominięciem `exceptId`. */
  isNameTaken(name: string, exceptId?: ProfileId): Promise<boolean>;
  /**
   * Zapis profilu z szablonem (posiłki zastępowane w całości). Bez `expectedVersion`: nowy profil.
   * Z nim: tylko jeśli w bazie nadal jest ta wersja (inaczej konflikt).
   */
  save(profile: Profile, expectedVersion?: string): Promise<void>;
}
