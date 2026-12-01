import type { HTMLAttributes } from "astro/types";
import type { ButtonAsButtonProps } from "../button/types";

export type DrawerSide = "top" | "right" | "bottom" | "left";
export type DrawerChangeReason =
  "trigger" | "close" | "escape" | "outside" | "programmatic";

export interface DrawerRootProps extends HTMLAttributes<"div"> {
  open?: boolean;
  defaultOpen?: boolean;
  modal?: boolean;
  side?: DrawerSide;
  disablePointerDismissal?: boolean;
}
export interface DrawerTriggerProps extends HTMLAttributes<"button"> {
  for?: string;
}
export type DrawerPortalProps = HTMLAttributes<"div">;
export type DrawerBackdropProps = HTMLAttributes<"div">;
export type DrawerPositionerProps = Omit<
  HTMLAttributes<"dialog">,
  "open" | "role"
>;
export type DrawerContentProps = HTMLAttributes<"div"> & {
  /** CSS selector for an explicit initial focus destination when opened. */
  initialFocus?: string;
  /** CSS selector for an explicit focus-restoration destination when closed. */
  finalFocus?: string;
};
export interface DrawerTitleProps extends HTMLAttributes<"h2"> {
  as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
}
export interface DrawerDescriptionProps extends HTMLAttributes<"p"> {
  as?: "p" | "div";
}
export type DrawerCloseProps = Omit<ButtonAsButtonProps, "as" | "nativeButton">;

export interface DrawerOpenChangeDetail {
  open: boolean;
  reason: DrawerChangeReason;
}
export type DrawerOpenChangeEvent = CustomEvent<DrawerOpenChangeDetail>;

export interface OrmoDrawerElement extends HTMLElement {
  open: boolean;
  show(): void;
  hide(): void;
  toggle(force?: boolean): void;
}

declare global {
  interface HTMLElementTagNameMap {
    "ormo-drawer": OrmoDrawerElement;
  }
  interface GlobalEventHandlersEventMap {
    "ormo:drawer-open-change": DrawerOpenChangeEvent;
  }
}
