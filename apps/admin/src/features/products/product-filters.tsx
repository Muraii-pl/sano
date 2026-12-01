import { buttonStyles } from "@sano/ui";
import Form from "next/form";
import Link from "next/link";
import type { ProductStatus } from "@sano/core";
import { STATUS_OPTIONS, statusParam } from "@/features/status/status";

interface ProductFiltersProps {
  query: string;
  status?: ProductStatus;
}

/**
 * Wyszukiwarka i filtr statusu jako formularz GET (`next/form`): stan jest w adresie
 * (`?szukaj=&status=`), więc działa bez JS, a z JS nawiguje po stronie klienta.
 */
export function ProductFilters({ query, status }: ProductFiltersProps) {
  const filtered = query !== "" || status !== undefined;
  return (
    <Form action="/produkty" className="flex flex-wrap items-end gap-3" role="search">
      <label className="flex flex-col gap-1 text-sm font-bold">
        Szukaj w nazwie
        <input
          type="search"
          name="szukaj"
          defaultValue={query}
          // Klucz z wartością: po nawigacji (np. „Wyczyść”) pole pokazuje stan z adresu.
          key={`q-${query}`}
          maxLength={100}
          autoComplete="off"
          className="border-line bg-sheet rounded-control min-h-9 w-64 border px-3 font-normal"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        Status
        <select
          name="status"
          defaultValue={status ? statusParam(status) : ""}
          key={`s-${status ?? ""}`}
          className="border-line bg-sheet rounded-control min-h-9 border px-2 font-normal"
        >
          <option value="">Wszystkie</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.param} value={option.param}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className={buttonStyles({ variant: "secondary", size: "sm" })}>
        Filtruj
      </button>
      {filtered ? (
        <Link href="/produkty" className={buttonStyles({ variant: "quiet", size: "sm" })}>
          Wyczyść
        </Link>
      ) : null}
    </Form>
  );
}
