import type { OrmoCheckboxGroupElement } from "../components/checkbox/types";
import type { OrmoRadioGroupElement } from "../components/radio/types";
import type {
  FieldControlElement,
  FieldState,
  FieldValidationBubble,
  FieldValidationMode,
  FieldValidationTrigger,
  FieldValidator,
  FieldValidityMatch,
  OrmoFieldElement,
} from "../components/field/types";
import {
  registerField,
  scheduleInvalidFocus,
  unregisterField,
} from "./field-form";
import {
  getRelationshipTokens,
  prepareFieldRelationshipIds,
  setDescribedBy,
} from "./field-relationships";
import {
  checkValidityWithoutRevalidation,
  getValidatorContext,
  isFieldControl,
  isInDisabledFieldset,
  isInternallyCheckedControl,
  reportValidityWithoutRevalidation,
  validityCheckWithoutRevalidation,
  willValidateControl,
} from "./field-validation";

const tagName = "ormo-field";
const labelSelector = "[data-ormo-field-label]";
const descriptionSelector = "[data-ormo-field-description]";
const errorSelector = "[data-ormo-field-error]";
const controlSelector = 'input:not([type="hidden"]), select, textarea';
const fieldGroupSelector = "ormo-checkbox-group, ormo-radio-group";

type OrmoFieldGroupElement = OrmoCheckboxGroupElement | OrmoRadioGroupElement;

interface FieldParts {
  control: FieldControlElement | undefined;
  controls: FieldControlElement[];
  group: OrmoFieldGroupElement | undefined;
  labels: HTMLLabelElement[];
  descriptions: HTMLElement[];
  errors: HTMLElement[];
}

const validityMatches: Exclude<FieldValidityMatch, boolean>[] = [
  "badInput",
  "customError",
  "patternMismatch",
  "rangeOverflow",
  "rangeUnderflow",
  "stepMismatch",
  "tooLong",
  "tooShort",
  "typeMismatch",
  "valid",
  "valueMissing",
];

function belongsToRoot(element: Element, root: HTMLElement): boolean {
  return element.closest(tagName) === root;
}

function getControlValue(control: FieldControlElement): string {
  if (
    control instanceof HTMLInputElement &&
    (control.type === "checkbox" || control.type === "radio")
  ) {
    return String(control.checked);
  }

  if (control instanceof HTMLInputElement && control.type === "file") {
    return Array.from(control.files ?? [])
      .map((file) => `${file.name}:${file.size}:${file.lastModified}`)
      .join("|");
  }

  return control.value;
}

function isControlFilled(control: FieldControlElement): boolean {
  if (control instanceof HTMLInputElement) {
    if (control.type === "checkbox" || control.type === "radio") {
      return control.checked;
    }

    if (control.type === "file") {
      return (control.files?.length ?? 0) > 0;
    }
  }

  if (control instanceof HTMLSelectElement && control.multiple) {
    return control.selectedOptions.length > 0;
  }

  return control.value !== "";
}

function normalizeValidationMode(
  value: string | undefined,
): FieldValidationMode {
  return value === "onBlur" || value === "onChange" ? value : "onSubmit";
}

function normalizeDebounceTime(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function isFieldGroup(
  element: Element | null | undefined,
): element is OrmoFieldGroupElement {
  return (
    element instanceof HTMLElement &&
    (element.localName === "ormo-checkbox-group" ||
      element.localName === "ormo-radio-group")
  );
}

function getGroupValue(group: OrmoFieldGroupElement): string {
  return Array.isArray(group.value)
    ? group.value.slice().sort().join("|")
    : (group.value ?? "");
}

function getGroupControls(group: OrmoFieldGroupElement): HTMLInputElement[] {
  const selector =
    group.localName === "ormo-radio-group"
      ? 'input[type="radio"]'
      : 'input[type="checkbox"]:not([data-ormo-checkbox-parent])';
  return Array.from(group.querySelectorAll<HTMLInputElement>(selector));
}

function getGroupControl(
  group: OrmoFieldGroupElement,
): HTMLInputElement | undefined {
  const controls = getGroupControls(group);
  return controls.find(willValidateControl) ?? controls[0];
}

function isGroupValidatable(group: OrmoFieldGroupElement): boolean {
  if (group.disabled || isInDisabledFieldset(group)) {
    return false;
  }
  const controls = getGroupControls(group);
  return controls.length === 0 || controls.some(willValidateControl);
}

function checkGroupValidityWithoutRevalidation(
  group: OrmoFieldGroupElement,
): boolean {
  const control = getGroupControl(group);
  return control
    ? validityCheckWithoutRevalidation(control, () => group.checkValidity())
    : group.checkValidity();
}

export function validateField(root: HTMLElement): void {
  if (!import.meta.env.DEV) {
    return;
  }

  const group = queryOwned(root, fieldGroupSelector).find(isFieldGroup);
  const controls = queryOwned(root, controlSelector)
    .filter(isFieldControl)
    .filter((control) => !control.closest(fieldGroupSelector));
  const labels = queryOwned<HTMLLabelElement>(root, labelSelector);

  if (group) {
    const groupName =
      group.localName === "ormo-radio-group" ? "RadioGroup" : "CheckboxGroup";

    if (labels.length > 0) {
      console.warn(
        `[Ormo Field] Use ${groupName}.Label for the group name. Field.Label targets a single control.`,
        root,
      );
    }

    if (root.hasAttribute("data-required")) {
      console.warn(
        group.localName === "ormo-radio-group"
          ? "[Ormo Field] Put required on RadioGroup.Root for group validation."
          : "[Ormo Field] Put required and requiredMessage on CheckboxGroup.Root for at-least-one validation.",
        root,
      );
    }

    return;
  }

  const control = controls[0];

  if (!control) {
    console.warn(
      "[Ormo Field] Add a native input, select, or textarea inside Field.Root.",
      root,
    );
    return;
  }

  if (controls.length > 1) {
    console.warn(
      "[Ormo Field] Field.Root owns only the first native control. Use one control per field, or a dedicated group primitive for radios and checkboxes.",
      root,
    );
  }

  if (
    labels.length === 0 &&
    !control.hasAttribute("aria-label") &&
    !control.hasAttribute("aria-labelledby")
  ) {
    console.warn(
      "[Ormo Field] Add Field.Label or an aria-label to the field control.",
      root,
    );
  }

  labels
    .filter((label) => label.htmlFor && label.htmlFor !== control.id)
    .forEach((label) => {
      console.warn(
        `[Ormo Field] Field.Label for="${label.htmlFor}" does not reference the owned control id="${control.id}".`,
        label,
      );
    });
}

function setOrRemoveAttribute(
  element: Element,
  name: string,
  value: string | null,
): void {
  if (value === null || value === "") {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
}

function setStateAttribute(
  elements: Element[],
  name: `data-${string}`,
  present: boolean,
): void {
  elements.forEach((element) => {
    if (element.hasAttribute(name) !== present) {
      element.toggleAttribute(name, present);
    }
  });
}

function statesEqual(left: FieldState, right: FieldState): boolean {
  return (Object.keys(left) as Array<keyof FieldState>).every(
    (key) => left[key] === right[key],
  );
}

function queryOwned<T extends Element>(
  root: HTMLElement,
  selector: string,
): T[] {
  return Array.from(root.querySelectorAll<T>(selector)).filter((element) =>
    belongsToRoot(element, root),
  );
}

export class OrmoField extends HTMLElement implements OrmoFieldElement {
  #controller: AbortController | undefined;
  #formController: AbortController | undefined;
  #boundForm: HTMLFormElement | undefined;
  #validationController: AbortController | undefined;
  #observer: MutationObserver | undefined;
  #debounceTimer: ReturnType<typeof setTimeout> | undefined;
  #control: FieldControlElement | undefined;
  #group: OrmoFieldGroupElement | undefined;
  #initialValue = "";
  #initialized = false;
  #invalidOverride = false;
  #originalAriaInvalid: string | null = null;
  #managedAriaInvalid: string | null | undefined;
  #authoredDescribedByIds = new Set<string>();
  #managedDescribedByIds = new Set<string>();
  #managedLabels = new Set<HTMLLabelElement>();
  #autoMessageErrors = new WeakMap<HTMLElement, boolean>();
  #focused = false;
  #touched = false;
  #validated = false;
  #validating = false;
  #validationFailed = false;
  #validator: FieldValidator | undefined;
  #validatorApplied = false;
  #validatorGeneration = 0;
  #activeValidationTrigger: FieldValidationTrigger | undefined;
  #previousState: FieldState | undefined;

  connectedCallback(): void {
    if (!this.#initialized) {
      this.#invalidOverride = this.hasAttribute("data-invalid");
    }

    this.#controller?.abort();
    this.#controller = new AbortController();
    const { signal } = this.#controller;

    this.addEventListener("input", this.#handleInput, { signal });
    this.addEventListener("change", this.#handleGroupChange, { signal });
    this.addEventListener("ormo:value-change", this.#handleGroupChange, {
      signal,
    });
    this.addEventListener("focusin", this.#handleFocusIn, { signal });
    this.addEventListener("focusout", this.#handleFocusOut, { signal });
    this.addEventListener("invalid", this.#handleInvalid, {
      capture: true,
      signal,
    });

    const parts = this.#getParts();
    this.#syncTarget(parts.control, parts.group);
    this.#prepareRelationships(parts);
    this.#bindForm();
    this.#applyState();

    if (import.meta.env.DEV) {
      validateField(this);
    }

    this.#observer?.disconnect();
    this.#observer = new MutationObserver(this.#handleMutations);
    this.#observer.observe(this, {
      attributeFilter: [
        "aria-describedby",
        "aria-invalid",
        "data-disabled",
        "data-match",
        "data-name",
        "data-required",
        "disabled",
        "for",
        "id",
        "name",
        "readonly",
        "required",
      ],
      attributes: true,
      childList: true,
      subtree: true,
    });
    for (
      let ancestor = this.parentElement?.closest("fieldset");
      ancestor;
      ancestor = ancestor.parentElement?.closest("fieldset")
    ) {
      this.#observer.observe(ancestor, {
        attributeFilter: ["disabled"],
        attributes: true,
      });
    }
    this.#initialized = true;
  }

  disconnectedCallback(): void {
    this.#controller?.abort();
    this.#controller = undefined;
    this.#formController?.abort();
    this.#formController = undefined;
    this.#unbindForm();
    this.#observer?.disconnect();
    this.#observer = undefined;
    this.#cancelValidation();
  }

  get state(): FieldState {
    return { ...this.#getState(this.#getParts()) };
  }

  get invalid(): boolean {
    return this.state.invalid;
  }

  set invalid(value: boolean) {
    this.#invalidOverride = value;
    this.#applyState();
  }

  get disabled(): boolean {
    return this.state.disabled;
  }

  set disabled(value: boolean) {
    const target = this.#group ?? this.#control;
    if (target) target.disabled = value;
    this.#applyState();
  }

  get name(): string {
    return (this.#group ?? this.#control)?.name ?? "";
  }

  set name(value: string) {
    const target = this.#group ?? this.#control;
    if (target) target.name = value;
    this.#applyState();
  }

  get required(): boolean {
    return (this.#group ?? this.#control)?.required ?? false;
  }

  set required(value: boolean) {
    const target = this.#group ?? this.#control;
    if (target) target.required = value;
    this.#applyState();
  }

  get readOnly(): boolean {
    return this.#control && "readOnly" in this.#control
      ? this.#control.readOnly
      : false;
  }

  set readOnly(value: boolean) {
    if (this.#control && "readOnly" in this.#control) {
      this.#control.readOnly = value;
    }
    this.#applyState();
  }

  get validationBubble(): FieldValidationBubble {
    return this.dataset.validationBubble === "none" ? "none" : "native";
  }

  set validationBubble(value: FieldValidationBubble) {
    if (value === "none") {
      this.dataset.validationBubble = "none";
    } else {
      delete this.dataset.validationBubble;
    }
  }

  get validationMode(): FieldValidationMode {
    return normalizeValidationMode(this.dataset.validationMode);
  }

  set validationMode(value: FieldValidationMode) {
    this.dataset.validationMode = normalizeValidationMode(value);
  }

  get validationDebounceTime(): number {
    return normalizeDebounceTime(this.dataset.validationDebounceTime);
  }

  set validationDebounceTime(value: number) {
    if (value > 0) {
      this.dataset.validationDebounceTime = String(value);
    } else {
      delete this.dataset.validationDebounceTime;
    }
  }

  get validator(): FieldValidator | undefined {
    return this.#validator;
  }

  set validator(value: FieldValidator | undefined) {
    this.#cancelValidation();
    this.#validator = value;
    this.#clearValidatorError();

    if (value && this.#validated) {
      void this.#runValidator("programmatic").then(() =>
        this.#applyState("programmatic"),
      );
    }

    this.#applyState();
  }

  #validatorControl(): FieldControlElement | undefined {
    const candidate =
      this.#control ?? (this.#group && getGroupControl(this.#group));
    return candidate && isFieldControl(candidate) ? candidate : undefined;
  }

  setError(message: string | null): void {
    this.#cancelValidation();
    const control = this.#validatorControl();

    if (!control) {
      this.#invalidOverride = Boolean(message);
    } else if (message) {
      this.#validated = true;
      this.#validationFailed = false;
      control.setCustomValidity(message);
      this.#validatorApplied = true;
    } else {
      this.#clearValidatorError();
    }

    this.#applyState("programmatic");
  }

  async validate(
    trigger: FieldValidationTrigger = "programmatic",
  ): Promise<boolean> {
    this.#clearDebounce();
    if (!this.#group && !this.#control) {
      return true;
    }

    const previousTrigger = this.#activeValidationTrigger;
    this.#activeValidationTrigger = trigger;

    try {
      if (!this.#canValidate()) {
        this.#cancelValidation();
        this.#clearValidatorError();
        this.#applyState(trigger);
        return !this.state.invalid;
      }

      this.#validated = true;
      const validationSucceeded = await this.#runValidator(trigger);
      const valid = this.#group
        ? checkGroupValidityWithoutRevalidation(this.#group)
        : checkValidityWithoutRevalidation(this.#control!);
      this.#applyState(trigger);
      return validationSucceeded && valid && !this.state.invalid;
    } finally {
      this.#activeValidationTrigger = previousTrigger;
    }
  }

  #canValidate(): boolean {
    if (this.#group) {
      return isGroupValidatable(this.#group);
    }
    return this.#control !== undefined && willValidateControl(this.#control);
  }

  #getParts(): FieldParts {
    const group = queryOwned(this, fieldGroupSelector).find(isFieldGroup);
    const controls = queryOwned(this, controlSelector)
      .filter(isFieldControl)
      .filter((control) => !group || !control.closest(fieldGroupSelector));

    return {
      control: group ? undefined : controls[0],
      controls,
      group,
      labels: queryOwned<HTMLLabelElement>(this, labelSelector),
      descriptions: queryOwned<HTMLElement>(this, descriptionSelector),
      errors: queryOwned<HTMLElement>(this, errorSelector),
    };
  }

  #resetTargetState(): void {
    this.#managedDescribedByIds.clear();
    this.#authoredDescribedByIds.clear();
    this.#touched = false;
    this.#validated = false;
    this.#focused = false;
    this.#validatorApplied = false;
    this.#validationFailed = false;
    this.#cancelValidation();
  }

  #releaseTarget(
    target: HTMLElement | undefined,
    originalAriaInvalid: string | null,
  ): void {
    if (!target) {
      return;
    }

    setOrRemoveAttribute(target, "aria-invalid", originalAriaInvalid);
    setOrRemoveAttribute(
      target,
      "aria-describedby",
      Array.from(this.#authoredDescribedByIds).join(" "),
    );
  }

  #syncTarget(
    control: FieldControlElement | undefined,
    group: OrmoFieldGroupElement | undefined,
  ): boolean {
    const nextControl = group ? undefined : control;
    if (group === this.#group && nextControl === this.#control) {
      return false;
    }

    if (this.#group) {
      this.#clearValidatorError();
    }
    this.#releaseTarget(
      this.#group ?? this.#control,
      this.#originalAriaInvalid,
    );
    this.#group = group;
    this.#control = nextControl;
    this.#resetTargetState();
    this.#managedAriaInvalid = undefined;

    const target = group ?? nextControl;
    if (!target) {
      this.#initialValue = "";
      this.#originalAriaInvalid = null;
      return true;
    }

    this.#initialValue = group
      ? getGroupValue(group)
      : getControlValue(nextControl!);
    this.#originalAriaInvalid = target.hasAttribute(
      "data-ormo-field-inherited-invalid",
    )
      ? null
      : target.getAttribute("aria-invalid");
    this.#authoredDescribedByIds = new Set(
      getRelationshipTokens(target.getAttribute("aria-describedby")),
    );
    this.#focused = group
      ? group.contains(group.ownerDocument.activeElement)
      : nextControl === nextControl?.ownerDocument.activeElement;
    return true;
  }

  #prepareRelationships(parts: FieldParts): void {
    const { control, group, labels, descriptions, errors } = parts;
    const describedTarget = group ?? control;

    if (!describedTarget) {
      return;
    }

    prepareFieldRelationshipIds({
      root: this,
      control,
      group,
      labels,
      descriptions,
      errors,
      managedLabels: this.#managedLabels,
    });

    this.#authoredDescribedByIds = new Set(
      getRelationshipTokens(
        describedTarget.getAttribute("aria-describedby"),
      ).filter((id) => !this.#managedDescribedByIds.has(id)),
    );

    this.#syncDescribedBy(parts);
  }

  #syncDescribedBy(parts: FieldParts): void {
    const { control, group, descriptions, errors } = parts;
    const describedTarget = group ?? control;

    if (!describedTarget) {
      return;
    }

    const visibleErrors = errors.filter((error) => !error.hidden);

    this.#managedDescribedByIds = setDescribedBy(
      describedTarget,
      this.#authoredDescribedByIds,
      [...descriptions, ...visibleErrors],
    );
  }

  #bindForm(): void {
    this.#formController?.abort();
    this.#formController = new AbortController();
    this.#unbindForm();
    const form = this.#control?.form ?? this.#group?.form;

    if (!form) {
      return;
    }

    this.#boundForm = form;
    registerField(form, this, reportValidityWithoutRevalidation);
    form.addEventListener("reset", this.#handleReset, {
      signal: this.#formController.signal,
    });
  }

  #unbindForm(): void {
    if (!this.#boundForm) {
      return;
    }

    unregisterField(this.#boundForm, this);
    this.#boundForm = undefined;
  }

  #clearDebounce(): void {
    if (this.#debounceTimer !== undefined) {
      clearTimeout(this.#debounceTimer);
      this.#debounceTimer = undefined;
    }
  }

  #cancelValidation(): void {
    this.#clearDebounce();
    this.#validationController?.abort();
    this.#validationController = undefined;
    this.#validatorGeneration += 1;
    this.#validating = false;
  }

  #clearValidatorError(): void {
    const validatorControl = this.#validatorControl();
    if (this.#validatorApplied && validatorControl) {
      validatorControl.setCustomValidity("");
      this.#validatorApplied = false;
    }
    this.#validationFailed = false;
  }

  async #runValidator(trigger: FieldValidationTrigger): Promise<boolean> {
    const control = this.#control;
    const group = this.#group;

    if ((!control && !group) || !this.#validator) {
      this.#validating = false;
      return true;
    }

    if (
      (control && !willValidateControl(control)) ||
      (group && !isGroupValidatable(group))
    ) {
      this.#clearValidatorError();
      this.#validating = false;
      return true;
    }

    this.#validationController?.abort();
    const controller = new AbortController();
    this.#validationController = controller;
    const generation = ++this.#validatorGeneration;
    const value = group
      ? getGroupValue(group)
      : getControlValue(control as FieldControlElement);
    // Group fields pass the first member as the control argument when present.
    const validatorControl = this.#validatorControl();

    if (!validatorControl) {
      this.#validating = false;
      return true;
    }

    if (this.#validatorApplied) {
      validatorControl.setCustomValidity("");
      this.#validatorApplied = false;
    }
    this.#validationFailed = false;

    try {
      const result = this.#validator(
        value,
        validatorControl,
        getValidatorContext(validatorControl, controller.signal, trigger),
      );
      const isPromise =
        result !== null &&
        result !== undefined &&
        typeof result === "object" &&
        "then" in result;

      if (isPromise) {
        this.#validating = true;
        this.#applyState(trigger);
      }

      const message = isPromise
        ? await Promise.resolve(result)
        : (result as string | null | undefined);

      if (
        controller.signal.aborted ||
        generation !== this.#validatorGeneration ||
        (control && control !== this.#control) ||
        (group && group !== this.#group)
      ) {
        return false;
      }

      if (
        (control && !willValidateControl(control)) ||
        (group && !isGroupValidatable(group))
      ) {
        this.#clearValidatorError();
        return true;
      }

      validatorControl.setCustomValidity(message ?? "");
      this.#validatorApplied = true;
      return true;
    } catch (error) {
      if (
        controller.signal.aborted ||
        generation !== this.#validatorGeneration
      ) {
        return false;
      }

      this.#validationFailed = true;
      this.dispatchEvent(
        new CustomEvent("ormo:field-validation-error", {
          bubbles: true,
          composed: true,
          detail: { control: validatorControl, error, value },
        }),
      );
      return false;
    } finally {
      if (generation === this.#validatorGeneration) {
        this.#validating = false;
        if (this.#validationController === controller) {
          this.#validationController = undefined;
        }
      }
    }
  }

  #scheduleValidation(trigger: FieldValidationTrigger): void {
    this.#clearDebounce();

    const debounceTime = this.validationDebounceTime;

    if (debounceTime > 0 && this.validationMode === "onChange") {
      this.#debounceTimer = setTimeout(() => {
        this.#debounceTimer = undefined;
        void this.#runValidator(trigger).then(() => this.#applyState(trigger));
      }, debounceTime);
      return;
    }

    void this.#runValidator(trigger).then(() => this.#applyState(trigger));
  }

  #getState(parts: FieldParts): FieldState {
    const { control, group } = parts;
    const disabled = Boolean(
      group
        ? group.disabled || isInDisabledFieldset(group)
        : control
          ? control.disabled || isInDisabledFieldset(control)
          : false,
    );
    const controlValidatable =
      control !== undefined && willValidateControl(control);
    const groupValidatable = group !== undefined && isGroupValidatable(group);
    const canValidate = group ? groupValidatable : controlValidatable;
    const groupInvalid = groupValidatable && this.#validated && !group.valid;
    const invalid =
      this.#invalidOverride ||
      this.#originalAriaInvalid === "true" ||
      (canValidate &&
        (this.#validationFailed ||
          groupInvalid ||
          (this.#validated &&
            !this.#validating &&
            controlValidatable &&
            !control.validity.valid)));

    return {
      disabled,
      dirty: group
        ? getGroupValue(group) !== this.#initialValue
        : control
          ? getControlValue(control) !== this.#initialValue
          : false,
      filled: group
        ? getGroupValue(group) !== ""
        : control
          ? isControlFilled(control)
          : false,
      focused: group || control ? this.#focused : false,
      invalid,
      touched: this.#touched,
      valid: canValidate && this.#validated && !this.#validating && !invalid,
      validating: this.#validating,
    };
  }

  #errorMatches(
    error: HTMLElement,
    control: FieldControlElement | undefined,
    state: FieldState,
  ): boolean {
    const match = error.dataset.match;

    if (match === "true") {
      return true;
    }

    if (match === "false") {
      return false;
    }

    if (!match) {
      return state.invalid;
    }

    const validityMatch = match as Exclude<FieldValidityMatch, boolean>;

    if (!control || !validityMatches.includes(validityMatch)) {
      return false;
    }

    if (match === "valid") {
      return state.valid;
    }

    return (
      state.invalid &&
      control.validity[match as Exclude<FieldValidityMatch, boolean | "valid">]
    );
  }

  #applyState(trigger?: FieldValidationTrigger): void {
    const parts = this.#getParts();
    const { control, group, labels, descriptions, errors } = parts;

    if (this.#syncTarget(control, group)) {
      this.#prepareRelationships(parts);
      this.#bindForm();
    }

    const state = this.#getState(parts);
    const stateElements: Element[] = [
      this,
      ...labels,
      ...descriptions,
      ...errors,
      ...(control ? [control] : []),
      ...(group ? [group] : []),
    ];

    for (const [key, value] of Object.entries(state) as Array<
      [keyof FieldState, boolean]
    >) {
      setStateAttribute(stateElements, `data-${key}`, value);
    }

    const target = group ?? control;
    if (target) {
      const ariaInvalid = state.invalid ? "true" : this.#originalAriaInvalid;
      if (target.getAttribute("aria-invalid") !== ariaInvalid) {
        this.#managedAriaInvalid = ariaInvalid;
        setOrRemoveAttribute(target, "aria-invalid", ariaInvalid);
      }
    }

    const validityControl = control ?? (group && getGroupControl(group));

    errors.forEach((error) => {
      if (!error.hasAttribute("role")) {
        error.setAttribute("role", "alert");
      }

      let autoMessage = this.#autoMessageErrors.get(error);
      if (autoMessage === undefined) {
        autoMessage =
          error.children.length === 0 &&
          (error.textContent?.trim() ?? "") === "";
        this.#autoMessageErrors.set(error, autoMessage);
      }

      const validControl =
        validityControl && isFieldControl(validityControl)
          ? validityControl
          : undefined;
      error.hidden = !this.#errorMatches(error, validControl, state);

      if (autoMessage) {
        const message = error.hidden
          ? ""
          : (validControl?.validationMessage ?? "");
        if (error.textContent !== message) {
          error.textContent = message;
        }
      }
    });

    this.#syncDescribedBy(parts);

    if (
      this.#previousState &&
      !statesEqual(this.#previousState, state) &&
      this.isConnected
    ) {
      const detail =
        trigger !== undefined
          ? { state: { ...state }, trigger }
          : { state: { ...state } };
      this.dispatchEvent(
        new CustomEvent("ormo:field-state-change", {
          bubbles: true,
          composed: true,
          detail,
        }),
      );
    }

    this.#previousState = { ...state };
  }

  #isControlEvent(event: Event): boolean {
    return event.target === this.#control;
  }

  #isGroupEvent(event: Event): boolean {
    const group = this.#group;
    if (!group) {
      return false;
    }

    const target = event.target;
    return (
      target instanceof Node && (target === group || group.contains(target))
    );
  }

  #handleValueChange(): void {
    const canValidate = this.#canValidate();
    if (!this.#validator && this.#validatorApplied) {
      this.#clearValidatorError();
    }
    if (canValidate && this.validationMode === "onChange") {
      this.#validated = true;
    }
    if (canValidate && this.#validated) {
      this.#scheduleValidation("change");
    }
    this.#applyState(canValidate && this.#validated ? "change" : undefined);
  }

  #handleInput = (event: Event): void => {
    if (this.#isControlEvent(event)) {
      this.#handleValueChange();
    }
  };

  #handleGroupChange = (event: Event): void => {
    if (!this.#group || !this.#isGroupEvent(event) || event.type === "change") {
      return;
    }
    this.#handleValueChange();
  };

  #handleFocusIn = (event: FocusEvent): void => {
    if (this.#isControlEvent(event) || this.#isGroupEvent(event)) {
      this.#focused = true;
      this.#applyState();
    }
  };

  #handleFocusOut = (event: FocusEvent): void => {
    if (!this.#isControlEvent(event)) {
      const related = event.relatedTarget;
      if (
        !this.#isGroupEvent(event) ||
        (this.#group &&
          related instanceof Node &&
          this.#group.contains(related))
      ) {
        return;
      }
    }

    this.#focused = false;
    this.#touched = true;
    const shouldValidate =
      this.validationMode === "onBlur" && this.#canValidate();

    if (shouldValidate) {
      this.#validated = true;
      this.#clearDebounce();
      void this.#runValidator("blur").then(() => this.#applyState("blur"));
    }

    this.#applyState(shouldValidate ? "blur" : undefined);
  };

  #handleInvalid = (event: Event): void => {
    if (
      (!this.#isControlEvent(event) && !this.#isGroupEvent(event)) ||
      !this.#canValidate()
    ) {
      return;
    }

    const suppressBubble = this.validationBubble === "none";
    if (suppressBubble) {
      event.preventDefault();
    }

    this.#touched = true;
    this.#validated = true;
    this.#clearDebounce();

    if (
      event.target instanceof Element &&
      isFieldControl(event.target) &&
      isInternallyCheckedControl(event.target)
    ) {
      this.#applyState(this.#activeValidationTrigger);
      return;
    }

    if (suppressBubble && this.#boundForm) {
      scheduleInvalidFocus(this.#boundForm);
    }

    void this.#runValidator("submit").then(() => this.#applyState("submit"));
    this.#applyState("submit");
  };

  #handleReset = (): void => {
    queueMicrotask(() => {
      const control = this.#control;
      const group = this.#group;

      if (!control && !group) {
        return;
      }

      this.#cancelValidation();
      this.#clearValidatorError();

      this.#initialValue = group
        ? getGroupValue(group)
        : getControlValue(control as FieldControlElement);
      this.#touched = false;
      this.#validated = false;
      this.#focused = group
        ? group.contains(group.ownerDocument.activeElement)
        : control === control?.ownerDocument.activeElement;
      this.#applyState();
    });
  };

  #handleMutations = (records: MutationRecord[]): void => {
    const target = this.#group ?? this.#control;
    if (
      target &&
      records.some(
        (record) =>
          record.target === target && record.attributeName === "aria-invalid",
      )
    ) {
      const value = target.getAttribute("aria-invalid");
      if (value !== this.#managedAriaInvalid) {
        this.#originalAriaInvalid = value;
      }
      this.#managedAriaInvalid = undefined;
    }

    const parts = this.#getParts();
    if (this.#syncTarget(parts.control, parts.group)) {
      this.#bindForm();
    }

    this.#prepareRelationships(parts);
    this.#applyState();

    if (import.meta.env.DEV) {
      validateField(this);
    }
  };
}

if (!customElements.get(tagName)) {
  customElements.define(tagName, OrmoField);
}
