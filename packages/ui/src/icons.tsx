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
