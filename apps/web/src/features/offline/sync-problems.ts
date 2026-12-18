"use client";

import { useSyncExternalStore } from "react";

/**
 * Zmiany offline, których serwer nie zapisał (konflikt albo odrzucenie, ADR 011 P9), jako
 * komunikaty dla użytkownika. W `localStorage`, bo synchronizacja kończy się często przeładowaniem
 * (widok offline → zwykła strona), a komunikat ma przeżyć przejście. Tylko w przeglądarce.
 */
const KEY = "sano-offline-problems";
const CHANGE_EVENT = "sano:offline-problems";

/** Komunikat z profilem, którego zmiany dotyczy (dwa profile na jednym urządzeniu). */
interface SyncProblem {
  profileId: string;
  message: string;
}

const EMPTY: readonly SyncProblem[] = [];
let cachedRaw: string | null = null;
let cached: readonly SyncProblem[] = EMPTY;

function read(): readonly SyncProblem[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      cached = Array.isArray(parsed) ? parsed.filter(isProblem) : EMPTY;
    } catch {
      cached = EMPTY;
    }
  }
  return cached;
}

function isProblem(value: unknown): value is SyncProblem {
  const p = value as Partial<SyncProblem> | null;
  return typeof p?.profileId === "string" && typeof p.message === "string";
}

function write(problems: readonly SyncProblem[]): void {
  try {
    if (problems.length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(problems));
  } catch {
    // bez pamięci komunikat przepada; zmiana i tak jest już rozstrzygnięta przez serwer
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function addSyncProblems(profileId: string, messages: readonly string[]): void {
  if (messages.length > 0) {
    write([...read(), ...messages.map((message) => ({ profileId, message }))]);
  }
}

export function clearSyncProblems(profileId: string): void {
  write(read().filter((p) => p.profileId !== profileId));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange); // inna karta
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Komunikaty profilu. Lista jest stabilna między renderami, dopóki pamięć się nie zmieni. */
export function useSyncProblems(): readonly SyncProblem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
