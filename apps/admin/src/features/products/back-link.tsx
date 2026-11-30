import Link from "next/link";

export function BackToProducts() {
  return (
    <Link
      href="/produkty"
      className="text-ink -ml-1 inline-flex min-h-9 items-center gap-1 self-start px-1 text-sm font-bold underline-offset-4 hover:underline"
    >
      <span aria-hidden="true">←</span>
      Produkty
    </Link>
  );
}
