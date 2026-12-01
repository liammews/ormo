import { afterEach, describe, expect, it, vi } from "vitest";

import type {
  FieldControlElement,
  FieldValidationTrigger,
  FieldValidatorContext,
  OrmoFieldElement,
} from "../../src/components/field/types";
import {
  setFormErrors,
  validateFieldset,
} from "../../src/components/field/helpers";
import { validateField } from "../../src/runtime/field";
import "../../src/runtime/field";

interface FieldOptions {
  disabled?: boolean;
  errorMatch?: string;
  errorId?: string;
  inForm?: boolean;
  invalid?: boolean;
  controlAttributes?: string;
  controlMarkup?: string;
  existingDescriptionId?: string;
  validationMode?: "onSubmit" | "onBlur" | "onChange";
}

function createField(options: FieldOptions = {}): OrmoFieldElement {
  const root = document.createElement("ormo-field");

  if (options.invalid) {
    root.setAttribute("data-invalid", "");
  }

  if (options.validationMode) {
    root.dataset.validationMode = options.validationMode;
  }

  root.innerHTML = `
    <label data-ormo-field-label>Email address</label>
    ${
      options.controlMarkup ??
      `<input
      type="email"
      ${options.controlAttributes ?? ""}
      ${
        options.existingDescriptionId
          ? `aria-describedby="${options.existingDescriptionId}"`
          : ""
      }
    >`
    }
    <div data-ormo-field-description>Used for receipts.</div>
    <div
      data-ormo-field-error
      ${options.errorId ? `id="${options.errorId}"` : ""}
      ${options.errorMatch ? `data-match="${options.errorMatch}" hidden` : "hidden"}
    >
      Enter a valid email address.
    </div>
  `;

  if (options.disabled) {
    const control = root.querySelector<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >("input, select, textarea");
    if (control) {
      control.disabled = true;
    }
  }

  if (options.inForm) {
    const form = document.createElement("form");
    form.append(root);
    document.body.append(form);
  } else {
    document.body.append(root);
  }

  return root;
}

function getControl(root: OrmoFieldElement): HTMLInputElement {
  const control = root.querySelector("input");

  if (!control) {
    throw new Error("Expected field control");
  }

  return control;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("field", () => {
  it("wires its label, description, and visible error to the control", () => {
    const root = createField({
      existingDescriptionId: "external-hint",
      invalid: true,
    });
    const control = getControl(root);
    const label = root.querySelector<HTMLLabelElement>(
      "[data-ormo-field-label]",
    );
    const description = root.querySelector<HTMLElement>(
      "[data-ormo-field-description]",
    );
    const error = root.querySelector<HTMLElement>("[data-ormo-field-error]");

    expect(root.id).not.toBe("");
    expect(control.id).not.toBe("");
    expect(label?.htmlFor).toBe(control.id);
    expect(label?.id).not.toBe("");
    expect(description?.id).not.toBe("");
    expect(error?.id).not.toBe("");
    expect(error?.hidden).toBe(false);
    expect(error?.getAttribute("role")).toBe("alert");
    expect(control.getAttribute("aria-describedby")?.split(/\s+/)).toEqual([
      "external-hint",
      description?.id,
      error?.id,
    ]);
  });

  it("omits hidden errors from aria-describedby until they apply", () => {
    const root = createField({
      controlAttributes: "required",
      validationMode: "onBlur",
    });
    const control = getControl(root);
    const description = root.querySelector<HTMLElement>(
      "[data-ormo-field-description]",
    );
    const error = root.querySelector<HTMLElement>("[data-ormo-field-error]");

    expect(error?.hidden).toBe(true);
    expect(control.getAttribute("aria-describedby")).toBe(description?.id);

    control.focus();
    control.blur();

    expect(error?.hidden).toBe(false);
    expect(control.getAttribute("aria-describedby")?.split(/\s+/)).toEqual([
      description?.id,
      error?.id,
    ]);
  });

  it("preserves explicit accessible relationships", () => {
    const root = createField({
      controlAttributes: 'id="email" aria-describedby="email-help"',
    });
    const label = root.querySelector<HTMLLabelElement>(
      "[data-ormo-field-label]",
    );
    const control = getControl(root);

    label?.setAttribute("for", "email");
    root.remove();
    document.body.append(root);

    expect(control.id).toBe("email");
    expect(label?.htmlFor).toBe("email");
    expect(control.getAttribute("aria-describedby")).toContain("email-help");
  });

  it("does not duplicate an explicitly referenced managed description", () => {
    const root = createField({
      controlAttributes: 'aria-describedby="email-error"',
      errorId: "email-error",
      invalid: true,
    });
    const control = getControl(root);
    const describedBy = control
      .getAttribute("aria-describedby")
      ?.split(/\s+/)
      .filter(Boolean);

    expect(describedBy?.filter((id) => id === "email-error")).toHaveLength(1);
  });

  it("tracks focus, filled, dirty, touched, and validity state", () => {
    const root = createField({
      controlAttributes: "required",
      validationMode: "onBlur",
    });
    const control = getControl(root);

    control.focus();
    expect(root.hasAttribute("data-focused")).toBe(true);
    expect(control.hasAttribute("data-focused")).toBe(true);

    control.value = "person@example.com";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(root.hasAttribute("data-filled")).toBe(true);
    expect(root.hasAttribute("data-dirty")).toBe(true);

    control.blur();
    expect(root.hasAttribute("data-focused")).toBe(false);
    expect(root.hasAttribute("data-touched")).toBe(true);
    expect(root.hasAttribute("data-valid")).toBe(true);
    expect(root.hasAttribute("data-invalid")).toBe(false);

    control.value = "";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(root.hasAttribute("data-invalid")).toBe(true);
    expect(control.getAttribute("aria-invalid")).toBe("true");
  });

  it("treats unchecked checkboxes as empty", () => {
    const root = createField({
      controlMarkup: '<input type="checkbox">',
    });
    const control = getControl(root);

    expect(root.state.filled).toBe(false);

    control.checked = true;
    control.dispatchEvent(new Event("input", { bubbles: true }));
    expect(root.state.filled).toBe(true);
  });

  it("owns a checkbox group for description and filled state", async () => {
    await import("../../src/runtime/checkbox-group");

    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.innerHTML = `
      <ormo-checkbox-group
        role="group"
        data-ormo-checkbox-group
        data-name="protocols"
        aria-labelledby="protocols-label"
      >
        <span id="protocols-label" data-ormo-checkbox-group-label>
          Protocols
        </span>
        <label>
          <input type="checkbox" data-ormo-checkbox value="http" name="protocols">
          HTTP
        </label>
        <label>
          <input type="checkbox" data-ormo-checkbox value="https" name="protocols">
          HTTPS
        </label>
      </ormo-checkbox-group>
      <div data-ormo-field-description>Choose allowed protocols.</div>
      <div data-ormo-field-error hidden>Select at least one protocol.</div>
    `;
    document.body.append(root);

    const group = root.querySelector("ormo-checkbox-group");
    const description = root.querySelector("[data-ormo-field-description]");
    const member = root.querySelector<HTMLInputElement>('input[value="http"]');

    expect(group?.getAttribute("aria-describedby")).toContain(
      description?.id ?? "",
    );
    expect(root.state.filled).toBe(false);

    member!.checked = true;
    member!.dispatchEvent(new Event("change", { bubbles: true }));

    expect(root.state.filled).toBe(true);
    expect(root.hasAttribute("data-filled")).toBe(true);
  });

  it("validates once for each checkbox group value change", async () => {
    await import("../../src/runtime/checkbox-group");

    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.dataset.validationMode = "onChange";
    root.innerHTML = `
      <ormo-checkbox-group
        role="group"
        data-ormo-checkbox-group
        data-name="protocols"
        aria-label="Protocols"
      >
        <label>
          <input type="checkbox" data-ormo-checkbox value="http" name="protocols">
          HTTP
        </label>
        <label>
          <input type="checkbox" data-ormo-checkbox value="https" name="protocols">
          HTTPS
        </label>
      </ormo-checkbox-group>
    `;
    document.body.append(root);

    const validator = vi.fn(() => null);
    root.validator = validator;
    const group = root.querySelector("ormo-checkbox-group")!;
    const member = group.querySelector<HTMLInputElement>(
      'input[value="http"]',
    )!;

    member.checked = true;
    member.dispatchEvent(new Event("change", { bubbles: true }));

    expect(validator).toHaveBeenCalledOnce();

    group.value = ["https"];

    expect(validator).toHaveBeenCalledTimes(2);
  });

  it("handles checkbox group invalid events without recursive validation", async () => {
    await import("../../src/runtime/checkbox-group");

    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.innerHTML = `
      <ormo-checkbox-group
        role="group"
        aria-label="Protocols"
        data-ormo-checkbox-group
        data-name="protocols"
        data-required
        data-required-message="Select at least one protocol."
      >
        <label>
          <input type="checkbox" data-ormo-checkbox value="http" name="protocols">
          HTTP
        </label>
      </ormo-checkbox-group>
      <div data-ormo-field-error hidden>Select at least one protocol.</div>
    `;
    document.body.append(root);

    const group = root.querySelector("ormo-checkbox-group")!;

    expect(() => group.checkValidity()).not.toThrow();
    expect(group.valid).toBe(false);
    expect(root.hasAttribute("data-invalid")).toBe(true);
  });

  it("owns a radio group for description and selected state", async () => {
    await import("../../src/runtime/radio-group");

    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.innerHTML = `
      <ormo-radio-group
        role="radiogroup"
        data-ormo-radio-group
        data-name="delivery"
        aria-labelledby="delivery-label"
      >
        <span id="delivery-label" data-ormo-radio-group-label>
          Delivery
        </span>
        <label>
          <input type="radio" data-ormo-radio value="standard" name="delivery">
          Standard
        </label>
        <label>
          <input type="radio" data-ormo-radio value="express" name="delivery">
          Express
        </label>
      </ormo-radio-group>
      <div data-ormo-field-description>Choose a delivery speed.</div>
      <div data-ormo-field-error hidden>Choose one delivery method.</div>
    `;
    document.body.append(root);

    const group = root.querySelector("ormo-radio-group")!;
    const description = root.querySelector("[data-ormo-field-description]");
    const member = group.querySelector<HTMLInputElement>(
      'input[value="express"]',
    )!;

    expect(group.getAttribute("aria-describedby")).toContain(
      description?.id ?? "",
    );
    expect(root.state.filled).toBe(false);

    member.checked = true;
    member.dispatchEvent(new Event("change", { bubbles: true }));

    expect(root.state.filled).toBe(true);
    expect(root.hasAttribute("data-filled")).toBe(true);
  });

  it("validates once for each radio group value change", async () => {
    await import("../../src/runtime/radio-group");

    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.dataset.validationMode = "onChange";
    root.innerHTML = `
      <ormo-radio-group
        role="radiogroup"
        data-ormo-radio-group
        data-name="delivery"
        aria-label="Delivery"
      >
        <label>
          <input type="radio" data-ormo-radio value="standard" name="delivery">
          Standard
        </label>
        <label>
          <input type="radio" data-ormo-radio value="express" name="delivery">
          Express
        </label>
      </ormo-radio-group>
    `;
    document.body.append(root);

    const validator = vi.fn(() => null);
    root.validator = validator;
    const group = root.querySelector("ormo-radio-group")!;
    const member = group.querySelector<HTMLInputElement>(
      'input[value="express"]',
    )!;

    member.checked = true;
    member.dispatchEvent(new Event("change", { bubbles: true }));

    expect(validator).toHaveBeenCalledOnce();
    expect(validator).toHaveBeenLastCalledWith(
      "express",
      expect.anything(),
      expect.anything(),
    );

    group.value = "standard";

    expect(validator).toHaveBeenCalledTimes(2);
    expect(validator).toHaveBeenLastCalledWith(
      "standard",
      expect.anything(),
      expect.anything(),
    );
  });

  it("uses native radio-group validity without recursive validation", async () => {
    await import("../../src/runtime/radio-group");

    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.innerHTML = `
      <ormo-radio-group
        role="radiogroup"
        aria-label="Delivery"
        data-ormo-radio-group
        data-name="delivery"
        data-required
      >
        <label>
          <input type="radio" data-ormo-radio value="standard" name="delivery">
          Standard
        </label>
        <label>
          <input type="radio" data-ormo-radio value="express" name="delivery">
          Express
        </label>
      </ormo-radio-group>
      <div data-ormo-field-error hidden>Choose one delivery method.</div>
    `;
    document.body.append(root);

    const group = root.querySelector("ormo-radio-group")!;

    expect(() => group.checkValidity()).not.toThrow();
    expect(group.valid).toBe(false);
    expect(root.hasAttribute("data-invalid")).toBe(true);
  });

  it("supports submit, blur, and change validation modes", async () => {
    const submitField = createField({ controlAttributes: "required" });
    const submitControl = getControl(submitField);

    submitControl.focus();
    submitControl.blur();
    expect(submitField.state.invalid).toBe(false);
    expect(await submitField.validate()).toBe(false);
    expect(submitField.state.invalid).toBe(true);

    const changeField = createField({
      controlAttributes: 'type="email"',
      validationMode: "onChange",
    });
    const changeControl = getControl(changeField);

    changeControl.value = "not-an-email";
    changeControl.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(changeField.state.invalid).toBe(true);

    changeControl.value = "person@example.com";
    changeControl.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(changeField.state.valid).toBe(true);
  });

  it("matches errors against native validity reasons", async () => {
    const root = createField({
      controlAttributes: 'type="email"',
      errorMatch: "typeMismatch",
      validationMode: "onChange",
    });
    const control = getControl(root);
    const error = root.querySelector<HTMLElement>("[data-ormo-field-error]");

    expect(error?.hidden).toBe(true);

    control.value = "not-an-email";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(error?.hidden).toBe(false);

    control.value = "person@example.com";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(error?.hidden).toBe(true);
  });

  it("runs a synchronous validator and emits state changes", async () => {
    const root = createField({ validationMode: "onChange" });
    const control = getControl(root);
    const states: boolean[] = [];

    root.validator = (value) =>
      value.endsWith("@example.com") ? null : "Use an example.com address.";
    root.addEventListener("ormo:field-state-change", (event) => {
      states.push(event.detail.state.invalid);
    });

    control.value = "person@elsewhere.com";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(control.validity.customError).toBe(true);
    expect(root.state.invalid).toBe(true);

    control.value = "person@example.com";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(control.validity.customError).toBe(false);
    expect(root.state.valid).toBe(true);
    expect(states).toContain(true);
    expect(states.at(-1)).toBe(false);
  });

  it("runs async validators and exposes validating state", async () => {
    const root = createField({ validationMode: "onChange" });
    const control = getControl(root);
    let resolveValidation!: (value: string | null) => void;

    root.validator = () =>
      new Promise((resolve) => {
        resolveValidation = resolve;
      });

    control.value = "person@example.com";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();

    expect(root.state.validating).toBe(true);
    expect(root.hasAttribute("data-validating")).toBe(true);

    resolveValidation("Use a different address.");
    await vi.waitFor(() => {
      expect(root.state.validating).toBe(false);
      expect(root.state.invalid).toBe(true);
      expect(control.validity.customError).toBe(true);
    });
  });

  it("provides form data and an abort signal to validators", async () => {
    const root = createField({
      inForm: true,
      validationMode: "onChange",
    });
    const form = getControl(root).form!;
    const organisation = document.createElement("input");
    organisation.name = "organisation";
    organisation.value = "Ormo";
    form.append(organisation);
    const validator = vi.fn(
      (
        _value: string,
        _control: FieldControlElement,
        context: FieldValidatorContext,
      ) => {
        expect(context.formData?.get("organisation")).toBe("Ormo");
        expect(context.signal.aborted).toBe(false);
        return null;
      },
    );
    root.validator = validator;

    const control = getControl(root);
    control.value = "person@example.com";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await vi.waitFor(() => expect(validator).toHaveBeenCalledOnce());
  });

  it("contains validator failures and emits a validation error event", async () => {
    const root = createField();
    const failure = new Error("Validation service unavailable");
    const errors: unknown[] = [];

    root.addEventListener("ormo:field-validation-error", (event) => {
      errors.push(event.detail.error);
    });
    root.validator = async () => {
      throw failure;
    };

    await expect(root.validate()).resolves.toBe(false);
    expect(errors).toEqual([failure]);
    expect(root.state.invalid).toBe(true);
    expect(root.state.validating).toBe(false);
    expect(root.hasAttribute("data-validating")).toBe(false);
    expect(
      root.querySelector<HTMLElement>("[data-ormo-field-error]")?.hidden,
    ).toBe(false);
  });

  it("aborts pending validation when the validator is removed", async () => {
    const root = createField({ validationMode: "onChange" });
    const control = getControl(root);
    let resolveValidation!: (value: string | null) => void;
    let signal: AbortSignal | undefined;

    root.validator = (_value, _control, context) => {
      signal = context.signal;
      return new Promise((resolve) => {
        resolveValidation = resolve;
      });
    };

    control.value = "person@example.com";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(root.state.validating).toBe(true);

    root.validator = undefined;
    expect(signal?.aborted).toBe(true);

    resolveValidation("Late validation result");
    await Promise.resolve();
    await Promise.resolve();

    expect(control.validity.customError).toBe(false);
    expect(root.state.validating).toBe(false);
    expect(root.state.invalid).toBe(false);
  });

  it("runs a validator once when validate triggers native invalid", async () => {
    const root = createField({ controlAttributes: "required" });
    const validator = vi.fn(() => null);
    root.validator = validator;

    await expect(root.validate()).resolves.toBe(false);
    expect(validator).toHaveBeenCalledOnce();
  });

  it("debounces onChange validation", async () => {
    vi.useFakeTimers();
    const root = createField({ validationMode: "onChange" });
    root.validationDebounceTime = 100;
    const control = getControl(root);
    const validator = vi.fn(() => "Too soon");
    root.validator = validator;

    control.value = "a";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    control.value = "ab";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));

    expect(validator).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(100);

    expect(validator).toHaveBeenCalledOnce();
    expect(root.state.invalid).toBe(true);
    vi.useRealTimers();
  });

  it("propagates name, required, and readOnly to the control", () => {
    const root = createField();
    const control = getControl(root);

    root.name = "email";
    root.required = true;
    root.readOnly = true;

    expect(control.name).toBe("email");
    expect(control.required).toBe(true);
    expect(control.readOnly).toBe(true);
    expect(root.hasAttribute("name")).toBe(false);
    expect(root.hasAttribute("data-required")).toBe(false);
    expect(root.hasAttribute("data-readonly")).toBe(false);
  });

  it("reflects live native attributes without overwriting them", async () => {
    const root = createField();
    const control = getControl(root);

    control.disabled = true;
    control.required = true;
    control.readOnly = true;
    control.name = "live-email";
    await Promise.resolve();

    expect(root.disabled).toBe(true);
    expect(root.required).toBe(true);
    expect(root.readOnly).toBe(true);
    expect(root.name).toBe("live-email");
    expect(root.hasAttribute("data-disabled")).toBe(true);

    root.invalid = true;
    root.invalid = false;

    expect(control.disabled).toBe(true);
    expect(control.required).toBe(true);
    expect(control.readOnly).toBe(true);
    expect(control.name).toBe("live-email");
  });

  it("reconciles a live authored aria-invalid state", async () => {
    const root = createField();
    const control = getControl(root);

    control.setAttribute("aria-invalid", "true");
    await Promise.resolve();
    expect(root.invalid).toBe(true);

    control.removeAttribute("aria-invalid");
    await Promise.resolve();
    expect(root.invalid).toBe(false);
    expect(control.hasAttribute("aria-invalid")).toBe(false);
  });

  it("resets tracked state with its native form", async () => {
    const root = createField({
      controlAttributes: 'value="initial"',
      inForm: true,
      validationMode: "onBlur",
    });
    const control = getControl(root);

    control.value = "changed";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    control.focus();
    control.blur();
    expect(root.state.dirty).toBe(true);
    expect(root.state.touched).toBe(true);

    control.form?.reset();
    await Promise.resolve();

    expect(control.value).toBe("initial");
    expect(root.state.dirty).toBe(false);
    expect(root.state.touched).toBe(false);
    expect(root.state.valid).toBe(false);
  });

  it("focuses the first invalid field on submit", async () => {
    const form = document.createElement("form");
    const first = createField({ controlAttributes: "required" });
    const second = createField({ controlAttributes: "required" });
    first.remove();
    second.remove();
    form.append(first, second);
    document.body.append(form);

    const firstControl = getControl(first);
    const secondControl = getControl(second);
    const reportFirst = vi
      .spyOn(firstControl, "reportValidity")
      .mockReturnValue(false);
    const reportSecond = vi
      .spyOn(secondControl, "reportValidity")
      .mockReturnValue(false);
    const focusFirst = vi
      .spyOn(firstControl, "focus")
      .mockImplementation(() => undefined);
    const focusSecond = vi
      .spyOn(secondControl, "focus")
      .mockImplementation(() => undefined);

    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );

    await vi.waitFor(() => {
      expect(first.state.invalid).toBe(true);
      expect(second.state.invalid).toBe(true);
      expect(focusFirst).toHaveBeenCalledOnce();
      expect(reportFirst).toHaveBeenCalledOnce();
    });

    expect(focusSecond).not.toHaveBeenCalled();
    expect(reportSecond).not.toHaveBeenCalled();
  });

  it("rewires dynamically inserted parts and replacement controls", async () => {
    const root = createField();
    const originalControl = getControl(root);
    const description = document.createElement("div");
    description.setAttribute("data-ormo-field-description", "");
    description.textContent = "A new description";
    root.append(description);
    await Promise.resolve();

    expect(originalControl.getAttribute("aria-describedby")).toContain(
      description.id,
    );

    const replacement = document.createElement("input");
    replacement.type = "text";
    originalControl.replaceWith(replacement);
    await Promise.resolve();

    const label = root.querySelector<HTMLLabelElement>(
      "[data-ormo-field-label]",
    );
    expect(replacement.id).not.toBe("");
    expect(label?.htmlFor).toBe(replacement.id);
    expect(replacement.getAttribute("aria-describedby")).toContain(
      description.id,
    );
    expect(originalControl.hasAttribute("aria-describedby")).toBe(false);
  });

  it("propagates explicit invalid and disabled state", () => {
    const root = createField({ invalid: true, disabled: true });
    const control = getControl(root);
    const parts = Array.from(
      root.querySelectorAll(
        "[data-ormo-field-label], [data-ormo-field-description], [data-ormo-field-error]",
      ),
    );

    expect(root.invalid).toBe(true);
    expect(root.disabled).toBe(true);
    expect(control.disabled).toBe(true);
    expect(control.getAttribute("aria-invalid")).toBe("true");
    expect(parts.every((part) => part.hasAttribute("data-invalid"))).toBe(true);
    expect(parts.every((part) => part.hasAttribute("data-disabled"))).toBe(
      true,
    );

    root.invalid = false;
    root.disabled = false;

    expect(root.invalid).toBe(false);
    expect(root.disabled).toBe(false);
    expect(control.disabled).toBe(false);
    expect(control.hasAttribute("aria-invalid")).toBe(false);
  });

  it("skips constraint validation and custom validators for controls barred from validation", async () => {
    const disabledField = createField({
      disabled: true,
      controlAttributes: "required",
    });
    const disabledValidator = vi.fn(() => "Should not run");
    disabledField.validator = disabledValidator;

    await expect(disabledField.validate()).resolves.toBe(true);
    expect(disabledValidator).not.toHaveBeenCalled();
    expect(disabledField.state.invalid).toBe(false);
    expect(disabledField.state.valid).toBe(false);

    // Re-enabling must not immediately mark the control invalid because
    // validate() did not mark a barred control as validated.
    disabledField.disabled = false;
    expect(disabledField.state.invalid).toBe(false);

    const readonlyField = createField({
      controlAttributes: "required readonly",
    });
    const readonlyValidator = vi.fn(() => "Should not run");
    readonlyField.validator = readonlyValidator;

    await expect(readonlyField.validate()).resolves.toBe(true);
    expect(readonlyValidator).not.toHaveBeenCalled();
    expect(readonlyField.state.invalid).toBe(false);
    expect(readonlyField.state.valid).toBe(false);

    const form = document.createElement("form");
    const fieldset = document.createElement("fieldset");
    fieldset.disabled = true;
    const legend = document.createElement("legend");
    const legendField = createField({ controlAttributes: "required" });
    const bodyField = createField({ controlAttributes: "required" });
    legendField.remove();
    bodyField.remove();
    legend.append(legendField);
    fieldset.append(legend, bodyField);
    form.append(fieldset);
    document.body.append(form);

    const bodyValidator = vi.fn(() => "Should not run");
    bodyField.validator = bodyValidator;

    expect(bodyField.state.disabled).toBe(true);
    expect(legendField.state.disabled).toBe(false);

    await expect(bodyField.validate()).resolves.toBe(true);
    expect(bodyValidator).not.toHaveBeenCalled();
    expect(bodyField.state.invalid).toBe(false);
    expect(bodyField.state.valid).toBe(false);

    // Controls in the first legend of a disabled fieldset remain validatable.
    await expect(legendField.validate()).resolves.toBe(false);
    expect(legendField.state.invalid).toBe(true);
  });

  it("clears stale errors and skips barred fields on form submit", async () => {
    const form = document.createElement("form");
    const fieldset = document.createElement("fieldset");
    const barredField = createField({ controlAttributes: "required" });
    const activeField = createField({ controlAttributes: "required" });
    barredField.remove();
    activeField.remove();
    fieldset.append(barredField);
    form.append(fieldset, activeField);
    document.body.append(form);

    const barredValidator = vi.fn(() => "Blocked by custom rule");
    barredField.validator = barredValidator;

    // Validate while enabled so a custom error and invalid state are present.
    await expect(barredField.validate()).resolves.toBe(false);
    expect(barredField.state.invalid).toBe(true);
    expect(barredValidator).toHaveBeenCalledOnce();

    // Disabling the ancestor fieldset clears the invalid state and skips it.
    fieldset.disabled = true;
    await Promise.resolve();
    expect(barredField.state.disabled).toBe(true);
    expect(barredField.state.invalid).toBe(false);

    const barredControl = getControl(barredField);
    const activeControl = getControl(activeField);
    const focusBarred = vi
      .spyOn(barredControl, "focus")
      .mockImplementation(() => undefined);
    const focusActive = vi
      .spyOn(activeControl, "focus")
      .mockImplementation(() => undefined);
    vi.spyOn(activeControl, "reportValidity").mockReturnValue(false);

    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );

    await vi.waitFor(() => {
      expect(activeField.state.invalid).toBe(true);
      expect(focusActive).toHaveBeenCalledOnce();
    });

    expect(focusBarred).not.toHaveBeenCalled();
    expect(barredValidator).toHaveBeenCalledOnce();
    expect(barredField.state.invalid).toBe(false);
  });

  it("relinks a server-generated label for attribute to a native control with its own id", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.id = "notes-field";
    root.innerHTML = `
      <label
        id="notes-field-label-1"
        for="notes-field-control"
        data-ormo-field-label
        data-ormo-field-generated-for
      >
        Notes
      </label>
      <textarea id="custom-notes" name="notes"></textarea>
    `;
    document.body.append(root);

    const label = root.querySelector<HTMLLabelElement>("label")!;
    const textarea = root.querySelector<HTMLTextAreaElement>("textarea")!;

    expect(label.htmlFor).toBe("custom-notes");
    expect(label.hasAttribute("data-ormo-field-generated-for")).toBe(false);
    expect(warn).not.toHaveBeenCalled();

    const replacement = document.createElement("textarea");
    replacement.id = "replacement-notes";
    textarea.replaceWith(replacement);
    await Promise.resolve();
    expect(label.htmlFor).toBe("replacement-notes");

    // Fallback: a dangling "${root.id}-control" target also relinks without the marker.
    const fallbackRoot = document.createElement(
      "ormo-field",
    ) as OrmoFieldElement;
    fallbackRoot.id = "summary-field";
    fallbackRoot.innerHTML = `
      <label for="summary-field-control" data-ormo-field-label>Summary</label>
      <textarea id="custom-summary"></textarea>
    `;
    document.body.append(fallbackRoot);
    expect(fallbackRoot.querySelector<HTMLLabelElement>("label")?.htmlFor).toBe(
      "custom-summary",
    );
  });

  it("suppresses the native validation bubble and focuses the first invalid control when validationBubble is none", async () => {
    const form = document.createElement("form");
    const first = createField({ controlAttributes: "required" });
    const second = createField({ controlAttributes: "required" });
    first.remove();
    second.remove();
    first.validationBubble = "none";
    second.validationBubble = "none";
    form.append(first, second);
    document.body.append(form);

    expect(first.validationBubble).toBe("none");
    expect(first.getAttribute("data-validation-bubble")).toBe("none");

    const firstControl = getControl(first);
    const secondControl = getControl(second);
    const focusFirst = vi
      .spyOn(firstControl, "focus")
      .mockImplementation(() => undefined);
    const focusSecond = vi
      .spyOn(secondControl, "focus")
      .mockImplementation(() => undefined);
    const reportFirst = vi
      .spyOn(firstControl, "reportValidity")
      .mockReturnValue(false);

    // Path 1: native invalid events before submit.
    const invalidFirst = new Event("invalid", { cancelable: true });
    const invalidSecond = new Event("invalid", { cancelable: true });
    firstControl.dispatchEvent(invalidFirst);
    secondControl.dispatchEvent(invalidSecond);

    expect(invalidFirst.defaultPrevented).toBe(true);
    expect(invalidSecond.defaultPrevented).toBe(true);

    await Promise.resolve();
    expect(focusFirst).toHaveBeenCalledOnce();
    expect(focusSecond).not.toHaveBeenCalled();
    expect(reportFirst).not.toHaveBeenCalled();

    // Path 2: submit handler after custom validator failure.
    focusFirst.mockClear();
    firstControl.value = "a@example.com";
    first.validator = () => "Custom error";

    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );

    await vi.waitFor(() => {
      expect(first.state.invalid).toBe(true);
      expect(focusFirst).toHaveBeenCalledOnce();
    });
    expect(reportFirst).not.toHaveBeenCalled();

    first.validationBubble = "native";
    expect(first.hasAttribute("data-validation-bubble")).toBe(false);
  });

  it("exposes validation trigger in validator context and state-change events", async () => {
    const form = document.createElement("form");
    const blurField = createField({
      validationMode: "onBlur",
      controlAttributes: "required",
    });
    const changeField = createField({
      validationMode: "onChange",
    });
    blurField.remove();
    changeField.remove();
    form.append(blurField, changeField);
    document.body.append(form);

    const blurValidatorTriggers: FieldValidationTrigger[] = [];
    const blurStateTriggers: Array<FieldValidationTrigger | undefined> = [];
    blurField.validator = (_value, _control, context) => {
      blurValidatorTriggers.push(context.trigger);
      return "Needs attention";
    };
    blurField.addEventListener("ormo:field-state-change", (event) => {
      blurStateTriggers.push(event.detail.trigger);
    });

    const changeValidatorTriggers: FieldValidationTrigger[] = [];
    const changeStateTriggers: Array<FieldValidationTrigger | undefined> = [];
    changeField.validator = (_value, _control, context) => {
      changeValidatorTriggers.push(context.trigger);
      return null;
    };
    changeField.addEventListener("ormo:field-state-change", (event) => {
      changeStateTriggers.push(event.detail.trigger);
    });

    const blurControl = getControl(blurField);
    blurControl.focus();
    blurControl.blur();
    await Promise.resolve();
    expect(blurValidatorTriggers).toEqual(["blur"]);
    expect(blurStateTriggers).toContain("blur");

    const changeControl = getControl(changeField);
    changeControl.value = "hello";
    changeControl.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(changeValidatorTriggers).toEqual(["change"]);
    expect(changeStateTriggers).toContain("change");

    await blurField.validate();
    expect(blurValidatorTriggers.at(-1)).toBe("programmatic");

    vi.spyOn(blurControl, "reportValidity").mockReturnValue(false);
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() => {
      expect(blurValidatorTriggers.at(-1)).toBe("submit");
      expect(changeValidatorTriggers.at(-1)).toBe("submit");
    });
  });

  it("auto-populates empty Field.Error from validationMessage and supports setError", async () => {
    const root = document.createElement("ormo-field") as OrmoFieldElement;
    root.innerHTML = `
      <label data-ormo-field-label>Username</label>
      <input type="text" name="username" required />
      <div data-ormo-field-error hidden></div>
    `;
    document.body.append(root);

    const control = getControl(root);
    const error = root.querySelector<HTMLElement>("[data-ormo-field-error]")!;

    await expect(root.validate()).resolves.toBe(false);
    expect(error.hidden).toBe(false);
    expect(error.textContent).toBe(control.validationMessage);

    control.value = "ormo";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(error.hidden).toBe(true);
    expect(error.textContent).toBe("");

    root.setError("That username is already taken.");
    expect(root.state.invalid).toBe(true);
    expect(error.hidden).toBe(false);
    expect(error.textContent).toBe("That username is already taken.");

    // Typing clears a manual setError when no custom validator is attached.
    control.value = "ormo-2";
    control.dispatchEvent(new InputEvent("input", { bubbles: true }));
    await Promise.resolve();
    expect(root.state.invalid).toBe(false);
    expect(error.hidden).toBe(true);

    root.setError("Server error");
    expect(root.state.invalid).toBe(true);
    root.setError(null);
    expect(root.state.invalid).toBe(false);
  });

  it("validates a fieldset and maps form errors via helpers", async () => {
    const form = document.createElement("form");
    const fieldset = document.createElement("fieldset");
    const emailField = createField({
      controlAttributes: 'name="email" required',
    });
    const nameField = createField({
      controlAttributes: 'name="fullName" required',
    });
    emailField.remove();
    nameField.remove();
    fieldset.append(emailField);
    form.append(fieldset, nameField);
    document.body.append(form);

    const emailControl = getControl(emailField);
    const nameControl = getControl(nameField);
    const focusEmail = vi
      .spyOn(emailControl, "focus")
      .mockImplementation(() => undefined);
    const focusName = vi
      .spyOn(nameControl, "focus")
      .mockImplementation(() => undefined);

    await expect(validateFieldset(fieldset)).resolves.toBe(false);
    expect(emailField.state.invalid).toBe(true);
    expect(nameField.state.invalid).toBe(false);
    expect(focusEmail).toHaveBeenCalledOnce();
    expect(focusName).not.toHaveBeenCalled();

    emailControl.value = "person@example.com";
    await expect(validateFieldset(fieldset)).resolves.toBe(true);

    focusEmail.mockClear();
    nameControl.value = "Ada";
    setFormErrors(form, {
      email: "Email is already registered.",
      fullName: null,
    });
    expect(emailField.state.invalid).toBe(true);
    expect(emailControl.validationMessage).toBe("Email is already registered.");
    expect(nameField.state.invalid).toBe(false);
    expect(focusEmail).toHaveBeenCalledOnce();
  });
});

describe("development diagnostics", () => {
  it("warns about missing labels, missing controls, and multiple controls", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const unlabeled = document.createElement("ormo-field");
    unlabeled.innerHTML = `<input type="text">`;
    document.body.append(unlabeled);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Field.Label"),
      unlabeled,
    );

    warn.mockClear();
    const empty = document.createElement("ormo-field");
    empty.innerHTML = `<label data-ormo-field-label>Name</label>`;
    document.body.append(empty);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("native input, select, or textarea"),
      empty,
    );

    warn.mockClear();
    const multiple = document.createElement("ormo-field");
    multiple.innerHTML = `
      <label data-ormo-field-label>Choice</label>
      <input type="radio" name="choice" value="a">
      <input type="radio" name="choice" value="b">
    `;
    document.body.append(multiple);
    validateField(multiple);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("only the first native control"),
      multiple,
    );

    warn.mockClear();
    const mismatched = document.createElement("ormo-field");
    mismatched.innerHTML = `
      <label for="other-control" data-ormo-field-label>Email</label>
      <input id="email-control" type="email">
    `;
    document.body.append(mismatched);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('for="other-control"'),
      mismatched.querySelector("label"),
    );
  });

  it("regenerates colliding IDs and relinks labels when a field is cloned", () => {
    const first = createField();
    const clone = first.cloneNode(true) as OrmoFieldElement;
    document.body.append(clone);

    const firstControl = getControl(first);
    const cloneControl = getControl(clone);
    const cloneLabel = clone.querySelector<HTMLLabelElement>("label")!;
    const cloneDesc = clone.querySelector<HTMLElement>(
      "[data-ormo-field-description]",
    )!;
    const cloneError = clone.querySelector<HTMLElement>(
      "[data-ormo-field-error]",
    )!;

    expect(clone.id).not.toBe(first.id);
    expect(cloneControl.id).not.toBe(firstControl.id);
    expect(cloneLabel.htmlFor).toBe(cloneControl.id);
    expect(cloneDesc.id).not.toBe(
      first.querySelector("[data-ormo-field-description]")?.id,
    );
    expect(cloneError.id).not.toBe(
      first.querySelector("[data-ormo-field-error]")?.id,
    );
    expect(cloneControl.getAttribute("aria-describedby")).toContain(
      cloneDesc.id,
    );
  });
});
