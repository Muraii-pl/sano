import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/**
 * Ikony aplikacji z plików `src/app/icon.svg` web i admina (ADR 009).
 *   pnpm pwa:icons   (z roota repo)
 * Wynik commitujemy (build nie generuje ikon). Web (PWA):
 * - `public/icons/icon-192.png`, `icon-512.png`: ikony z manifestu (`app/manifest.ts`), cele „any”
 *   i „maskable” (ten sam plik: pełne tło, znak w strefie 80%, którą Android zostawia po przycięciu do koła);
 * - `app/apple-icon.png` (180 px): ikona ekranu początkowego iOS, bez przezroczystości;
 * - `app/favicon.ico` (16, 32, 48 px): ikona karty dla przeglądarek bez obsługi SVG.
 * Admin (bez PWA): tylko `app/favicon.ico`.
 * `app/icon.svg` i pliki ikon w `app/` Next dodaje do `<head>` sam (konwencja plików metadanych).
 * Skrypt leży w `apps/web`, bo stąd rozwiązuje się `sharp` (devDependency web).
 */
type App = "web" | "admin";

const appDir = (app: App) => path.resolve(import.meta.dirname, "../..", app);
const iconsDir = path.join(appDir("web"), "public/icons");

/** Tło pod przezroczystymi miejscami: `THEME_COLOR` z `@sano/ui` (token `--color-paper`). */
const PAPER = "#fbfcfd";

function png(app: App, size: number, { rgba = false } = {}): Promise<Buffer> {
  const source = path.join(appDir(app), "src/app/icon.svg");
  // density 288 dpi (4 × 72): SVG 512 jednostek renderuje się do 2048 px, a `resize` go zmniejsza.
  // Nadpróbkowanie daje gładkie krawędzie także w 16 px.
  const image = sharp(source, { density: 288 }).resize(size, size).flatten({ background: PAPER }); // bez przezroczystości (wymóg ikony iOS)
  // PNG w pliku ICO musi mieć kanał alfa (RGBA), inaczej dekoder ICO (także w Next) go odrzuca.
  return (rgba ? image.ensureAlpha() : image).png().toBuffer();
}

/** Plik ICO z obrazami PNG w środku (format obsługiwany od Windows Vista i przez wszystkie przeglądarki). */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // zarezerwowane
  header.writeUInt16LE(1, 2); // typ: ikona
  header.writeUInt16LE(images.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // szerokość (0 = 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // wysokość
    entry.writeUInt8(0, 2); // liczba kolorów palety (brak)
    entry.writeUInt8(0, 3); // zarezerwowane
    entry.writeUInt16LE(1, 4); // płaszczyzny
    entry.writeUInt16LE(32, 6); // bity na piksel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

async function favicon(app: App): Promise<Buffer> {
  const images = await Promise.all(
    [16, 32, 48].map(async (size) => ({ size, data: await png(app, size, { rgba: true }) })),
  );
  return ico(images);
}

const outputs: [file: string, render: () => Promise<Buffer>][] = [
  [path.join(iconsDir, "icon-192.png"), () => png("web", 192)],
  [path.join(iconsDir, "icon-512.png"), () => png("web", 512)],
  [path.join(appDir("web"), "src/app/apple-icon.png"), () => png("web", 180)],
  [path.join(appDir("web"), "src/app/favicon.ico"), () => favicon("web")],
  [path.join(appDir("admin"), "src/app/favicon.ico"), () => favicon("admin")],
];

await mkdir(iconsDir, { recursive: true });
await Promise.all(outputs.map(async ([file, render]) => writeFile(file, await render())));
console.log("Ikony zapisane: apps/web/public/icons, apps/web/src/app, apps/admin/src/app.");
