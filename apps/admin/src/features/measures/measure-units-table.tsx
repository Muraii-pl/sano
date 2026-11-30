import { getCore, MEASURE_NAME_MAX_LENGTH } from "@sano/core";
import { connection } from "next/server";
import { MeasureUnitsEditor } from "./measure-units-editor";

/** Słownik miar: dodawanie i lista z liczbą produktów. Czytany przy każdym żądaniu. */
export async function MeasureUnitsTable() {
  await connection();
  const units = await getCore().listMeasureUnits.execute();
  return <MeasureUnitsEditor units={units} maxLength={MEASURE_NAME_MAX_LENGTH} />;
}
