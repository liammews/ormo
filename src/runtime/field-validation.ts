import type {
  FieldControlElement,
  FieldValidationTrigger,
  FieldValidatorContext,
} from "../components/field/types";

const internallyCheckedControls = new WeakSet<FieldControlElement>();

export function isFieldControl(
  element: Element,
): element is FieldControlElement {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  );
}

export function isInDisabledFieldset(element: Element): boolean {
  let fieldset = element.parentElement?.closest("fieldset[disabled]");
  while (fieldset) {
    const firstLegend = fieldset.querySelector(":scope > legend");
    if (!firstLegend || !firstLegend.contains(element)) {
      return true;
    }
    fieldset = fieldset.parentElement?.closest("fieldset[disabled]");
  }
  return false;
}

export function willValidateControl(control: FieldControlElement): boolean {
  return control.willValidate && !isInDisabledFieldset(control);
}

export function validityCheckWithoutRevalidation(
  control: FieldControlElement,
  check: () => boolean,
): boolean {
  internallyCheckedControls.add(control);
  try {
    return check();
  } finally {
    internallyCheckedControls.delete(control);
  }
}

export function checkValidityWithoutRevalidation(
  control: FieldControlElement,
): boolean {
  return validityCheckWithoutRevalidation(control, () =>
    control.checkValidity(),
  );
}

export function reportValidityWithoutRevalidation(
  control: FieldControlElement,
): boolean {
  return validityCheckWithoutRevalidation(control, () =>
    control.reportValidity(),
  );
}

export function isInternallyCheckedControl(
  control: FieldControlElement,
): boolean {
  return internallyCheckedControls.has(control);
}

export function getValidatorContext(
  control: FieldControlElement,
  signal: AbortSignal,
  trigger: FieldValidationTrigger = "programmatic",
): FieldValidatorContext {
  let formData: FormData | null = null;
  if (control.form) {
    try {
      formData = new FormData(control.form);
    } catch {
      formData = null;
    }
  }
  return { formData, signal, trigger };
}
