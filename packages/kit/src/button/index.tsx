"use client";
import { cx } from "@outcraft/kit-core";
import { forwardRef } from "react";
import { Spinner } from "../_shared/icons";
import "../base.css";
import "../_shared/shared.css";
import "./style.css";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "accent" | "danger";
  size?: "sm" | "md" | "lg";
  /** Shows a spinner, keeps the button's width and blocks clicks. */
  loading?: boolean;
  /** Square button for a single icon; give it an aria-label. */
  iconOnly?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading = false, iconOnly = false, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx("oc-button oc-focus", className)}
      data-variant={variant}
      data-size={size}
      data-icon-only={iconOnly || undefined}
      data-loading={loading || undefined}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      {...rest}
      onClick={loading ? e => e.preventDefault() : rest.onClick}
    >
      <span className="oc-button__content">{children}</span>
      {loading && <Spinner className="oc-button__spinner" />}
    </button>
  );
});
export default Button;
