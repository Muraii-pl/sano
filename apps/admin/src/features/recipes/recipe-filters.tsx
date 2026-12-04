import { buttonStyles } from "@sano/ui";
import { Select } from "@sano/ui/select";
import Form from "next/form";
import Link from "next/link";
import type { RecipeStatus } from "@sano/core";
import { STATUS_SELECT_OPTIONS, statusParam } from "@/features/status/status";

interface RecipeFiltersProps {
  query: string;
  status?: RecipeStatus;
  groupId?: string;
  groups: readonly { id: string; name: string }[];
}

const FIELD = "border-line bg-sheet rounded-control min-h-9 border font-normal";

/**
 * Wyszukiwarka, filtr statusu i grupy jako formularz GET (`next/form`), jak przy produktach:
 * stan jest w adresie (`/?szukaj=&status=&grupa=`). Wysyłka tylko przyciskiem „Filtruj” (decyzja
 * 2026-12-03). Listy (`Select`) rozwijają się dopiero po hydratacji; przed nią formularz wysyła
 * wartości z adresu (admin to narzędzie desktopowe z JS).
 */
export function RecipeFilters({ query, status, groupId, groups }: RecipeFiltersProps) {
  const filtered = query !== "" || status !== undefined || groupId !== undefined;
  const groupOptions = groups.map((group) => ({ value: group.id, label: group.name }));
  return (
    <Form action="/" className="flex flex-wrap items-end gap-3" role="search">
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
          className={`${FIELD} w-64 px-3`}
        />
      </label>
      <Select
        // Id z przedrostkiem strony: Next trzyma ukrytą poprzednią stronę w DOM (`<Activity>`),
        // a te same id na `/` i `/produkty` wiązałyby etykietę z ukrytym polem.
        id="recipe-filter-status"
        name="status"
        label="Status"
        placeholder="Wszystkie"
        options={STATUS_SELECT_OPTIONS}
        defaultValue={status ? statusParam(status) : ""}
        // Klucz z wartością: po nawigacji (np. „Wyczyść”) pole pokazuje stan z adresu.
        key={`s-${status ?? ""}`}
        className="w-44"
      />
      <Select
        id="recipe-filter-group"
        name="grupa"
        label="Grupa"
        placeholder="Wszystkie"
        options={groupOptions}
        defaultValue={groupId ?? ""}
        key={`g-${groupId ?? ""}`}
        className="w-56"
      />
      <button type="submit" className={buttonStyles({ variant: "secondary", size: "sm" })}>
        Filtruj
      </button>
      {filtered ? (
        <Link href="/" className={buttonStyles({ variant: "quiet", size: "sm" })}>
          Wyczyść
        </Link>
      ) : null}
    </Form>
  );
}
