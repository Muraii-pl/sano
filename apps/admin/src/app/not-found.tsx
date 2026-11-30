import { MAIN_CONTENT_ID, NotebookHeader, buttonStyles } from "@sano/ui";
import Link from "next/link";

/** 404 panelu: zły adres albo usunięty / nieistniejący produkt (`notFound()`). */
export default function AdminNotFound() {
  return (
    <>
      <NotebookHeader title="Nie ma takiej strony" width="wide" />
      <main id={MAIN_CONTENT_ID} className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <p className="mb-6">Szukana pozycja mogła zostać usunięta albo link jest niepełny.</p>
        <Link href="/produkty" className={buttonStyles({ variant: "secondary" })}>
          Wróć do produktów
        </Link>
      </main>
    </>
  );
}
