import type { ProductStatus } from "@sano/core";
import { STATUS_LABELS } from "./product-status";

const STYLES: Record<ProductStatus, string> = {
  // Szkic: przerywana ramka, „jeszcze nie gotowe”.
  DRAFT: "border border-dashed border-graphite text-graphite",
  PUBLISHED: "bg-ink-soft text-ink",
  ARCHIVED: "border border-line text-muted",
};

export function StatusBadge({ status }: { status: ProductStatus }) {
  return (
    <span
      className={`rounded-control inline-block px-2 py-0.5 text-xs font-bold whitespace-nowrap ${STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
