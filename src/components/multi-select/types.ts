import type { HTMLAttributes } from "astro/types";

export type MultiSelectSide = "top" | "right" | "bottom" | "left";
export type MultiSelectAlign = "start" | "center" | "end";
export type MultiSelectPositioning = "css-anchor" | "floating";
export type MultiSelectValueFormat = "list" | "count";
export type MultiSelectChangeReason = "item" | "clear" | "programmatic";
export type MultiSelectOpenChangeReason =
  "trigger" | "escape" | "outside" | "tab" | "programmatic";

interface MultiSelectRootBaseProps {
  id?: string;
  name?: string;
  form?: string;
  defaultValue?: string[];
  disabled?: boolean;
  required?: boolean;
  autocomplete?: string;
}

export type MultiSelectNativeRootProps = MultiSelectRootBaseProps &
  Omit<HTMLAttributes<"select">, "multiple" | "value"> & {
    native: true;
  };

export type MultiSelectCustomRootProps = MultiSelectRootBaseProps &
  Omit<HTMLAttributes<"div">, "value"> & {
    native?: false;
    positioning?: MultiSelectPositioning;
    readOnly?: boolean;
  };

export type MultiSelectRootProps =
  MultiSelectNativeRootProps | MultiSelectCustomRootProps;

export type MultiSelectTriggerProps = Omit<
  HTMLAttributes<"button">,
  "disabled" | "role" | "type" | "aria-haspopup" | "aria-expanded"
>;

export interface MultiSelectValueProps extends HTMLAttributes<"span"> {
  placeholder?: string;
  format?: MultiSelectValueFormat;
  countLabel?: string;
}

export type MultiSelectIconProps = Omit<HTMLAttributes<"span">, "aria-hidden">;

export type MultiSelectClearProps = Omit<HTMLAttributes<"button">, "type">;

export interface MultiSelectContentProps extends Omit<
  HTMLAttributes<"div">,
  "role" | "popover" | "aria-multiselectable"
> {
  side?: MultiSelectSide;
  align?: MultiSelectAlign;
  sideOffset?: number;
}

export interface MultiSelectItemProps extends Omit<
  HTMLAttributes<"div">,
  "role" | "value"
> {
  value: string;
  textValue?: string;
  disabled?: boolean;
}

export type MultiSelectItemIndicatorProps = Omit<
  HTMLAttributes<"span">,
  "aria-hidden"
>;

export type MultiSelectGroupProps = Omit<HTMLAttributes<"div">, "role">;
export type MultiSelectGroupLabelProps = HTMLAttributes<"div">;
export type MultiSelectSeparatorProps = Omit<
  HTMLAttributes<"div">,
  "role" | "aria-orientation" | "aria-hidden"
>;

export interface MultiSelectBeforeValueChangeDetail {
  value: string[];
  previousValue: string[];
  reason: Exclude<MultiSelectChangeReason, "programmatic">;
}

export interface MultiSelectValueChangeDetail {
  value: string[];
  previousValue: string[];
  reason: MultiSelectChangeReason;
}

export interface MultiSelectOpenChangeDetail {
  open: boolean;
  reason: MultiSelectOpenChangeReason;
}

export type MultiSelectBeforeValueChangeEvent =
  CustomEvent<MultiSelectBeforeValueChangeDetail>;
export type MultiSelectValueChangeEvent =
  CustomEvent<MultiSelectValueChangeDetail>;
export type MultiSelectOpenChangeEvent =
  CustomEvent<MultiSelectOpenChangeDetail>;

export interface OrmoMultiSelectElement extends HTMLElement {
  value: string[];
  disabled: boolean;
  readOnly: boolean;
  readonly open: boolean;
  show(): void;
  hide(): void;
  toggle(force?: boolean): void;
}

declare global {
  interface HTMLElementTagNameMap {
    "ormo-multi-select": OrmoMultiSelectElement;
  }

  interface GlobalEventHandlersEventMap {
    "ormo:multi-select-before-value-change": MultiSelectBeforeValueChangeEvent;
    "ormo:multi-select-value-change": MultiSelectValueChangeEvent;
    "ormo:multi-select-open-change": MultiSelectOpenChangeEvent;
  }
}
