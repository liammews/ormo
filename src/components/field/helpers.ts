import type { OrmoFieldElement } from "./types";
import {
  isFieldControl,
  willValidateControl,
} from "../../runtime/field-validation";

const controlSelector = 'input:not([type="hidden"]), select, textarea';

function focusFirstInvalid(container: ParentNode): void {
  const invalidControl = Array.from(container.querySelectorAll(controlSelector))
    .filter(isFieldControl)
    .find((control) => {
      if (!willValidateControl(control)) {
        return false;
      }
      const field = control.closest<OrmoFieldElement>("ormo-field");
      return field?.state.invalid === true;
    });

  invalidControl?.focus();
}

function getFormFields(form: HTMLFormElement): OrmoFieldElement[] {
  const fields = new Set<OrmoFieldElement>(
    Array.from(form.querySelectorAll<OrmoFieldElement>("ormo-field")),
  );

  for (const element of Array.from(form.elements)) {
    const field = element.closest<OrmoFieldElement>("ormo-field");
    if (field) {
      fields.add(field);
    }
  }

  return Array.from(fields).filter((field) => field.isConnected);
}

/**
 * Validates every connected `Field.Root` inside a `<fieldset>` in DOM order
 * and focuses the first invalid validatable control if any fail.
 */
export async function validateFieldset(
  fieldset: HTMLFieldSetElement,
): Promise<boolean> {
  const fields = Array.from(
    fieldset.querySelectorAll<OrmoFieldElement>("ormo-field"),
  ).filter((field) => field.isConnected);

  const results = await Promise.all(
    fields.map((field) => field.validate("submit")),
  );
  const valid = results.every(Boolean);
  if (!valid) {
    focusFirstInvalid(fieldset);
  }
  return valid;
}

/**
 * Maps field `name` keys to error messages (or `null` to clear) across every
 * `Field.Root` associated with `form`, then focuses the first invalid control.
 */
export function setFormErrors(
  form: HTMLFormElement,
  errors: Record<string, string | null | undefined>,
): void {
  let hasError = false;

  for (const field of getFormFields(form)) {
    const name = field.name;
    if (!name || !Object.hasOwn(errors, name)) {
      continue;
    }
    const message = errors[name] ?? null;
    field.setError(message);
    if (message) {
      hasError = true;
    }
  }

  if (hasError) {
    focusFirstInvalid(form);
  }
}
