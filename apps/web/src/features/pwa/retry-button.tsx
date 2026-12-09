"use client";

import { Button } from "@sano/ui";

/**
 * Ponowne wczytanie bieżącego adresu. Strona offline jest podawana pod adresem, który nie
 * wczytał się bez sieci (np. `/przepisy/…`), więc przeładowanie próbuje otworzyć właśnie go.
 */
export function RetryButton() {
  return (
    <Button type="button" onClick={() => window.location.reload()}>
      Spróbuj ponownie
    </Button>
  );
}
