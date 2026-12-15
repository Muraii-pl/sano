// Dane przykładowe do lokalnego developmentu. Przepisy napisane od zera, niekopiowane z innych aplikacji.
// Idempotentny: czyści przepisy, grupy i produkty, a potem wstawia je od nowa.
import { randomUUID } from "node:crypto";
import {
  Grams,
  checkStepReferences,
  type IngredientSubstituteId,
  type ProductId,
  type RecipeIngredient,
  type RecipeIngredientId,
  type RecipeSectionId,
} from "@sano/domain";
import { getPrisma } from "../src/index";

const prisma = getPrisma();

type ProductSeed = {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  measures?: Record<string, number>;
};

const products: ProductSeed[] = [
  { name: "Płatki owsiane", kcal: 379, protein: 13, fat: 7, carbs: 60, measures: { łyżka: 10 } },
  { name: "Mleko 2%", kcal: 51, protein: 3.4, fat: 2, carbs: 4.9, measures: { szklanka: 250 } },
  {
    name: "Napój owsiany",
    kcal: 45,
    protein: 1,
    fat: 1.5,
    carbs: 6.7,
    measures: { szklanka: 250 },
  },
  { name: "Banan", kcal: 97, protein: 1, fat: 0.3, carbs: 23, measures: { sztuka: 120 } },
  {
    name: "Masło orzechowe",
    kcal: 609,
    protein: 25,
    fat: 50,
    carbs: 13,
    measures: { łyżeczka: 6 },
  },
  { name: "Jajko", kcal: 140, protein: 12.5, fat: 9.7, carbs: 0.6, measures: { sztuka: 55 } },
  { name: "Pomidor", kcal: 19, protein: 0.9, fat: 0.2, carbs: 3.6, measures: { sztuka: 160 } },
  { name: "Szpinak", kcal: 23, protein: 2.9, fat: 0.4, carbs: 3.6, measures: { garść: 25 } },
  { name: "Oliwa z oliwek", kcal: 884, protein: 0, fat: 100, carbs: 0, measures: { łyżeczka: 5 } },
  { name: "Olej rzepakowy", kcal: 884, protein: 0, fat: 100, carbs: 0, measures: { łyżeczka: 5 } },
  {
    name: "Chleb pełnoziarnisty",
    kcal: 247,
    protein: 9,
    fat: 3.4,
    carbs: 41,
    measures: { kromka: 35 },
  },
  {
    name: "Chleb bezglutenowy",
    kcal: 260,
    protein: 5,
    fat: 4,
    carbs: 49,
    measures: { kromka: 30 },
  },
  { name: "Filet z indyka", kcal: 104, protein: 23, fat: 1.2, carbs: 0 },
  {
    name: "Kasza bulgur",
    kcal: 342,
    protein: 12,
    fat: 1.3,
    carbs: 76,
    measures: { szklanka: 180 },
  },
  { name: "Cukinia", kcal: 17, protein: 1.2, fat: 0.3, carbs: 3.1, measures: { sztuka: 300 } },
  {
    name: "Jogurt naturalny",
    kcal: 61,
    protein: 4.3,
    fat: 2,
    carbs: 6.2,
    measures: { łyżka: 20 },
  },
  { name: "Czosnek", kcal: 149, protein: 6.4, fat: 0.5, carbs: 33, measures: { ząbek: 5 } },
];

type IngredientSeed = {
  product: string;
  grams: number;
  measure?: string;
  substitutes?: { product: string; grams: number; measure?: string }[];
};

type RecipeSeed = {
  name: string;
  /** Co najmniej jedna grupa (etykiety, np. posiłek i przedział kalorii). */
  groups: string[];
  prep: number;
  total: number;
  servings: number;
  ingredients: IngredientSeed[];
  /**
   * Kroki; odwołania do składników jak w formularzu admina: `{Produkt}` (reszta), `{Produkt: 5}`
   * (gramy dla bazowych porcji), `{Sekcja / Produkt: 5}` (inna część; bez nazwy: część kroku,
   * a `Główna` = część główna). Seed zamienia je na znaczniki domeny (`stepTokens`).
   */
  steps: string[];
  /** Dodatkowe części (sos, dip…) z własnymi składnikami i krokami, te same porcje. */
  sections?: { name: string; ingredients: IngredientSeed[]; steps: string[] }[];
  tips?: string[];
};

// Grupy to etykiety: przepis może mieć kilka (np. posiłek i przedział kalorii).
const groups = ["Śniadania", "Obiady", "Do 450 kcal"];

const recipes: RecipeSeed[] = [
  {
    name: "Owsianka bananowa z masłem orzechowym",
    groups: ["Śniadania"],
    prep: 5,
    total: 10,
    servings: 1,
    ingredients: [
      { product: "Płatki owsiane", grams: 50, measure: "łyżka" },
      {
        product: "Mleko 2%",
        grams: 250,
        measure: "szklanka",
        substitutes: [{ product: "Napój owsiany", grams: 250, measure: "szklanka" }],
      },
      { product: "Banan", grams: 120, measure: "sztuka" },
      { product: "Masło orzechowe", grams: 12, measure: "łyżeczka" },
    ],
    steps: [
      "Płatki zalej mlekiem i gotuj na małym ogniu około 5 minut, często mieszając.",
      "Banana pokrój w plasterki.",
      "Owsiankę przełóż do miski, dodaj banana i masło orzechowe.",
    ],
    tips: ["Rzadszą owsiankę uzyskasz, dolewając odrobinę mleka pod koniec gotowania."],
  },
  {
    name: "Jajecznica ze szpinakiem i pomidorem",
    groups: ["Śniadania", "Do 450 kcal"],
    prep: 5,
    total: 10,
    servings: 1,
    ingredients: [
      { product: "Jajko", grams: 110, measure: "sztuka" },
      { product: "Szpinak", grams: 50, measure: "garść" },
      { product: "Pomidor", grams: 160, measure: "sztuka" },
      {
        product: "Oliwa z oliwek",
        grams: 5,
        measure: "łyżeczka",
        substitutes: [{ product: "Olej rzepakowy", grams: 5, measure: "łyżeczka" }],
      },
      {
        product: "Chleb pełnoziarnisty",
        grams: 70,
        measure: "kromka",
        substitutes: [{ product: "Chleb bezglutenowy", grams: 60, measure: "kromka" }],
      },
    ],
    steps: [
      "Rozgrzej oliwę na patelni i podsmaż szpinak, aż zwiędnie.",
      "Wbij jajka i mieszaj na średnim ogniu do ścięcia.",
      "Podawaj z pokrojonym pomidorem i pieczywem.",
    ],
  },
  {
    name: "Bulgur z indykiem i cukinią",
    // Z sosem ok. 500 kcal na porcję, więc bez „Do 450 kcal”.
    groups: ["Obiady"],
    prep: 15,
    total: 30,
    servings: 2,
    ingredients: [
      { product: "Filet z indyka", grams: 300 },
      { product: "Kasza bulgur", grams: 120, measure: "szklanka" },
      { product: "Cukinia", grams: 300, measure: "sztuka" },
      {
        product: "Oliwa z oliwek",
        grams: 10,
        measure: "łyżeczka",
        substitutes: [{ product: "Olej rzepakowy", grams: 10, measure: "łyżeczka" }],
      },
    ],
    steps: [
      "Bulgur ugotuj zgodnie z instrukcją na opakowaniu.",
      // Oliwa z części głównej (10 g) dzielona: 5 g do smażenia, reszta (5 g) do cukinii.
      "Indyka pokrój w kostkę i podsmaż na oliwie: {Oliwa z oliwek: 5}, przez 6–8 minut.",
      "Dodaj pokrojoną cukinię i resztę oliwy: {Oliwa z oliwek}. Duś pod przykryciem 5 minut.",
      "Wymieszaj z kaszą i dopraw do smaku.",
      "Podawaj polane sosem jogurtowym.",
    ],
    sections: [
      {
        name: "Sos jogurtowy",
        ingredients: [
          { product: "Jogurt naturalny", grams: 150, measure: "łyżka" },
          { product: "Czosnek", grams: 5, measure: "ząbek" },
          // Oliwa jest też w części głównej: produkt może się powtórzyć w innej części.
          { product: "Oliwa z oliwek", grams: 5, measure: "łyżeczka" },
        ],
        steps: [
          "Czosnek przeciśnij przez praskę.",
          "Wymieszaj jogurt z czosnkiem i oliwą: {Oliwa z oliwek: 5}. Dopraw solą i pieprzem.",
        ],
      },
    ],
  },
];

async function main(): Promise<void> {
  await prisma.$transaction([
    // Profile przed grupami: szablon profilu blokuje usunięcie grupy (Restrict). Plany usuwa kaskada.
    prisma.profile.deleteMany(),
    prisma.recipe.deleteMany(),
    prisma.recipeGroup.deleteMany(),
    prisma.product.deleteMany(),
    prisma.measureUnit.deleteMany(),
    // Ustawienia też od nowa (wartości domyślne z kodu), żeby ręczna weryfikacja ostrzeżeń była powtarzalna.
    prisma.appSetting.deleteMany(),
  ]);

  const id = (map: Map<string, string>, key: string): string => {
    const value = map.get(key);
    if (!value) throw new Error(`Seed: nieznany klucz ${key}`);
    return value;
  };

  // Słownik miar: wszystkie nazwy użyte w produktach (waga zostaje przy produkcie).
  const unitNames = [...new Set(products.flatMap((p) => Object.keys(p.measures ?? {})))];
  const unitIds = new Map<string, string>();
  for (const name of unitNames) {
    const unit = await prisma.measureUnit.create({ data: { name } });
    unitIds.set(name, unit.id);
  }

  const productIds = new Map<string, string>();
  const measureIds = new Map<string, string>();
  for (const p of products) {
    const created = await prisma.product.create({
      data: {
        name: p.name,
        // Przepisy z seeda używają tych produktów, więc muszą być opublikowane.
        status: "PUBLISHED",
        kcalPer100g: p.kcal,
        proteinPer100g: p.protein,
        fatPer100g: p.fat,
        carbsPer100g: p.carbs,
        measures: {
          create: Object.entries(p.measures ?? {}).map(([name, grams]) => ({
            unitId: id(unitIds, name),
            grams,
          })),
        },
      },
      include: { measures: { include: { unit: true } } },
    });
    productIds.set(p.name, created.id);
    for (const m of created.measures) measureIds.set(`${p.name}/${m.unit.name}`, m.id);
  }

  const groupIds = new Map<string, string>();
  for (const name of groups) {
    const created = await prisma.recipeGroup.create({ data: { name } });
    groupIds.set(name, created.id);
  }

  /** Wiersze składników jednej części przepisu (`sectionId` null = część główna). */
  const ingredientRows = (
    recipeId: string,
    sectionId: string | null,
    ingredients: IngredientSeed[],
  ) =>
    ingredients.map((ing, position) =>
      prisma.recipeIngredient.create({
        data: {
          recipeId,
          sectionId,
          position,
          productId: id(productIds, ing.product),
          grams: ing.grams,
          measureId: ing.measure ? id(measureIds, `${ing.product}/${ing.measure}`) : null,
          substitutes: {
            create: (ing.substitutes ?? []).map((s) => ({
              productId: id(productIds, s.product),
              grams: s.grams,
              measureId: s.measure ? id(measureIds, `${s.product}/${s.measure}`) : null,
            })),
          },
        },
      }),
    );

  /**
   * Odwołania w krokach seeda (`{Produkt: 5}`, `{Sekcja / Produkt}`) → znaczniki domeny
   * (`{{p:<produkt>[@<sekcja>][|<gramy>]}}`, packages/domain/src/recipes/recipe-step.ts). Seed nie
   * korzysta z core (zależności idą core → db), więc tylko prosta zamiana: bez nazwy części
   * odwołanie wskazuje część kroku. Reguły (suma, reszta) sprawdza potem domena
   * (`checkStepReferences`), tak jak przy zapisie w adminie.
   */
  const stepTokens = (
    steps: string[],
    own: string | null,
    parts: Map<string, { id: string | null; products: Set<string> }>,
    where: (index: number) => string,
  ): string[] =>
    steps.map((step, index) =>
      step.replace(/\{([^{}]+)\}/g, (_, content: string) => {
        const [, label = content, grams] = /^(.*?)(?::\s*(\d+(?:[.,]\d+)?))?$/.exec(content) ?? [];
        const slash = label.indexOf(" / ");
        const partName = slash >= 0 ? label.slice(0, slash) : null;
        const product = (slash >= 0 ? label.slice(slash + 3) : label).trim();
        const part = partName === null ? own : partName === "Główna" ? null : partName;
        const target = parts.get(part ?? "");
        // Najpierw część (z nazwą przepisu i kroku w błędzie), potem id produktu.
        if (!target?.products.has(product)) {
          throw new Error(
            `Seed: ${where(index)}: odwołanie {${content}} wskazuje produkt spoza części`,
          );
        }
        const productId = id(productIds, product);
        const section = target.id ? `@${target.id}` : "";
        const amount = grams ? `|${grams.replace(",", ".")}` : "";
        return `{{p:${productId}${section}${amount}}}`;
      }),
    );
  // Składniki w kształcie domeny tylko do sprawdzenia odwołań. Id wierszy są sztuczne (typ ich
  // wymaga), `checkStepReferences` ich nie używa: wiersz wskazuje para część + produkt.
  const productNames = new Map(
    [...productIds].map(([name, productId]) => [productId as ProductId, name]),
  );
  const domainIngredients = (ingredients: IngredientSeed[]): RecipeIngredient[] =>
    ingredients.map((ingredient, index) => ({
      id: `ingredient-${index}` as RecipeIngredientId,
      productId: id(productIds, ingredient.product) as ProductId,
      grams: Grams.of(ingredient.grams),
      substitutes: (ingredient.substitutes ?? []).map((substitute, subIndex) => ({
        id: `substitute-${index}-${subIndex}` as IngredientSubstituteId,
        productId: id(productIds, substitute.product) as ProductId,
        grams: Grams.of(substitute.grams),
      })),
    }));
  const partProducts = (ingredients: IngredientSeed[]) =>
    new Set(
      ingredients.flatMap((i) => [i.product, ...(i.substitutes ?? []).map((s) => s.product)]),
    );

  // Najpierw wszystkie przepisy: id sekcji, znaczniki kroków i te same reguły odwołań co przy
  // zapisie w adminie (suma, reszta, wskazana część). Dopiero potem zapis, żeby błąd w danych
  // seeda nie zostawił w bazie połowy przepisów (zapisane są wtedy tylko słowniki i produkty).
  const prepared = recipes.map((r) => {
    const sections = (r.sections ?? []).map((section) => ({ ...section, id: randomUUID() }));
    // Klucz części: "" = główna, nazwa sekcji = sekcja.
    const parts = new Map([
      ["", { id: null as string | null, products: partProducts(r.ingredients) }],
      ...sections.map(
        (section) =>
          [
            section.name,
            { id: section.id as string | null, products: partProducts(section.ingredients) },
          ] as const,
      ),
    ]);
    const where = (path: string) => (index: number) => `przepis „${r.name}”, ${path}.${index}`;
    const mainSteps = stepTokens(r.steps, null, parts, where("steps"));
    const sectionSteps = sections.map((section, index) =>
      stepTokens(section.steps, section.name, parts, where(`sections.${index}.steps`)),
    );
    const issues = checkStepReferences(
      {
        ingredients: domainIngredients(r.ingredients),
        steps: mainSteps,
        sections: sections.map((section, index) => ({
          id: section.id as RecipeSectionId,
          name: section.name,
          ingredients: domainIngredients(section.ingredients),
          steps: sectionSteps[index]!,
        })),
      },
      (productId) => productNames.get(productId),
    );
    if (issues.length > 0) {
      throw new Error(
        `Seed: przepis „${r.name}”: ${issues.map((i) => `${i.path}: ${i.message}`).join("; ")}`,
      );
    }
    return { r, sections, mainSteps, sectionSteps };
  });

  const recipeIds = new Map<string, string>();
  for (const { r, sections, mainSteps, sectionSteps } of prepared) {
    const recipe = await prisma.recipe.create({
      data: {
        name: r.name,
        status: "PUBLISHED",
        groups: { create: r.groups.map((name) => ({ groupId: id(groupIds, name) })) },
        prepTimeMinutes: r.prep,
        totalTimeMinutes: r.total,
        baseServings: r.servings,
        steps: mainSteps,
        tips: r.tips ?? [],
      },
    });
    recipeIds.set(r.name, recipe.id);
    await Promise.all(ingredientRows(recipe.id, null, r.ingredients));
    // Sekcje z id nadanym wyżej: znaczniki w krokach już na nie wskazują.
    for (const [position, section] of sections.entries()) {
      await prisma.recipeSection.create({
        data: {
          id: section.id,
          recipeId: recipe.id,
          name: section.name,
          position,
          steps: sectionSteps[position]!,
        },
      });
      await Promise.all(ingredientRows(recipe.id, section.id, section.ingredients));
    }
  }

  // Profile z szablonem dnia: pora jako przedział, godzina i „dowolna pora dnia” (minuty od północy).
  const template = [
    {
      position: 1,
      name: "Śniadanie",
      timeKind: "RANGE" as const,
      timeFrom: 7 * 60,
      timeTo: 9 * 60,
      groupId: id(groupIds, "Śniadania"),
    },
    {
      position: 2,
      name: "Obiad",
      timeKind: "RANGE" as const,
      timeFrom: 13 * 60,
      timeTo: 15 * 60,
      groupId: id(groupIds, "Obiady"),
    },
    {
      position: 3,
      name: "Przekąska",
      timeKind: "AT" as const,
      timeFrom: 16 * 60,
      groupId: id(groupIds, "Do 450 kcal"),
    },
    {
      position: 4,
      name: "Kolacja",
      timeKind: "ANY" as const,
      groupId: id(groupIds, "Do 450 kcal"),
    },
  ];
  const home = await prisma.profile.create({
    data: { name: "Domowy", dailyKcalGoal: 2000, meals: { create: template } },
  });
  const second = await prisma.profile.create({
    data: { name: "Drugi domownik", dailyKcalGoal: 1800, meals: { create: template } },
  });

  // Plan bieżącego tygodnia profilu „Domowy” (pon–śr) i lista zakupów na cały tydzień.
  // Kolacja w środę bez przepisu: lista pokaże „posiłek bez przepisu”.
  const owsianka = id(recipeIds, "Owsianka bananowa z masłem orzechowym");
  const jajecznica = id(recipeIds, "Jajecznica ze szpinakiem i pomidorem");
  const bulgur = id(recipeIds, "Bulgur z indykiem i cukinią");
  const week = currentWeek();
  const days: (string | null)[][] = [
    [owsianka, bulgur, null, jajecznica],
    [jajecznica, bulgur, null, null],
    [owsianka, bulgur, null, null],
  ];
  for (const [index, recipesOfDay] of days.entries()) {
    await prisma.dayPlan.create({
      data: {
        profileId: home.id,
        date: dateOnly(week[index]!),
        meals: {
          create: template.map((meal, position) => ({
            ...meal,
            recipeId: recipesOfDay[position] ?? null,
          })),
        },
      },
    });
  }
  await prisma.shoppingList.create({
    data: {
      profileId: home.id,
      dates: week.map(dateOnly),
      // Bulgur na 4 porcje zamiast 3 (posiłków w planie), banan już w domu.
      servings: { create: [{ recipeId: bulgur, servings: 4 }] },
      checked: { create: [{ productId: id(productIds, "Banan") }] },
      sharedWith: { create: [{ profileId: second.id }] },
    },
  });

  console.log(
    `Seed: ${products.length} produktów, ${groups.length} grupy, ${recipes.length} przepisy, 2 profile, plan 3 dni i lista zakupów`,
  );
}

/** Bieżący tydzień pon–nd w strefie aplikacji (jak „dziś” w web), daty RRRR-MM-DD. */
function currentWeek(): string[] {
  const timeZone = process.env.APP_TIME_ZONE || "Europe/Warsaw";
  const today = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(date);
    day.setUTCDate(date.getUTCDate() + i);
    return day.toISOString().slice(0, 10);
  });
}

/** Data bez godziny dla kolumny `DATE` (północ UTC). */
function dateOnly(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
