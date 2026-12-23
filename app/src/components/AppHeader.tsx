import type { ReactNode } from "react";
import { m } from "motion/react";
import { easeExpo } from "../lib/motion";
import { FoodCartAccent } from "./FoodCartAccent";

type AppHeaderProps = {
  title?: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  sticky?: boolean;
  illustration?: "shop" | "kitchen" | "delivery";
};

/** Navy "awning" top bar shared by every shell. Cream ink on navy (AA). */
export function AppHeader({ title, subtitle, leading, actions, children, sticky, illustration }: AppHeaderProps) {
  return (
    <m.header
      className={`appbar${sticky ? " appbar--sticky" : ""}${illustration ? ` appbar--illustrated appbar--${illustration}` : ""}`}
      initial={{ y: -4, opacity: 0.88 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.24, ease: easeExpo }}
    >
      <div className="appbar__row">
        {leading && <div className="appbar__leading">{leading}</div>}
        {(title || subtitle) && (
          <div className="appbar__titles">
            {title && <h1 className="appbar__title serif">{title}</h1>}
            {subtitle && <p className="appbar__subtitle">{subtitle}</p>}
          </div>
        )}
        {actions && <div className="appbar__actions">{actions}</div>}
      </div>
      {children && <div className="appbar__extra">{children}</div>}
      {illustration && <FoodCartAccent />}
    </m.header>
  );
}
