"use client";

import { buttonStyles } from "@sano/ui";
import type { ReactNode } from "react";

/**
 * Wspólne elementy zmiany statusu (produkt, przepis). Każda zmiana jest nieodwracalna z panelu,
 * więc idzie przez potwierdzenie w `<details>`.
 */

/** Potwierdzenie bez JS i bez okna dialogowego: przycisk rozwija opis skutków i właściwy przycisk. */
export function Confirm({
  label,
  variant,
  children,
}: {
  label: string;
  variant: "primary" | "secondary" | "quiet";
  children: ReactNode;
}) {
  return (
    <details className="group">
      <summary
        className={buttonStyles({
          variant,
          size: "sm",
          className: "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
        })}
      >
        {label}
      </summary>
      <div className="border-line bg-sheet rounded-control mt-2 flex max-w-md flex-col gap-3 border p-4 text-sm">
        {children}
      </div>
    </details>
  );
}

/** Formularz z jednym przyciskiem i ukrytym `op`. Podczas zapisu wszystkie przyciski są wyłączone. */
export function OpButton({
  op,
  action,
  pending,
  variant = "primary",
  children,
}: {
  op: "publish" | "archive" | "delete";
  action: (formData: FormData) => void;
  pending: boolean;
  variant?: "primary" | "danger";
  children: ReactNode;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="op" value={op} />
      <button type="submit" disabled={pending} className={buttonStyles({ variant, size: "sm" })}>
        {pending ? "Zapisywanie…" : children}
      </button>
    </form>
  );
}

export function StatusMessage({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="border-ink border-l-4 py-1 pl-3 font-bold">
      {children}
    </p>
  );
}
