import type { ProfileDto } from "@sano/core";
import { connection } from "next/server";
import { loadCurrentProfile } from "@/features/profile/current-profile";
import { TabBar } from "./tab-bar";

/**
 * Dolne menu tylko przy wybranym profilu. Bez profilu ekran to wybór domownika (albo tworzenie
 * nowego), a zakładki Dzień, Zakupy i Profil i tak prowadziłyby z powrotem do wyboru.
 * Czyta ciasteczko, więc w layoucie musi być w `<Suspense>`.
 *
 * Layout nie renderuje się ponownie przy zwykłej nawigacji klienckiej: menu zmienia się tylko
 * wtedy, gdy akcja zmieniająca ciasteczko profilu kończy się `redirect()` albo `refresh()`
 * (jak `selectProfileAction`, `createProfileAction` i `forgetProfileAction`).
 */
export async function MainNavigation() {
  // Poza `try`: przy prerenderze `connection()` przerywa render (tak Next oznacza część
  // dynamiczną) i nie może trafić do `catch`, bo build logowałby to jako błąd odczytu profilu.
  await connection();
  let profile: ProfileDto | null;
  try {
    profile = await loadCurrentProfile();
  } catch (error) {
    // Menu to dodatek: chwilowy błąd bazy nie może wywrócić strony, która profilu nie potrzebuje
    // (np. przepis). Strona, która profilu potrzebuje, i tak zgłosi błąd sama.
    console.error("Nie udało się odczytać profilu dla menu", error);
    return null;
  }
  if (!profile) return null;
  return <TabBar />;
}
