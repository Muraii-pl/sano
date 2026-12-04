import { buttonStyles } from "@sano/ui";
import { Select } from "@sano/ui/select";
import Form from "next/form";
import Link from "next/link";
import type { ProductStatus } from "@sano/core";
import { STATUS_SELECT_OPTIONS, statusParam } from "@/features/status/status";

interface ProductFiltersProps {
  query: string;
  status?: ProductStatus;
}

/**
 * Wyszukiwarka i filtr statusu jako formularz GET (`next/form`): stan jest w adresie
 * (`?szukaj=&status=`), a z JS nawiguje po stronie klienta. Wysyłka tylko przyciskiem „Filtruj”
 * (decyzja 2026-12-03). Lista statusu (`Select`) rozwija się dopiero po hydratacji; przed nią
 * formularz wysyła wartość z adresu (admin to narzędzie desktopowe z JS).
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
      <Select
        id="product-filter-status"
        name="status"
        label="Status"
        placeholder="Wszystkie"
        options={STATUS_SELECT_OPTIONS}
        defaultValue={status ? statusParam(status) : ""}
        // Klucz z wartością: po nawigacji (np. „Wyczyść”) pole pokazuje stan z adresu.
        key={`s-${status ?? ""}`}
        className="w-44"
      />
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
