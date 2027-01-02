import type { ButtonHTMLAttributes } from "react";

type Variant =
  "raised" | "primary" | "pill" | "pill-accent" | "pill-danger" | "pill-muted";

const VARIANTS: Record<Variant, string> = {
  raised: "grid place-items-center rounded-2xl shadow-nm-sm nm-press",
  primary: "btn-primary rounded-2xl font-semibold",
  pill: "rounded-full shadow-nm-sm nm-press",
  "pill-accent": "rounded-full font-semibold text-accent shadow-nm-sm nm-press",
  "pill-danger": "rounded-full font-semibold text-danger shadow-nm-sm nm-press",
  "pill-muted": "rounded-full text-ink3 shadow-nm-sm nm-press",
};

/** Neumorphic button. `variant` sets the surface; size and spacing come from className. */
export function NeuButton({
  variant = "raised",
  className = "",
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`${VARIANTS[variant]} disabled:opacity-40 ${className}`}
      {...rest}
    />
  );
}
