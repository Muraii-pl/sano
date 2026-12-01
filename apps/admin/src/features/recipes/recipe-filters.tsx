import { buttonStyles } from "@sano/ui";
import Form from "next/form";
import Link from "next/link";
import type { RecipeStatus } from "@sano/core";
import { STATUS_OPTIONS, statusParam } from "@/features/status/status";

interface RecipeFiltersProps {
  query: string;
  status?: RecipeStatus;
  groupId?: string;
  groups: readonly { id: string; name: string }[];
}

const FIELD = "border-line bg-sheet rounded-control min-h-9 border font-normal";

/**
 * Wyszukiwarka, filtr statusu i grupy jako formularz GET (`next/form`), jak przy produktach:
 * stan jest w adresie (`/?szukaj=&status=&grupa=`), więc działa bez JS.
 */
export function RecipeFilters({ query, status, groupId, groups }: RecipeFiltersProps) {
  const filtered = query !== "" || status !== undefined || groupId !== undefined;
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
      <label className="flex flex-col gap-1 text-sm font-bold">
        Status
        <select
          name="status"
          defaultValue={status ? statusParam(status) : ""}
          key={`s-${status ?? ""}`}
          className={`${FIELD} px-2`}
        >
          <option value="">Wszystkie</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.param} value={option.param}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-bold">
        Grupa
        <select
          name="grupa"
          defaultValue={groupId ?? ""}
          key={`g-${groupId ?? ""}`}
          className={`${FIELD} max-w-64 px-2`}
        >
          <option value="">Wszystkie</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>
      </label>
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
