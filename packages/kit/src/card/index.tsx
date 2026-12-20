import { cx } from "@outcraft/kit-core";
import "../base.css";
import "./style.css";

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  /** "raised" floats on a shadow; "outline" sits on a hairline; "sunken" recesses into the page. */
  variant?: "raised" | "outline" | "sunken";
  /** Lifts on hover and presses on click; use when the whole card is one link or button. */
  interactive?: boolean;
  as?: "div" | "article" | "section" | "a" | "li";
  href?: string;
}

/** A surface for grouping content. Compose with CardHeader, CardBody and CardFooter. */
export function Card({ variant = "outline", interactive, as: As = "div", className, ...rest }: CardProps) {
  const Tag = As as "div";
  return <Tag className={cx("oc-card", interactive && "oc-focus", className)} data-variant={variant} data-interactive={interactive || undefined} {...rest} />;
}
export const CardHeader = ({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) => (
  <div className={cx("oc-card__header", className)}>
    <div><h3 className="oc-card__title">{title}</h3>{description && <p className="oc-card__desc">{description}</p>}</div>
    {action}
  </div>
);
export const CardBody = ({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) => <div className={cx("oc-card__body", className)} {...rest} />;
export const CardFooter = ({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) => <div className={cx("oc-card__footer", className)} {...rest} />;
export default Card;
