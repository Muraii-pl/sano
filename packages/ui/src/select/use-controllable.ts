"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** Woła `onReset`, gdy formularz zawierający `ref` zostanie zresetowany (`form.reset()`). */
export function useFormReset(ref: RefObject<HTMLElement | null>, onReset: () => void) {
  const latest = useRef(onReset);
  useEffect(() => {
    latest.current = onReset;
  });
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const handler = () => latest.current();
    form.addEventListener("reset", handler);
    return () => form.removeEventListener("reset", handler);
  }, [ref]);
}

/**
 * Wartość kontrolowana (`value` + `onChange`) albo własna (`defaultValue`), jak w polach natywnych.
 * Tryb ustala się przy pierwszym renderze (`value !== undefined` = kontrolowany) i potem się nie
 * zmienia; przejście między trybami daje ostrzeżenie w konsoli, jak w natywnych polach Reacta.
 */
export function useControllable<T>(
  value: T | undefined,
  defaultValue: T,
  onChange: ((next: T) => void) | undefined,
): [T, (next: T) => void, (next: T) => void] {
  const [own, setOwn] = useState(defaultValue);
  const [controlled] = useState(value !== undefined);
  const current = controlled ? (value ?? defaultValue) : own;

  const switched = controlled !== (value !== undefined);
  useEffect(() => {
    if (switched) {
      console.warn(
        "@sano/ui/select: pole zmieniło tryb (kontrolowany ↔ niekontrolowany). " +
          "Podawaj `value` przez cały czas albo wcale.",
      );
    }
  }, [switched]);

  const set = useCallback(
    (next: T) => {
      if (!controlled) setOwn(next);
      onChange?.(next);
    },
    [controlled, onChange],
  );

  // Reset formularza (np. React 19 po akcji z `<form action>`) przywraca wartość domyślną
  // bez wołania `onChange`, tak jak robi to natywne pole.
  const reset = useCallback(
    (next: T) => {
      if (!controlled) setOwn(next);
    },
    [controlled],
  );

  return [current, set, reset];
}
