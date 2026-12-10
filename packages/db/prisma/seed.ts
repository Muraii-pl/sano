// Dane przykładowe do lokalnego developmentu. Przepisy napisane od zera, niekopiowane z innych aplikacji.
// Idempotentny: czyści przepisy, grupy i produkty, a potem wstawia je od nowa.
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
      "Indyka pokrój w kostkę i podsmaż na oliwie przez 6–8 minut.",
      "Dodaj pokrojoną cukinię i duś pod przykryciem 5 minut.",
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
          "Wymieszaj jogurt z czosnkiem i oliwą, dopraw solą i pieprzem.",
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

  for (const r of recipes) {
    const recipe = await prisma.recipe.create({
      data: {
        name: r.name,
        status: "PUBLISHED",
        groups: { create: r.groups.map((name) => ({ groupId: id(groupIds, name) })) },
        prepTimeMinutes: r.prep,
        totalTimeMinutes: r.total,
        baseServings: r.servings,
        steps: r.steps,
        tips: r.tips ?? [],
      },
    });
    await Promise.all(ingredientRows(recipe.id, null, r.ingredients));
    for (const [position, section] of (r.sections ?? []).entries()) {
      const created = await prisma.recipeSection.create({
        data: { recipeId: recipe.id, name: section.name, position, steps: section.steps },
      });
      await Promise.all(ingredientRows(recipe.id, created.id, section.ingredients));
    }
  }

  // Profil z szablonem dnia: pora jako przedział, godzina i „dowolna pora dnia” (minuty od północy).
  await prisma.profile.create({
    data: {
      name: "Domowy",
      dailyKcalGoal: 2000,
      meals: {
        create: [
          {
            position: 1,
            name: "Śniadanie",
            timeKind: "RANGE",
            timeFrom: 7 * 60,
            timeTo: 9 * 60,
            groupId: id(groupIds, "Śniadania"),
          },
          {
            position: 2,
            name: "Obiad",
            timeKind: "RANGE",
            timeFrom: 13 * 60,
            timeTo: 15 * 60,
            groupId: id(groupIds, "Obiady"),
          },
          {
            position: 3,
            name: "Przekąska",
            timeKind: "AT",
            timeFrom: 16 * 60,
            groupId: id(groupIds, "Do 450 kcal"),
          },
          { position: 4, name: "Kolacja", timeKind: "ANY", groupId: id(groupIds, "Do 450 kcal") },
        ],
      },
    },
  });

  console.log(
    `Seed: ${products.length} produktów, ${groups.length} grupy, ${recipes.length} przepisy, 1 profil`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
