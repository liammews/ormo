import type { HTMLAttributes } from "astro/types";
import type { InputProps } from "../input/types";

export interface FieldRootProps extends HTMLAttributes<"div"> {
  invalid?: boolean;
  validationMode?: FieldValidationMode;
  /** Debounce in milliseconds for `validationMode="onChange"`. */
  validationDebounceTime?: number;
  /**
   * Controls whether the browser's native validation bubble is shown.
   * `"native"` (default) allows the built-in browser bubble.
   * `"none"` suppresses the bubble and focuses the first invalid control.
   */
  validationBubble?: FieldValidationBubble;
}

export type FieldLabelProps = HTMLAttributes<"label">;

export type FieldDescriptionProps = HTMLAttributes<"div">;

export type FieldControlInputProps = InputProps & {
  as?: "input";
};

export type FieldControlTextareaProps = HTMLAttributes<"textarea"> & {
  as: "textarea";
};

export type FieldControlProps =
  FieldControlInputProps | FieldControlTextareaProps;

export interface FieldErrorProps extends HTMLAttributes<"div"> {
  match?: FieldValidityMatch;
}

export type FieldValidationMode = "onSubmit" | "onBlur" | "onChange";

export type FieldValidationBubble = "native" | "none";

export type FieldValidationTrigger =
  "blur" | "change" | "programmatic" | "submit";

export type FieldValidityMatch =
  | boolean
  | "badInput"
  | "customError"
  | "patternMismatch"
  | "rangeOverflow"
  | "rangeUnderflow"
  | "stepMismatch"
  | "tooLong"
  | "tooShort"
  | "typeMismatch"
  | "valid"
  | "valueMissing";

export type FieldControlElement =
  HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export interface FieldState {
  disabled: boolean;
  dirty: boolean;
  filled: boolean;
  focused: boolean;
  invalid: boolean;
  touched: boolean;
  valid: boolean;
  validating: boolean;
}

export type FieldValidationResult = string | null | undefined;

export interface FieldValidatorContext {
  formData: FormData | null;
  signal: AbortSignal;
  trigger: FieldValidationTrigger;
}

export type FieldValidator = (
  value: string,
  control: FieldControlElement,
  context: FieldValidatorContext,
) => FieldValidationResult | Promise<FieldValidationResult>;

export interface FieldStateChangeDetail {
  state: FieldState;
  trigger?: FieldValidationTrigger | undefined;
}

export type FieldStateChangeEvent = CustomEvent<FieldStateChangeDetail>;

export interface FieldValidationErrorDetail {
  control: FieldControlElement;
  error: unknown;
  value: string;
}

export type FieldValidationErrorEvent = CustomEvent<FieldValidationErrorDetail>;

export interface OrmoFieldElement extends HTMLElement {
  invalid: boolean;
  disabled: boolean;
  name: string;
  required: boolean;
  readOnly: boolean;
  readonly state: FieldState;
  validationBubble: FieldValidationBubble;
  validationMode: FieldValidationMode;
  validationDebounceTime: number;
  validator: FieldValidator | undefined;
  setError(message: string | null): void;
  validate(trigger?: FieldValidationTrigger): Promise<boolean>;
}

declare global {
  interface HTMLElementTagNameMap {
    "ormo-field": OrmoFieldElement;
  }

  interface GlobalEventHandlersEventMap {
    "ormo:field-state-change": FieldStateChangeEvent;
    "ormo:field-validation-error": FieldValidationErrorEvent;
  }
}
