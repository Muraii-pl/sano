import { type ProductDetailsDto } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { formatGrams, formatKcal, formatMacroPrecise, formatPercent } from "@sano/core/format";
import { MAIN_CONTENT_ID, NotebookHeader } from "@sano/ui";
import Link from "next/link";
import { connection } from "next/server";
import { BackToProducts } from "./back-link";
import { PRODUCT_FORM_LIMITS } from "./form-limits";
import { loadProduct } from "./load-product";
import { ProductForm } from "./product-form";
import { ProductStatusActions } from "./product-status-actions";
import { StatusBadge } from "@/features/status/status-badge";

interface ProductDetailsProps {
  id: string;
  /** Po utworzeniu (`?dodano=1`) pokazujemy potwierdzenie. */
  justCreated: boolean;
}

/** Strona produktu: szkic edytowalny w formularzu, opublikowany i archiwalny tylko do odczytu. */
export async function ProductDetails({ id, justCreated }: ProductDetailsProps) {
  await connection();
  const product = await loadProduct(id);
  // Słownik miar tylko dla formularza (szkic); opublikowany i archiwalny są tylko do odczytu.
  const units = product.can.edit ? await getAdminCore().catalog.measureUnits.list.execute() : [];
  return (
    <>
      <NotebookHeader
        title={product.name}
        description={<StatusBadge status={product.status} />}
        before={<BackToProducts />}
        width="wide"
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-6"
      >
        <KcalWarning product={product} />
        {product.can.edit ? (
          <ProductForm
            product={product}
            limits={PRODUCT_FORM_LIMITS}
            units={units}
            justCreated={justCreated}
          />
        ) : (
          <ProductReadOnly product={product} />
        )}
        {/* Pod formularzem: szkic najpierw się zapisuje, potem publikuje. */}
        <ProductStatusActions product={product} />
        <ProductUsages product={product} />
      </main>
    </>
  );
}

/** Ostrzeżenie, nie blokada: błonnik czy alkohol dają uczciwe różnice. Liczone w domenie. */
function KcalWarning({ product }: { product: ProductDetailsDto }) {
  const check = product.kcalCheck;
  if (check.consistent) return null;
  const deviation = check.deviation === null ? "" : ` (różnica ${formatPercent(check.deviation)})`;
  return (
    <div className="border-margin border-l-4 py-1 pl-3">
      <p className="font-bold">Sprawdź kalorie: nie zgadzają się z makroskładnikami.</p>
      <p className="text-sm">
        Wpisano {formatKcal(product.nutritionPer100g.kcal)}, a z makro (4 kcal/g białka i
        węglowodanów, 9 kcal/g tłuszczu) wychodzi {formatKcal(check.expectedKcal)}
        {deviation}. Próg ostrzeżenia: {formatPercent(check.tolerancePercent / 100)}, zmienisz go w{" "}
        <Link href="/ustawienia" className="text-ink font-bold underline underline-offset-4">
          ustawieniach
        </Link>
        .
      </p>
    </div>
  );
}

function ProductReadOnly({ product }: { product: ProductDetailsDto }) {
  const n = product.nutritionPer100g;
  return (
    <section aria-labelledby="product-values" className="flex flex-col gap-6">
      <p className="text-muted text-sm">
        {product.status === "PUBLISHED"
          ? "Opublikowanego produktu nie można edytować: mógł już trafić do przepisów. Żeby coś poprawić, dodaj nowy produkt i zarchiwizuj ten."
          : "Archiwalny produkt jest tylko do odczytu. Istniejące przepisy nadal go pokazują."}
      </p>
      <div>
        <h2 id="product-values" className="mb-2 text-lg font-bold">
          Wartości odżywcze na 100 g
        </h2>
        <dl className="grid max-w-3xl grid-cols-4 gap-4">
          {[
            ["Kalorie", formatKcal(n.kcal)],
            ["Białko", formatMacroPrecise(n.protein)],
            ["Tłuszcze", formatMacroPrecise(n.fat)],
            ["Węglowodany", formatMacroPrecise(n.carbs)],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dd className="font-display text-xl font-bold">{value}</dd>
              <dt className="text-muted text-sm">{label}</dt>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <h2 className="mb-2 text-lg font-bold">Miary domowe</h2>
        {product.measures.length > 0 ? (
          <ul className="divide-line border-line max-w-xl divide-y border-y">
            {product.measures.map((m) => (
              <li key={m.id} className="flex justify-between gap-4 py-2">
                <span>{m.name}</span>
                <span className="tabular-nums">{formatGrams(m.grams)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">Brak miar.</p>
        )}
      </div>
    </section>
  );
}

function ProductUsages({ product }: { product: ProductDetailsDto }) {
  return (
    <section aria-labelledby="product-usages">
      <h2 id="product-usages" className="mb-2 text-lg font-bold">
        Używany w przepisach
      </h2>
      {product.usages.length > 0 ? (
        <ul className="divide-line border-line max-w-xl divide-y border-y">
          {product.usages.map((usage) => (
            <li key={usage.recipeId} className="flex justify-between gap-4 py-2">
              <Link
                href={`/przepisy/${usage.recipeId}`}
                className="text-ink font-bold underline-offset-4 hover:underline"
              >
                {usage.recipeName}
              </Link>
              <span className="text-muted text-sm">{usageLabel(usage)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm">
          Nie występuje w żadnym przepisie.{" "}
          {product.status === "DRAFT" ? "Szkic nie może trafić do przepisu." : null}
        </p>
      )}
    </section>
  );
}

function usageLabel(usage: { asIngredient: boolean; asSubstitute: boolean }): string {
  if (usage.asIngredient && usage.asSubstitute) return "składnik i zamiennik";
  return usage.asIngredient ? "składnik" : "zamiennik";
}

export function ProductDetailsSkeleton() {
  return (
    <>
      <NotebookHeader
        title={<span className="sr-only">Wczytywanie produktu…</span>}
        before={<BackToProducts />}
        width="wide"
      />
      <main
        id={MAIN_CONTENT_ID}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-6"
        aria-busy="true"
      >
        <div className="bg-ink-soft rounded-control h-64 max-w-3xl animate-pulse" />
      </main>
    </>
  );
}
