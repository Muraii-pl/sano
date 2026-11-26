import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";

/**
 * Plik definicji fontów (wzorzec z dokumentacji next/font): jedno wywołanie na font,
 * importowane przez web i admin. Nazwy zmiennych CSS odpowiadają tokenom
 * `--font-display` i `--font-body` z theme.css.
 */

/** Nagłówki: charakterny grotesk z osią szerokości. */
const display = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  variable: "--font-bricolage",
  display: "swap",
});

/** Treść i liczby: krój projektowany pod czytelność (czytanie gramatur z odległości). */
const body = Atkinson_Hyperlegible_Next({
  subsets: ["latin", "latin-ext"],
  variable: "--font-atkinson",
  display: "swap",
});

/** Klasy do nałożenia na `<html>`: udostępniają zmienne fontów w całym dokumencie. */
export const fontVariables = `${display.variable} ${body.variable}`;
