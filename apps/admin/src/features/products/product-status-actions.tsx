"use client";

import type { ProductDetailsDto } from "@sano/core";
import { buttonStyles } from "@sano/ui";
import { useActionState, type ReactNode } from "react";
import { IDLE } from "@/features/forms/form-state";
import { changeProductStatusAction } from "./actions";

/**
 * Przyciski zmiany statusu zależne od `product.can` (reguły z domeny, UI ich nie powiela).
 * Każda zmiana jest nieodwracalna z panelu, więc idzie przez potwierdzenie w `<details>`.
 */
export function ProductStatusActions({ product }: { product: ProductDetailsDto }) {
  const [state, changeStatus, pending] = useActionState(
    changeProductStatusAction.bind(null, product.id),
    IDLE,
  );
  const saved = state.status === "saved" ? state.message : null;

  if (!product.can.publish && !product.can.archive && !product.can.delete) {
    return saved ? <StatusMessage>{saved}</StatusMessage> : null;
  }

  return (
    <section aria-labelledby="product-status" className="flex flex-col gap-3">
      <h2 id="product-status" className="text-lg font-bold">
        Status
      </h2>
      {state.status === "error" ? (
        <p role="alert" className="border-margin text-margin border-l-4 py-1 pl-3 font-bold">
          {state.error}
        </p>
      ) : null}
      {saved ? <StatusMessage>{saved}</StatusMessage> : null}
      <div className="flex flex-wrap items-start gap-3">
        {product.can.publish ? (
          <Confirm label="Opublikuj…" variant="primary">
            <p>
              Po publikacji produkt będzie można wybrać w przepisach, ale{" "}
              <strong>nie da się go już edytować</strong>. Sprawdź nazwę, makro i miary.
            </p>
            <OpButton op="publish" action={changeStatus} pending={pending}>
              Tak, opublikuj
            </OpButton>
          </Confirm>
        ) : null}
        {product.can.archive ? (
          <Confirm label="Archiwizuj…" variant="secondary">
            <ArchiveConsequences product={product} />
            <OpButton op="archive" action={changeStatus} pending={pending}>
              Tak, archiwizuj
            </OpButton>
          </Confirm>
        ) : null}
        {product.can.delete ? (
          <Confirm label="Usuń szkic…" variant="quiet">
            <p>Szkic zostanie usunięty na stałe, razem z miarami.</p>
            <OpButton op="delete" action={changeStatus} pending={pending} variant="danger">
              Tak, usuń
            </OpButton>
          </Confirm>
        ) : null}
      </div>
    </section>
  );
}

function ArchiveConsequences({ product }: { product: ProductDetailsDto }) {
  if (product.usages.length === 0) {
    return <p>Produkt nie występuje w żadnym przepisie. Nie będzie go można wybrać w nowych.</p>;
  }
  return (
    <>
      <p>
        Nowe przepisy nie będą mogły go wybrać. Te przepisy nadal go pokażą, więc warto dodać w nich
        zamiennik:
      </p>
      <ul className="list-disc pl-5">
        {product.usages.map((usage) => (
          <li key={usage.recipeId}>
            {usage.recipeName}
            {usage.asIngredient ? null : <span className="text-muted"> (jako zamiennik)</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Potwierdzenie bez JS i bez okna dialogowego: przycisk rozwija opis skutków i właściwy przycisk. */
function Confirm({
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
function OpButton({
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

function StatusMessage({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="border-ink border-l-4 py-1 pl-3 font-bold">
      {children}
    </p>
  );
}
