import Link from "next/link";

/** Link powrotu nad tytułem strony (np. „← Produkty”). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="text-ink -ml-1 inline-flex min-h-9 items-center gap-1 self-start px-1 text-sm font-bold underline-offset-4 hover:underline"
    >
      <span aria-hidden="true">←</span>
      {label}
    </Link>
  );
}
