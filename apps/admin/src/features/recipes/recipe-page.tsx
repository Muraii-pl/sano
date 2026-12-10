import type { RecipeFormDto } from "@sano/core";
import { formatMinutes, formatServings, recipeImageSources } from "@sano/core/format";
import { MAIN_CONTENT_ID, NotebookHeader, RecipePhoto } from "@sano/ui";
import { connection } from "next/server";
import { BackLink } from "@/features/navigation/back-link";
import { StatusBadge } from "@/features/status/status-badge";
import { RECIPE_FORM_LIMITS, RECIPE_IMAGE_LIMITS } from "./form-limits";
import { ingredientLabel } from "./ingredient-label";
import { loadRecipeForm } from "./load-recipe-form";
import { RecipeForm } from "./recipe-form";
import { RecipeImageForm } from "./recipe-image-form";
import { RecipeStatusActions } from "./recipe-status-actions";

export function BackToRecipes() {
  return <BackLink href="/" label="Przepisy" />;
}

interface RecipePageProps {
  id: string;
  /** Po utworzeniu (`?dodano=1`) pokazujemy potwierdzenie. */
  justCreated: boolean;
}

/** Strona przepisu: szkic i opublikowany w formularzu, archiwalny tylko do odczytu. */
export async function RecipePage({ id, justCreated }: RecipePageProps) {
  await connection();
  const form = await loadRecipeForm(id);
  const recipe = form.recipe!; // z `id` use case zwraca przepis albo NotFound (→ 404)
  return (
    <>
      <NotebookHeader
        title={recipe.name}
        description={<StatusBadge status={recipe.status} />}
        before={<BackToRecipes />}
        width="wide"
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-6"
      >
        {recipe.can.edit ? (
          <>
            <RecipeForm form={form} limits={RECIPE_FORM_LIMITS} justCreated={justCreated} />
            {/* Osobny formularz: zdjęcie zapisuje się od razu, niezależnie od pól przepisu. */}
            <RecipeImageForm
              recipeId={recipe.id}
              recipeName={recipe.name}
              imageUrl={recipe.imageUrl}
              limits={RECIPE_IMAGE_LIMITS}
            />
          </>
        ) : (
          <RecipeReadOnly form={form} />
        )}
        {/* Pod formularzem: przepis najpierw się zapisuje, potem publikuje. */}
        <RecipeStatusActions recipe={recipe} />
      </main>
    </>
  );
}

/** Formularz nowego przepisu: grupy i produkty z bazy, więc czytany przy żądaniu (w `<Suspense>`). */
export async function NewRecipeForm() {
  await connection();
  const form = await loadRecipeForm();
  return (
    <>
      <RecipeForm form={form} limits={RECIPE_FORM_LIMITS} />
      <p className="text-muted text-sm">Zdjęcie dodasz po zapisaniu szkicu.</p>
    </>
  );
}

/** Archiwalny przepis: bez edycji, te same informacje co w formularzu. */
function RecipeReadOnly({ form }: { form: RecipeFormDto }) {
  const recipe = form.recipe!;
  const groups = form.groups.filter((g) => recipe.groupIds.includes(g.id)).map((g) => g.name);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p className="border-line text-muted border-l-4 py-1 pl-3">
        Przepis jest zarchiwizowany: nie ma go na listach w aplikacji i nie można go edytować.
      </p>
      <RecipePhoto
        source={recipe.imageUrl ? recipeImageSources(recipe.imageUrl, "full") : undefined}
        size="full"
        alt={`Zdjęcie: ${recipe.name}`}
        sizes="20rem"
        className="max-w-80"
      />
      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
        <dt className="font-bold">Grupy</dt>
        <dd>{groups.join(", ")}</dd>
        <dt className="font-bold">Przygotowanie</dt>
        <dd>{formatMinutes(recipe.prepTimeMinutes)}</dd>
        <dt className="font-bold">Czas łączny</dt>
        <dd>{formatMinutes(recipe.totalTimeMinutes)}</dd>
        <dt className="font-bold">Bazowo</dt>
        <dd>{formatServings(recipe.baseServings)}</dd>
      </dl>
      <section aria-labelledby="ro-ingredients">
        <h2 id="ro-ingredients" className="mb-2 text-lg font-bold">
          Składniki
        </h2>
        <ol className="list-decimal pl-6">
          {recipe.ingredients.map((i) => (
            <li key={i.productId}>
              {ingredientLabel(form.products, i)}
              {i.substitutes.length > 0 ? (
                <ul className="text-muted list-disc pl-6 text-sm">
                  {i.substitutes.map((s) => (
                    <li key={s.productId}>zamiennik: {ingredientLabel(form.products, s)}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="ro-steps">
        <h2 id="ro-steps" className="mb-2 text-lg font-bold">
          Kroki
        </h2>
        <ol className="list-decimal pl-6">
          {recipe.steps.map((step, index) => (
            <li key={index}>
              <StepWithReferences step={step} />
            </li>
          ))}
        </ol>
      </section>
      {recipe.sections.map((section, sectionIndex) => (
        // Nazwa jako klucz: unikalna w przepisie (reguła domeny).
        <section key={section.name} aria-labelledby={`ro-section-${sectionIndex}`}>
          <h2 id={`ro-section-${sectionIndex}`} className="mb-2 text-lg font-bold">
            {section.name}
          </h2>
          <ol className="list-decimal pl-6">
            {section.ingredients.map((i) => (
              <li key={i.productId}>
                {ingredientLabel(form.products, i)}
                {i.substitutes.length > 0 ? (
                  <ul className="text-muted list-disc pl-6 text-sm">
                    {i.substitutes.map((s) => (
                      <li key={s.productId}>zamiennik: {ingredientLabel(form.products, s)}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
          {section.steps.length > 0 ? (
            <>
              <h3 className="mt-3 mb-1 font-bold">Kroki: {section.name}</h3>
              <ol className="list-decimal pl-6">
                {section.steps.map((step, index) => (
                  <li key={index}>
                    <StepWithReferences step={step} />
                  </li>
                ))}
              </ol>
            </>
          ) : null}
        </section>
      ))}
      {recipe.tips.length > 0 ? (
        <section aria-labelledby="ro-tips">
          <h2 id="ro-tips" className="mb-2 text-lg font-bold">
            Wskazówki
          </h2>
          <ul className="list-disc pl-6">
            {recipe.tips.map((tip, index) => (
              <li key={index}>{tip}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Krok w postaci z formularza z wyróżnionymi odwołaniami, np. **{Oliwa z oliwek: 5 g}**. */
function StepWithReferences({ step }: { step: string }) {
  // Nieparzyste części podziału to dopasowania grupy, czyli odwołania `{…}`.
  return step.split(/(\{[^{}]*\})/).map((part, index) =>
    index % 2 === 1 ? (
      // Indeks jako klucz: części kroku to statyczna lista.
      <strong key={index}>{part}</strong>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

export function RecipePageSkeleton() {
  return (
    <main
      id={MAIN_CONTENT_ID}
      className="mx-auto w-full max-w-5xl flex-1 px-4 py-6"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Wczytywanie przepisu…</span>
      <div className="bg-ink-soft rounded-control h-96 max-w-3xl animate-pulse" />
    </main>
  );
}
