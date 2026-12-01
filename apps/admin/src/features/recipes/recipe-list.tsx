import { getAdminCore } from "@sano/core/admin";
import { connection } from "next/server";
import { parseStatusParam } from "@/features/status/status";
import { RecipeFilters } from "./recipe-filters";
import { RecipeTable } from "./recipe-table";

type SearchParams = Record<string, string | string[] | undefined>;

function first(param: string | string[] | undefined): string | undefined {
  return Array.isArray(param) ? param[0] : param;
}

/**
 * Lista przepisów z filtrami z adresu. Grupa spoza słownika (np. usunięta, ręcznie wpisany adres)
 * = brak filtra, jak nieznany status: zły adres nie może dawać błędu strony.
 */
export async function RecipeList({ params }: { params: SearchParams }) {
  await connection();
  const groups = await getAdminCore().recipeGroups.list.execute();
  const query = (first(params.szukaj) ?? "").trim().slice(0, 100);
  const status = parseStatusParam(params.status);
  const rawGroup = first(params.grupa);
  const groupId = groups.some((g) => g.id === rawGroup) ? rawGroup : undefined;
  return (
    <>
      {params.usunieto === "1" ? (
        <p role="status" className="border-ink border-l-4 py-1 pl-3 font-bold">
          Usunięto szkic przepisu.
        </p>
      ) : null}
      <RecipeFilters query={query} status={status} groupId={groupId} groups={groups} />
      <RecipeTable query={query} status={status} groupId={groupId} />
    </>
  );
}
