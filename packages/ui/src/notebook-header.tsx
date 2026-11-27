import type { ReactNode } from "react";

/** Szerokość treści: `narrow` dla telefonu (web), `wide` dla panelu (admin). */
export type PageWidth = "narrow" | "wide";

export const pageWidthClass: Record<PageWidth, string> = {
  narrow: "max-w-md",
  wide: "max-w-5xl",
};

export interface NotebookHeaderProps {
  title: ReactNode;
  /** Krótka informacja pod tytułem, np. grupa przepisu lub liczba pozycji. */
  description?: ReactNode;
  /** Element nad tytułem, np. link powrotu. */
  before?: ReactNode;
  /** Element obok tytułu, np. przycisk akcji. */
  actions?: ReactNode;
  width?: PageWidth;
}

/** Nagłówek strony na tle w kratkę. Jedyne miejsce, w którym kratka jest widoczna. */
export function NotebookHeader({
  title,
  description,
  before,
  actions,
  width = "narrow",
}: NotebookHeaderProps) {
  return (
    <header className="notebook-grid border-line border-b">
      <div className={`mx-auto flex w-full flex-col gap-2 px-4 pt-6 pb-5 ${pageWidthClass[width]}`}>
        {before}
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-graphite text-3xl leading-tight font-bold wrap-break-word">
              {title}
            </h1>
            {/* Grafit, nie muted: linie kratki przechodzą przez tekst, cieńszy kolor się w nich gubi. */}
            {description ? <p className="text-graphite mt-1">{description}</p> : null}
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </div>
    </header>
  );
}
