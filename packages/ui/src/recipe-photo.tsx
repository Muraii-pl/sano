/**
 * Zdjęcie potrawy i grafika zastępcza, gdy przepis go nie ma (ADR 008).
 *
 * Zwykły `<img>` z `srcSet`, nie `next/image`: wersje zdjęcia (miniatura, 480/960/1600 px) powstają
 * przy uploadzie, więc optymalizator Next nie ma czego robić, a własny `loader` wymagałby komponentu
 * klienckiego. Źródła liczy `recipeImageSources` z `@sano/core/format`; ten pakiet nie zna core.
 */

/** `src` i opcjonalny `srcSet` (zgodne z `RecipeImageSources` z `@sano/core/format`). */
export interface RecipePhotoSource {
  readonly src: string;
  readonly srcSet?: string;
}

export interface RecipePhotoProps {
  /** Brak = grafika zastępcza. */
  readonly source?: RecipePhotoSource;
  /**
   * `full`: pełna szerokość, proporcje 4:3, bez zdjęcia z napisem „Brak zdjęcia”.
   * `thumb`: kwadrat 64 px obok nazwy przepisu; ozdobny (nazwę czyta się z tekstu obok).
   */
  readonly size: "full" | "thumb";
  /** Tekst alternatywny dla `full` (np. „Zdjęcie: Owsianka z jabłkiem”). Miniatura ma pusty. */
  readonly alt?: string;
  /** Atrybut `sizes` dla `full`: szerokość zdjęcia na ekranie (np. `(min-width: 40rem) 40rem, 100vw`). */
  readonly sizes?: string;
  /** Zdjęcie widoczne od razu po wejściu (ekran przepisu): bez leniwego ładowania. */
  readonly priority?: boolean;
  readonly className?: string;
}

const frame = {
  full: "aspect-[4/3] w-full rounded-sheet",
  thumb: "size-16 shrink-0 rounded-control",
} as const;

export function RecipePhoto({
  source,
  size,
  alt = "",
  sizes,
  priority = false,
  className = "",
}: RecipePhotoProps) {
  const base = `${frame[size]} overflow-hidden border border-line bg-ink-soft ${className}`;
  if (!source) {
    return size === "full" ? (
      <div className={`${base} text-muted flex flex-col items-center justify-center gap-2`}>
        <PlateIllustration className="size-20" />
        <p className="text-sm">Brak zdjęcia</p>
      </div>
    ) : (
      <div className={`${base} text-muted flex items-center justify-center`} aria-hidden="true">
        <PlateIllustration className="size-10" />
      </div>
    );
  }
  return (
    <div className={base}>
      {/* eslint-disable-next-line @next/next/no-img-element -- wersje są gotowe w magazynie (ADR 008), optymalizator Next niepotrzebny */}
      <img
        src={source.src}
        srcSet={source.srcSet}
        sizes={size === "full" ? sizes : undefined}
        alt={size === "full" ? alt : ""}
        // Proporcje dla przeglądarki przed CSS (ramka i tak ma stały kształt, `object-cover` przycina).
        width={size === "full" ? 1600 : 64}
        height={size === "full" ? 1200 : 64}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className="h-full w-full object-cover"
      />
    </div>
  );
}

/**
 * Talerz ze sztućcami rysowany „długopisem” (linie w `currentColor`) z listkiem w kolorze
 * marginesu. Ozdobna: znaczenie niesie napis obok albo nazwa przepisu.
 */
export function PlateIllustration({ className = "" }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {/* Talerz: rant i dno */}
      <circle cx="32" cy="34" r="19" />
      <circle cx="32" cy="34" r="12" strokeDasharray="3 3" strokeWidth={1.5} />
      {/* Widelec */}
      <path d="M6 13v9a3 3 0 0 0 6 0v-9M9 13v9M9 25v27" />
      {/* Nóż */}
      <path d="M56 52V13c3 2 4.5 8 4.5 13 0 4-2 6-4.5 6" />
      {/* Listek na talerzu */}
      <path
        className="text-margin"
        stroke="currentColor"
        d="M26 38c2-7 8-10 13-9-1 6-6 10-13 9zM26 38l7-5"
      />
    </svg>
  );
}
