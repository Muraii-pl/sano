"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";

/** Atrybut pola, które przy tej wysyłce okazało się puste (stawia go komponent, gdy `missing`). */
export const REQUIRED_MISSING_ATTR = "data-required-missing";

/** Wysyłki zatrzymane przez puste pole wymagane. */
const blockedSubmits = new WeakSet<Event>();
/** Wysyłki, w których fokus już przeniesiono: robi to tylko pierwszy nasłuch. */
const focusedSubmits = new WeakSet<Event>();

interface RequiredArgs {
  required: boolean | undefined;
  disabled: boolean | undefined;
  /** Pole nie ma wartości (brak wyboru albo wybrany placeholder). */
  isEmpty: boolean;
}

/**
 * Pole wymagane z komunikatem dla użytkownika. Ukryty `<input>` nie podlega walidacji
 * przeglądarki (a formularze mają `noValidate`), więc pole samo sprawdza się przy wysyłce:
 * puste zatrzymuje wysyłkę i pokazuje komunikat, a fokus dostaje pierwsze puste pole w dokumencie.
 *
 * Dwa nasłuchy na samym formularzu, bez timerów. W fazie celu przeglądarka woła najpierw
 * nasłuchy z `capture`, potem zwykłe (DOM, od 2021 we wszystkich przeglądarkach):
 * 1. `capture` (każde pole): puste pole robi `preventDefault`, oznacza wysyłkę jako zatrzymaną
 *    i od razu renderuje komunikat (`flushSync`), więc ma już `aria-invalid`,
 *    `aria-describedby` i `data-required-missing`.
 * 2. zwykły (każde pole): przy zatrzymanej wysyłce `stopPropagation`, a pierwszy z nich daje
 *    fokus `form.querySelector("[data-required-missing]")`, czyli pierwszemu pustemu polu
 *    w kolejności dokumentu. Czytnik ogłasza pole razem z błędem.
 *    `stopPropagation` dopiero tu: wywołane w fazie `capture` na celu pominęłoby też zwykłe
 *    nasłuchy na tym samym elemencie.
 *
 * React obsługuje `onSubmit` i `<form action>` w fazie bąbelkowania na korzeniu aplikacji, więc
 * `stopPropagation` zatrzymuje `submitWithoutReset` i akcję. Nie zatrzymuje `onSubmitCapture`
 * (faza przechwytywania na korzeniu jest wcześniej) ani `form.submit()` (bez zdarzenia). Wysyłka
 * przed hydratacją idzie bez tej kontroli (nasłuch powstaje w efekcie): źródłem prawdy jest
 * walidacja w Server Action.
 *
 * Zwraca `true`, gdy trzeba pokazać komunikat: była próba wysyłki, a pole nadal jest puste.
 * Jak CSS `:user-invalid`: po pierwszej nieudanej wysyłce komunikat wraca od razu, gdy pole
 * znów zostanie opróżnione, bez kolejnej wysyłki. Znika po wyborze i po `form.reset()`.
 */
export function useRequired(
  rootRef: RefObject<HTMLElement | null>,
  { required, disabled, isEmpty }: RequiredArgs,
): boolean {
  const [attempted, setAttempted] = useState(false);
  const latest = useRef({ required, disabled, isEmpty });
  // Layout effect: wysyłka tuż po wyborze (zanim przeglądarka odmaluje) czyta już nową wartość.
  useLayoutEffect(() => {
    latest.current = { required, disabled, isEmpty };
  });

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    const validate = (event: SubmitEvent) => {
      const field = latest.current;
      // Zablokowane pole, jak natywne, nie podlega walidacji.
      if (!field.required || field.disabled || !field.isEmpty) return;
      event.preventDefault();
      blockedSubmits.add(event);
      flushSync(() => setAttempted(true));
    };
    const focusFirstMissing = (event: SubmitEvent) => {
      if (!blockedSubmits.has(event)) return;
      event.stopPropagation();
      if (focusedSubmits.has(event)) return;
      const first = form.querySelector<HTMLElement>(`[${REQUIRED_MISSING_ATTR}]`);
      if (!first) return;
      focusedSubmits.add(event);
      first.focus();
    };
    const onReset = () => setAttempted(false);
    form.addEventListener("submit", validate, true);
    form.addEventListener("submit", focusFirstMissing);
    form.addEventListener("reset", onReset);
    return () => {
      form.removeEventListener("submit", validate, true);
      form.removeEventListener("submit", focusFirstMissing);
      form.removeEventListener("reset", onReset);
    };
  }, [rootRef]);

  return attempted && Boolean(required) && !disabled && isEmpty;
}
