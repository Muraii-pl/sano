import type { SVGProps } from "react";

/**
 * Ikony liniowe w kolorze tekstu (`currentColor`), 1em, ozdobne (`aria-hidden`):
 * nazwę akcji daje `aria-label` przycisku, a `title` podpowiedź dla myszy.
 */
function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    />
  );
}

/** Kosz: usunięcie. */
export function TrashIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M6 6l1 14h10l1-14" />
      <path d="M10 11v6M14 11v6" />
    </Icon>
  );
}

/** Trójkąt z wykrzyknikiem: ostrzeżenie (zawsze z tekstem obok, sama ikona nic nie mówi). */
export function WarningIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M12 3 2 21h20L12 3z" />
      <path d="M12 10v5M12 18h.01" />
    </Icon>
  );
}

/** Kalendarz z zaznaczonym dniem: plan dnia. */
export function CalendarIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
      <path d="M8 14h3v3H8z" />
    </Icon>
  );
}

/** Sylwetka: profil. */
export function UserIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </Icon>
  );
}

/** Dwie strzałki w przeciwnych kierunkach: zamiana (np. zmiana przepisu posiłku). */
export function SwapIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4 8h14l-3-3" />
      <path d="M20 16H6l3 3" />
    </Icon>
  );
}

/** Trójkąt „dalej” z kreską: pominięcie. */
export function SkipIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M6 5l10 7-10 7V5z" />
      <path d="M19 5v14" />
    </Icon>
  );
}

/** Ptaszek: zrobione (np. posiłek zjedzony). */
export function CheckIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M4 12.5l5 5L20 6.5" />
    </Icon>
  );
}

/** Szewron w dół: pole, które rozwija listę (np. `Select`). */
export function ChevronDownIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M6 9l6 6 6-6" />
    </Icon>
  );
}

/** Strzałka w lewo: wstecz (np. poprzedni tydzień). SVG zamiast znaku „←”, który fonty rysują różnie. */
export function ArrowLeftIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </Icon>
  );
}

/** Strzałka w prawo: dalej (np. następny tydzień), lustrzane odbicie `ArrowLeftIcon`. */
export function ArrowRightIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </Icon>
  );
}

/** Koszyk: lista zakupów. */
export function CartIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Icon {...props}>
      <path d="M3 4h2l2.4 11h10.2L20 8H6.2" />
      <circle cx="9" cy="19.5" r="1.5" />
      <circle cx="17" cy="19.5" r="1.5" />
    </Icon>
  );
}
