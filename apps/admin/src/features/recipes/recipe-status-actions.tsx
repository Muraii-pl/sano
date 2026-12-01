"use client";

import type { RecipeEditDto } from "@sano/core";
import { useActionState } from "react";
import { IDLE } from "@/features/forms/form-state";
import { Confirm, OpButton, StatusMessage } from "@/features/status/status-controls";
import { changeRecipeStatusAction } from "./actions";

/**
 * Przyciski zmiany statusu zależne od `recipe.can` (reguły z domeny, UI ich nie powiela).
 * Status zmienia zapisaną wersję: niezapisane zmiany w formularzu trzeba najpierw zapisać.
 */
export function RecipeStatusActions({ recipe }: { recipe: RecipeEditDto }) {
  const [state, changeStatus, pending] = useActionState(
    changeRecipeStatusAction.bind(null, recipe.id),
    IDLE,
  );
  const saved = state.status === "saved" ? state.message : null;
  const incomplete = recipe.status === "DRAFT" && recipe.publicationIssues.length > 0;

  if (!recipe.can.publish && !recipe.can.archive && !recipe.can.delete && !incomplete) {
    return saved ? <StatusMessage>{saved}</StatusMessage> : null;
  }

  return (
    <section aria-labelledby="recipe-status" className="flex flex-col gap-3">
      <h2 id="recipe-status" className="text-lg font-bold">
        Status
      </h2>
      {state.status === "error" ? (
        <p role="alert" className="border-margin text-margin border-l-4 py-1 pl-3 font-bold">
          {state.error}
        </p>
      ) : null}
      {saved ? <StatusMessage>{saved}</StatusMessage> : null}
      {incomplete ? (
        <div className="border-line border-l-4 py-1 pl-3 text-sm">
          <p className="font-bold">Do publikacji brakuje (w zapisanej wersji):</p>
          <ul className="list-disc pl-5">
            {recipe.publicationIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap items-start gap-3">
        {recipe.can.publish ? (
          <Confirm label="Opublikuj…" variant="primary">
            <p>
              Przepis pojawi się w aplikacji. Publikujesz <strong>zapisaną wersję</strong>: jeśli w
              formularzu są niezapisane zmiany, najpierw je zapisz. Opublikowany przepis nadal można
              poprawiać.
            </p>
            <OpButton op="publish" action={changeStatus} pending={pending}>
              Tak, opublikuj
            </OpButton>
          </Confirm>
        ) : null}
        {recipe.can.archive ? (
          <Confirm label="Archiwizuj…" variant="secondary">
            <p>
              Przepis zniknie z list w aplikacji (także z „Zmień przepis”), ale pod bezpośrednim
              adresem nadal się otworzy, np. ze starych planów dni.{" "}
              <strong>Archiwalnego nie da się edytować ani przywrócić</strong>, a niezapisane zmiany
              w formularzu przepadną.
            </p>
            <OpButton op="archive" action={changeStatus} pending={pending}>
              Tak, archiwizuj
            </OpButton>
          </Confirm>
        ) : null}
        {recipe.can.delete ? (
          <Confirm label="Usuń szkic…" variant="quiet">
            <p>Szkic zostanie usunięty na stałe, razem ze składnikami, krokami i wskazówkami.</p>
            <OpButton op="delete" action={changeStatus} pending={pending} variant="danger">
              Tak, usuń
            </OpButton>
          </Confirm>
        ) : null}
      </div>
    </section>
  );
}
