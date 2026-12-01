"use client";

import type { AppSettingsDto } from "@sano/core";
import { formatKcal } from "@sano/core/format";
import { Button } from "@sano/ui";
import { useActionState, useState } from "react";
import { fieldError, IDLE } from "@/features/forms/form-state";
import { submitWithoutReset } from "@/features/forms/submit-without-reset";
import { TextField } from "@/features/forms/text-field";
import { updateSettingsAction } from "./actions";

/** Formularz ustawień aplikacji. Pola kontrolowane, żeby po błędzie wpisana wartość została. */
export function SettingsForm({
  settings,
  minKcalDifference,
  minSubstituteKcalDifference,
}: {
  settings: AppSettingsDto;
  /** Stała z domeny: różnice poniżej niej nie dają ostrzeżenia. */
  minKcalDifference: number;
  /** Stała z domeny: różnice kcal zamiennika poniżej niej nie dają ostrzeżenia. */
  minSubstituteKcalDifference: number;
}) {
  const [state, formAction, pending] = useActionState(updateSettingsAction, IDLE);
  const [tolerance, setTolerance] = useState(String(settings.productKcalTolerancePercent));
  const [substituteTolerance, setSubstituteTolerance] = useState(
    String(settings.substituteKcalTolerancePercent),
  );

  return (
    <form
      action={formAction}
      onSubmit={submitWithoutReset(formAction)}
      noValidate
      className="flex max-w-xl flex-col gap-6"
    >
      {state.status === "error" ? (
        <p role="alert" className="border-margin text-margin border-l-4 py-1 pl-3 font-bold">
          {state.error}
        </p>
      ) : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-bold">Produkty</legend>
        <TextField
          id="product-kcal-tolerance"
          name="productKcalTolerancePercent"
          label="Próg ostrzeżenia o kaloriach"
          suffix="%"
          inputMode="numeric"
          autoComplete="off"
          value={tolerance}
          onChange={(e) => setTolerance(e.target.value)}
          error={fieldError(state, "productKcalTolerancePercent")}
          hint={
            <>
              Produkt dostaje ostrzeżenie, gdy wpisane kalorie różnią się od wyliczonych z makro (4
              kcal/g białka i węglowodanów, 9 kcal/g tłuszczu) o więcej niż ten procent. Różnice
              poniżej {formatKcal(minKcalDifference)} pomijamy. Liczba całkowita od 0 do 100.
            </>
          }
          inputClassName="w-24"
          className="max-w-xl"
        />
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-bold">Przepisy</legend>
        <TextField
          id="substitute-kcal-tolerance"
          name="substituteKcalTolerancePercent"
          label="Próg ostrzeżenia o kaloriach zamiennika"
          suffix="%"
          inputMode="numeric"
          autoComplete="off"
          value={substituteTolerance}
          onChange={(e) => setSubstituteTolerance(e.target.value)}
          error={fieldError(state, "substituteKcalTolerancePercent")}
          hint={
            <>
              Zamiennik w formularzu przepisu dostaje ostrzeżenie, gdy jego kalorie (dla jego
              gramów) różnią się od kalorii składnika o więcej niż ten procent. Różnice poniżej{" "}
              {formatKcal(minSubstituteKcalDifference)} pomijamy. Liczba całkowita od 0 do 100.
            </>
          }
          inputClassName="w-24"
          className="max-w-xl"
        />
      </fieldset>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Zapisywanie…" : "Zapisz ustawienia"}
        </Button>
        <p role="status" className="text-sm font-bold">
          {state.status === "saved" && !pending ? state.message : ""}
        </p>
      </div>
    </form>
  );
}
