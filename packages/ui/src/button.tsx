import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "quiet";
export type ButtonSize = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-body font-bold " +
  "transition-colors disabled:pointer-events-none disabled:opacity-40 " +
  "aria-disabled:pointer-events-none aria-disabled:opacity-40";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-paper hover:bg-ink-strong",
  secondary: "border border-ink bg-sheet text-ink hover:bg-ink-soft",
  quiet: "text-ink hover:bg-ink-soft",
};

const sizes: Record<ButtonSize, string> = {
  md: "min-h-11 px-4 text-base", // 44px: wygodny cel dotyku na telefonie
  sm: "min-h-9 px-3 text-sm",
};

/**
 * Klasy przycisku. Używaj też dla linków wyglądających jak przycisk (np. `<Link>` z next/link),
 * żeby wygląd był jeden niezależnie od elementu.
 *
 * Wyłączony link: nie renderuj `<Link href>` z `aria-disabled` (klawiatura nadal go aktywuje),
 * tylko `<span aria-disabled="true">` z tymi samymi klasami.
 */
export function buttonStyles({
  variant = "primary",
  size = "md",
  className = "",
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${className}`.trim();
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonStyles({ variant, size, className })} {...props} />;
}
