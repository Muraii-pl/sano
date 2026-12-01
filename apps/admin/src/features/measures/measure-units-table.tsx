import { MEASURE_NAME_MAX_LENGTH } from "@sano/core";
import { getAdminCore } from "@sano/core/admin";
import { connection } from "next/server";
import { MeasureUnitsEditor } from "./measure-units-editor";

/** Słownik miar: dodawanie i lista z liczbą produktów. Czytany przy każdym żądaniu. */
export async function MeasureUnitsTable() {
  await connection();
  const units = await getAdminCore().catalog.measureUnits.list.execute();
  return <MeasureUnitsEditor units={units} maxLength={MEASURE_NAME_MAX_LENGTH} />;
}
