import { cx } from "@outcraft/kit-core";
import "../base.css";
import "./style.css";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  variant?: "soft" | "solid" | "outline";
  /** A small status dot; "live" pulses. */
  dot?: boolean | "live";
}

/** Compact status or count label. */
export function Badge({ tone = "neutral", variant = "soft", dot, className, children, ...rest }: BadgeProps) {
  return (
    <span className={cx("oc-badge", className)} data-tone={tone} data-variant={variant} {...rest}>
      {dot && <span className="oc-badge__dot" data-live={dot === "live" || undefined} aria-hidden="true" />}
      {children}
    </span>
  );
}
export default Badge;
