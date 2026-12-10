import { recipeImageSources } from "@sano/core/format";
import { MAIN_CONTENT_ID, NotebookHeader, RecipePhoto } from "@sano/ui";
import Link from "next/link";
import { IngredientList } from "./ingredient-list";
import { loadRecipe } from "./load-recipe";
import { RecipeFacts } from "./recipe-facts";
import { RecipeSteps } from "./recipe-steps";
import { ServingsStepper } from "./servings-stepper";

interface RecipeDetailsProps {
  id: string;
  /** Surowa wartość `?porcje=` z adresu, walidowana przy ładowaniu przepisu. */
  servingsParam: string | string[] | undefined;
}

/**
 * Ekran przepisu: fakty i makro, licznik porcji, składniki z zamiennikami, kroki i wskazówki.
 * Sekcje (sos, dip…) po części głównej, z podtytułem, w składnikach i w krokach.
 */
export async function RecipeDetails({ id, servingsParam }: RecipeDetailsProps) {
  const recipe = await loadRecipe(id, servingsParam);
  return (
    <>
      <NotebookHeader
        title={recipe.name}
        description={recipe.groupNames.join(", ")}
        before={<BackLink />}
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-4 py-6"
      >
        {/* Szerokość zdjęcia: `max-w-md` (28rem) minus odstępy po bokach (2 × 1rem). */}
        <RecipePhoto
          source={recipe.imageUrl ? recipeImageSources(recipe.imageUrl, "full") : undefined}
          size="full"
          alt={`Zdjęcie: ${recipe.name}`}
          sizes="(min-width: 28rem) 26rem, calc(100vw - 2rem)"
          priority
        />
        <RecipeFacts recipe={recipe} />
        <section aria-labelledby="recipe-ingredients" className="flex flex-col gap-4">
          <h2 id="recipe-ingredients" className="text-xl font-bold">
            Składniki
          </h2>
          {/* Jeden licznik porcji dla całego przepisu: sekcje (sos, dip…) przelicza ta sama proporcja. */}
          <ServingsStepper
            recipeId={recipe.id}
            servings={recipe.servings}
            baseServings={recipe.baseServings}
          />
          <p className="text-muted -mb-3 text-sm">Wartości odżywcze składników na 100 g.</p>
          <IngredientList ingredients={recipe.ingredients} />
          {recipe.sections.map((section) => (
            <section
              key={section.sectionId}
              aria-labelledby={`ingredients-${section.sectionId}`}
              className="flex flex-col gap-1"
            >
              <h3 id={`ingredients-${section.sectionId}`} className="text-lg font-bold">
                {section.name}
              </h3>
              <IngredientList ingredients={section.ingredients} />
            </section>
          ))}
        </section>
        <RecipeSteps steps={recipe.steps} sections={recipe.sections} tips={recipe.tips} />
      </main>
    </>
  );
}

function BackLink() {
  return (
    <Link
      href="/"
      // min-h-11: cel dotyku 44px; -ml-1/px-1, żeby tekst stał w linii z tytułem.
      className="text-ink -ml-1 inline-flex min-h-11 items-center gap-1 self-start px-1 text-sm font-bold underline-offset-4 hover:underline"
    >
      <span aria-hidden="true">←</span>
      Plan dnia
    </Link>
  );
}

export function RecipeDetailsSkeleton() {
  return (
    <>
      <NotebookHeader title={<span className="sr-only">Wczytywanie przepisu…</span>} />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto w-full max-w-md flex-1 px-4 py-6"
        aria-busy="true"
      >
        <div className="bg-ink-soft rounded-control h-40 animate-pulse" />
      </main>
    </>
  );
}
