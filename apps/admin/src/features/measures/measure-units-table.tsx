import { getCore, MEASURE_NAME_MAX_LENGTH } from "@sano/core";
import { connection } from "next/server";
import { AddMeasureUnitForm, MeasureUnitRow } from "./measure-unit-forms";

/** Słownik miar: dodawanie i lista z liczbą produktów. Czytany przy każdym żądaniu. */
export async function MeasureUnitsTable() {
  await connection();
  const units = await getCore().listMeasureUnits.execute();
  return (
    <>
      <AddMeasureUnitForm maxLength={MEASURE_NAME_MAX_LENGTH} />
      {units.length === 0 ? (
        <p className="text-muted">Słownik jest pusty.</p>
      ) : (
        <table className="w-full max-w-2xl border-collapse text-left text-sm">
          <caption className="text-muted mb-2 text-left">
            Miary w słowniku: {units.length}. Zmiana nazwy działa od razu we wszystkich produktach i
            przepisach.
          </caption>
          <thead className="border-graphite text-muted border-b-2">
            <tr>
              <th scope="col" className="py-2 pr-4 font-bold">
                Nazwa
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-bold">
                Produkty
              </th>
              <th scope="col" className="py-2 text-right font-bold">
                <span className="sr-only">Akcje</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-line divide-y">
            {units.map((unit) => (
              // Klucz z nazwą: po zmianie nazwy (refresh) wiersz startuje od stanu z bazy.
              <MeasureUnitRow
                key={`${unit.id}-${unit.name}-${unit.productCount}`}
                unit={unit}
                maxLength={MEASURE_NAME_MAX_LENGTH}
              />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
