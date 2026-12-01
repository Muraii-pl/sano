import { type ProductStatus } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { formatGrams, formatKcal, formatMacroPrecise } from "@sano/core/format";
import Link from "next/link";
import { connection } from "next/server";
import { StatusBadge } from "@/features/status/status-badge";

interface ProductTableProps {
  query: string;
  status?: ProductStatus;
}

/** Tabela produktów z filtrem z adresu. Czytana przy każdym żądaniu (`connection()`). */
export async function ProductTable({ query, status }: ProductTableProps) {
  await connection();
  const products = await getAdminCore().catalog.products.list.execute({ query, status });
  const filtered = query !== "" || status !== undefined;

  if (products.length === 0) {
    return (
      <p className="text-muted">
        {filtered ? "Żaden produkt nie pasuje do filtrów." : "Nie ma jeszcze produktów."}
      </p>
    );
  }

  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="text-muted mb-2 text-left">
        {filtered
          ? `Pasujące produkty: ${products.length}`
          : `Wszystkie produkty: ${products.length}`}
        . Wartości odżywcze na 100 g.
      </caption>
      <thead className="border-graphite text-muted border-b-2">
        <tr>
          <th scope="col" className="py-2 pr-4 font-bold">
            Nazwa
          </th>
          <th scope="col" className="py-2 pr-4 font-bold">
            Status
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Kalorie
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Białko
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Tłuszcze
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-bold">
            Węglowodany
          </th>
          <th scope="col" className="py-2 pr-4 font-bold">
            Miary
          </th>
          <th scope="col" className="py-2 text-right font-bold">
            Przepisy
          </th>
        </tr>
      </thead>
      <tbody className="divide-line divide-y">
        {products.map((product) => {
          const n = product.nutritionPer100g;
          return (
            <tr key={product.id} className="hover:bg-ink-soft">
              <th scope="row" className="py-2 pr-4 font-bold">
                <Link
                  href={`/produkty/${product.id}`}
                  className="text-ink underline-offset-4 hover:underline"
                >
                  {product.name}
                </Link>
              </th>
              <td className="py-2 pr-4">
                <StatusBadge status={product.status} />
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatKcal(n.kcal)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatMacroPrecise(n.protein)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatMacroPrecise(n.fat)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatMacroPrecise(n.carbs)}</td>
              <td className="text-muted py-2 pr-4">
                {product.measures.length > 0
                  ? product.measures.map((m) => `${m.name} ${formatGrams(m.grams)}`).join(", ")
                  : "brak"}
              </td>
              <td className="py-2 text-right tabular-nums">{product.usageCount}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ProductTableSkeleton() {
  return (
    <div className="flex flex-col gap-2" role="status" aria-busy="true">
      <span className="sr-only">Wczytywanie produktów…</span>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="bg-ink-soft rounded-control h-8 animate-pulse" />
      ))}
    </div>
  );
}
