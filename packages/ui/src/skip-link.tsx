/** Id głównej treści strony: cel linku „Przejdź do treści”. Ustaw na `<main id={MAIN_CONTENT_ID}>`. */
export const MAIN_CONTENT_ID = "tresc";

/** Link widoczny dopiero po focusie z klawiatury: pozwala ominąć nagłówek. Pierwszy element `<body>`. */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="bg-ink text-paper rounded-control sr-only z-50 px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      Przejdź do treści
    </a>
  );
}
