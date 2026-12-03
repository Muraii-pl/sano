import type { KcalCheckDto } from "@sano/core";
import { formatKcal, formatPercent } from "@sano/core/format";
import Link from "next/link";

const TITLE = "Sprawdź kalorie: nie zgadzają się z makroskładnikami.";

interface KcalWarningProps {
  /** Wynik domeny; `null` (niepełne pola w formularzu) albo zgodne kcal: nic nie pokazujemy. */
  check: KcalCheckDto | null;
  /**
   * `live`: w formularzu, liczone z pól na bieżąco. Czytnik ekranu dostaje ogłoszenie, a próg jest
   * bez linku, bo przejście do ustawień gubi niezapisane pola.
   * `saved`: z zapisanych wartości (produkt tylko do odczytu), z linkiem do ustawień.
   */
  variant: "live" | "saved";
}

/**
 * Ostrzeżenie, nie blokada: błonnik czy alkohol dają uczciwe różnice. Liczy domena (na serwerze
 * z zapisanych wartości, w formularzu przez `@sano/core/preview`). Bez hooków, więc działa
 * w komponentach serwerowych i klienckich.
 */
export function KcalWarning({ check, variant }: KcalWarningProps) {
  const show = check !== null && !check.consistent;
  const live = variant === "live";
  return (
    <>
      {/*
        Region ogłaszany jest w DOM zawsze (czytniki pomijają region, który pojawia się od razu
        z treścią) i ma tylko tytuł: liczby zmieniają się z każdym klawiszem i zasypałyby ogłoszeniami.
        `sr-only` jest pozycjonowany absolutnie, więc nie dokłada odstępu w układzie.
      */}
      {live ? (
        <p role="status" className="sr-only">
          {show ? TITLE : ""}
        </p>
      ) : null}
      {show ? (
        <div className="border-margin max-w-3xl border-l-4 py-1 pl-3">
          {/* W wariancie `live` tytuł czyta region wyżej, tu byłby drugi raz. */}
          <p className="font-bold" aria-hidden={live || undefined}>
            {TITLE}
          </p>
          <p className="text-sm">
            Wpisano {formatKcal(check.enteredKcal)}, a z makro (4 kcal/g białka i węglowodanów, 9
            kcal/g tłuszczu) wychodzi {formatKcal(check.expectedKcal)}
            {check.deviation === null ? "" : ` (różnica ${formatPercent(check.deviation)})`}. Próg
            ostrzeżenia: {formatPercent(check.tolerancePercent / 100)}
            {live ? (
              " (z ustawień)"
            ) : (
              <>
                , zmienisz go w{" "}
                <Link
                  href="/ustawienia"
                  className="text-ink font-bold underline underline-offset-4"
                >
                  ustawieniach
                </Link>
              </>
            )}
            .
          </p>
        </div>
      ) : null}
    </>
  );
}
