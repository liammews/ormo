import type {
  MultiSelectAlign,
  MultiSelectBeforeValueChangeDetail,
  MultiSelectChangeReason,
  MultiSelectOpenChangeDetail,
  MultiSelectOpenChangeReason,
  MultiSelectSide,
  MultiSelectValueChangeDetail,
} from "../components/multi-select/types";
import { moveCollectionItem } from "./collection-navigation";
import { restoreFocus } from "./focus";
import { endingStyleAttribute, PopupTransition } from "./popup-transition";
import { Typeahead } from "./typeahead";
import { ensureUniqueId } from "./unique-id";
import "./multi-select.css";

const tagName = "ormo-multi-select";
const controlSelector = "[data-ormo-multi-select-control]";
const triggerSelector = "[data-ormo-multi-select-trigger]";
const contentSelector = "[data-ormo-multi-select-content]";
const valueSelector = "[data-ormo-multi-select-value]";
const itemSelector = "[data-ormo-multi-select-item]";
const clearSelector = "[data-ormo-multi-select-clear]";
const groupSelector = "[data-ormo-multi-select-group]";
const groupLabelSelector = "[data-ormo-multi-select-group-label]";

function ownedAll<T extends Element = HTMLElement>(
  root: HTMLElement,
  selector: string,
): T[] {
  return Array.from(root.querySelectorAll<T>(selector)).filter(
    (element) => element.closest(tagName) === root,
  );
}

function owned<T extends Element = HTMLElement>(
  root: HTMLElement,
  selector: string,
): T | undefined {
  return ownedAll<T>(root, selector)[0];
}

let generatedId = 0;

export interface MultiSelectPositionerContext {
  root: HTMLElement;
  trigger: HTMLElement;
  content: HTMLElement;
  side: MultiSelectSide;
  align: MultiSelectAlign;
  sideOffset: number;
}

export type MultiSelectPositionerCleanup = () => void;
export type MultiSelectPositioner = (
  context: MultiSelectPositionerContext,
) => MultiSelectPositionerCleanup | void;

const floatingPositionerKey = "__ormoMultiSelectFloatingPositioner";
type MultiSelectGlobalRegistry = typeof globalThis & {
  [floatingPositionerKey]?: MultiSelectPositioner;
};

function getFloatingPositioner(): MultiSelectPositioner | undefined {
  return (globalThis as MultiSelectGlobalRegistry)[floatingPositionerKey];
}

export function registerMultiSelectFloatingPositioner(
  positioner: MultiSelectPositioner,
): void {
  (globalThis as MultiSelectGlobalRegistry)[floatingPositionerKey] = positioner;
}

function isOpen(content: HTMLElement): boolean {
  try {
    return (
      content.matches(":popover-open") || content.hasAttribute("data-open")
    );
  } catch {
    return content.hasAttribute("data-open");
  }
}

function parseSide(value: string | undefined): MultiSelectSide {
  return value === "top" ||
    value === "right" ||
    value === "bottom" ||
    value === "left"
    ? value
    : "bottom";
}

function parseAlign(value: string | undefined): MultiSelectAlign {
  return value === "center" || value === "end" ? value : "start";
}

function parseSideOffset(content: HTMLElement): number {
  const parsed = Number.parseFloat(
    content.style.getPropertyValue("--ormo-multi-select-side-offset"),
  );
  return Number.isFinite(parsed) ? parsed : 0;
}

function itemValue(item: HTMLElement): string {
  return item.dataset.value ?? "";
}

function itemText(item: HTMLElement): string {
  return (item.dataset.textValue || item.textContent || "").trim();
}

function isItemDisabled(item: HTMLElement): boolean {
  return item.hasAttribute("data-disabled");
}

export function validateMultiSelect(root: HTMLElement): void {
  if (!import.meta.env.DEV) return;

  const trigger = owned<HTMLElement>(root, triggerSelector);
  const content = owned<HTMLElement>(root, contentSelector);
  const items = ownedAll<HTMLElement>(root, itemSelector);

  if (!trigger) {
    console.warn(
      "[Ormo MultiSelect] Add MultiSelect.Trigger inside a custom MultiSelect.Root.",
      root,
    );
  } else if (
    !trigger.hasAttribute("aria-label") &&
    !trigger.hasAttribute("aria-labelledby") &&
    !owned<HTMLSelectElement>(root, controlSelector)?.labels?.length
  ) {
    console.warn(
      "[Ormo MultiSelect] Give MultiSelect.Trigger an accessible name or label the MultiSelect.Root control.",
      root,
    );
  }

  if (!content) {
    console.warn(
      "[Ormo MultiSelect] Add MultiSelect.Content inside a custom MultiSelect.Root.",
      root,
    );
  }

  if (items.length === 0) {
    console.warn("[Ormo MultiSelect] Add at least one MultiSelect.Item.", root);
  }

  if (
    root.getAttribute("data-positioning") === "floating" &&
    !getFloatingPositioner()
  ) {
    console.warn(
      '[Ormo MultiSelect] positioning="floating" requires `import "@ormo/primitives/multi-select/floating"`. Keeping CSS Anchor Positioning until the floating entry is loaded.',
      root,
    );
  }

  for (const group of ownedAll<HTMLElement>(root, groupSelector)) {
    if (!group.querySelector(groupLabelSelector)) {
      console.warn(
        "[Ormo MultiSelect] Every MultiSelect.Group needs a MultiSelect.GroupLabel.",
        group,
      );
    }
  }

  for (const clear of ownedAll<HTMLButtonElement>(root, clearSelector)) {
    if (
      !clear.textContent?.trim() &&
      !clear.hasAttribute("aria-label") &&
      !clear.hasAttribute("aria-labelledby")
    ) {
      console.warn(
        "[Ormo MultiSelect] Give MultiSelect.Clear visible text or an accessible name.",
        clear,
      );
    }
  }
}

export class OrmoMultiSelect extends HTMLElement {
  #controller: AbortController | undefined;
  #observer: MutationObserver | undefined;
  #resetTimer: ReturnType<typeof setTimeout> | undefined;
  #activeItem: HTMLElement | undefined;
  #transition = new PopupTransition();
  #typeahead = new Typeahead();
  #pendingOpenReason: MultiSelectOpenChangeReason = "programmatic";
  #positionerCleanup: MultiSelectPositionerCleanup | undefined;
  #authoredAttributes = new Map<Element, Map<string, string | null>>();
  #authoredValueNodes = new Map<HTMLElement, Node[]>();

  connectedCallback(): void {
    this.#snapshotAttributes(this, [
      "id",
      "data-enhanced",
      "data-state",
      "data-open",
      "data-count",
      "data-has-value",
      "data-clear-hovered",
    ]);
    this.#controller?.abort();
    this.#controller = new AbortController();
    this.#prepare();

    this.addEventListener("click", this.#handleClick, {
      signal: this.#controller.signal,
    });
    this.addEventListener("keydown", this.#handleKeyDown, {
      signal: this.#controller.signal,
    });
    this.addEventListener("pointermove", this.#handlePointerMove, {
      signal: this.#controller.signal,
    });
    this.addEventListener("pointerover", this.#handleClearHover, {
      signal: this.#controller.signal,
    });
    this.addEventListener("pointerout", this.#handleClearHover, {
      signal: this.#controller.signal,
    });
    this.addEventListener("focusin", this.#handleClearHover, {
      signal: this.#controller.signal,
    });
    this.addEventListener("focusout", this.#handleClearHover, {
      signal: this.#controller.signal,
    });
    this.addEventListener("toggle", this.#handleToggle, {
      capture: true,
      signal: this.#controller.signal,
    });
    for (const type of ["input", "change"]) {
      this.addEventListener(type, this.#handleNativeChange, {
        signal: this.#controller.signal,
      });
    }
    this.addEventListener("focus", this.#redirectControlFocus, {
      capture: true,
      signal: this.#controller.signal,
    });
    this.addEventListener("invalid", this.#handleInvalid, {
      capture: true,
      signal: this.#controller.signal,
    });
    this.ownerDocument.addEventListener("reset", this.#handleFormReset, {
      capture: true,
      signal: this.#controller.signal,
    });
    this.ownerDocument.addEventListener(
      "astro:before-swap",
      this.#handleBeforeSwap,
      { signal: this.#controller.signal },
    );

    this.#observer?.disconnect();
    this.#observer = new MutationObserver((records) => {
      const relevant = records.some((record) => {
        const target =
          record.target instanceof Element
            ? record.target
            : record.target.parentElement;
        if (!target || target.closest(tagName) !== this) return false;
        if (record.type === "attributes") {
          return (
            target === this ||
            target === this.#control ||
            target.matches(itemSelector)
          );
        }
        return (
          !target.closest(valueSelector) && !target.closest(controlSelector)
        );
      });
      if (!relevant) return;
      this.#rebuildControlOptions();
      this.#prepare();
    });
    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        "data-value",
        "data-text-value",
        "data-disabled",
        "data-readonly",
        "required",
      ],
    });
  }

  disconnectedCallback(): void {
    this.#transition.clear();
    this.#hide("programmatic");
    this.#controller?.abort();
    this.#controller = undefined;
    this.#observer?.disconnect();
    this.#observer = undefined;
    this.#stopPositioner();
    this.#typeahead.clear();
    clearTimeout(this.#resetTimer);
    this.#resetTimer = undefined;
    this.#restoreAuthoredState();
  }

  get value(): string[] {
    return Array.from(this.#control?.options ?? [])
      .filter((option) => option.selected)
      .map((option) => option.value);
  }

  set value(value: string[]) {
    this.#setValue(value, "programmatic", false);
  }

  get disabled(): boolean {
    return this.hasAttribute("data-disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("data-disabled", Boolean(value));
    this.#prepare();
  }

  get readOnly(): boolean {
    return this.hasAttribute("data-readonly");
  }

  set readOnly(value: boolean) {
    this.toggleAttribute("data-readonly", Boolean(value));
    this.#prepare();
  }

  get open(): boolean {
    return this.#content ? isOpen(this.#content) : false;
  }

  show(): void {
    this.#show("programmatic");
  }

  hide(): void {
    this.#hide("programmatic");
  }

  toggle(force?: boolean): void {
    if (force === true || (force === undefined && !this.open)) this.show();
    else if (force === false || force === undefined) this.hide();
  }

  get #control(): HTMLSelectElement | undefined {
    return owned<HTMLSelectElement>(this, controlSelector) ?? undefined;
  }

  get #trigger(): HTMLButtonElement | undefined {
    return owned<HTMLButtonElement>(this, triggerSelector) ?? undefined;
  }

  get #content(): HTMLElement | undefined {
    return owned<HTMLElement>(this, contentSelector) ?? undefined;
  }

  get #items(): HTMLElement[] {
    return ownedAll(this, itemSelector);
  }

  get #enabledItems(): HTMLElement[] {
    return this.#items.filter((item) => !isItemDisabled(item));
  }

  #prepare(): void {
    const control = this.#control;
    const trigger = this.#trigger;
    const content = this.#content;
    if (!control || !trigger || !content) {
      this.removeAttribute("data-enhanced");
      validateMultiSelect(this);
      return;
    }

    this.#snapshotAttributes(control, [
      "id",
      "disabled",
      "tabindex",
      "aria-hidden",
    ]);
    this.#snapshotAttributes(trigger, [
      "id",
      "aria-controls",
      "popovertarget",
      "aria-expanded",
      "aria-labelledby",
      "aria-activedescendant",
      "aria-invalid",
      "disabled",
      "data-disabled",
      "data-readonly",
      "data-state",
      "data-open",
      "data-placeholder",
      "data-count",
      "data-has-value",
      "data-clear-hovered",
      "style",
    ]);
    this.#snapshotAttributes(content, [
      "id",
      "aria-labelledby",
      "aria-required",
      "aria-activedescendant",
      "aria-invalid",
      "aria-readonly",
      "hidden",
      "data-disabled",
      "data-readonly",
      "data-state",
      "data-open",
      "data-ormo-multi-select-positioning",
      "data-resolved-side",
      "data-resolved-align",
      "style",
    ]);
    for (const label of Array.from(control.labels ?? [])) {
      this.#snapshotAttributes(label, ["id"]);
    }
    for (const item of this.#items) {
      this.#snapshotAttributes(item, [
        "id",
        "aria-selected",
        "data-selected",
        "data-highlighted",
        "aria-disabled",
      ]);
    }
    for (const clear of ownedAll(this, clearSelector)) {
      this.#snapshotAttributes(clear, ["disabled", "data-disabled", "hidden"]);
    }
    const valuePart = owned<HTMLElement>(this, valueSelector);
    if (valuePart) {
      this.#snapshotAttributes(valuePart, [
        "data-placeholder",
        "data-count",
        "data-has-value",
      ]);
      if (!this.#authoredValueNodes.has(valuePart)) {
        this.#authoredValueNodes.set(
          valuePart,
          Array.from(valuePart.childNodes),
        );
      }
    }

    const baseId = ensureUniqueId(this, `ormo-multi-select-${++generatedId}`);
    ensureUniqueId(control, `${baseId}-control`);
    ensureUniqueId(trigger, `${baseId}-trigger`);
    ensureUniqueId(content, `${baseId}-content`);

    trigger.setAttribute("aria-controls", content.id);
    // Treat trigger presses as inside the popover for native light dismissal.
    trigger.setAttribute("popovertarget", content.id);
    trigger.setAttribute("aria-expanded", this.open ? "true" : "false");
    content.setAttribute("aria-required", control.required ? "true" : "false");
    if (
      !content.hasAttribute("aria-label") &&
      !content.hasAttribute("aria-labelledby")
    ) {
      content.setAttribute("aria-labelledby", trigger.id);
    }

    const labels = Array.from(control.labels ?? []);
    for (const [index, label] of labels.entries()) {
      if (!label.id) label.id = `${baseId}-label-${index + 1}`;
    }
    if (
      labels.length &&
      !trigger.hasAttribute("aria-label") &&
      !trigger.hasAttribute("aria-labelledby")
    ) {
      trigger.setAttribute(
        "aria-labelledby",
        labels.map((label) => label.id).join(" "),
      );
    }

    const disabled = this.disabled;
    const readOnly = this.readOnly;
    if (disabled || readOnly) this.#hide("programmatic");
    if (readOnly) trigger.removeAttribute("popovertarget");
    control.disabled = disabled;
    trigger.disabled = disabled;
    trigger.toggleAttribute("data-disabled", disabled);
    trigger.toggleAttribute("data-readonly", readOnly);
    content.toggleAttribute("data-disabled", disabled);
    content.toggleAttribute("data-readonly", readOnly);
    if (readOnly) content.setAttribute("aria-readonly", "true");
    else content.removeAttribute("aria-readonly");

    const anchorName = `--${baseId}-anchor`;
    trigger.style.setProperty("anchor-name", anchorName);
    content.style.setProperty("--ormo-multi-select-anchor", anchorName);

    for (const [index, item] of this.#items.entries()) {
      ensureUniqueId(item, `${baseId}-item-${index + 1}`);
    }

    control.tabIndex = -1;
    control.setAttribute("aria-hidden", "true");
    this.setAttribute("data-enhanced", "");
    this.#synchronizeValue();
    if (
      this.open &&
      (!this.#activeItem || !this.#enabledItems.includes(this.#activeItem))
    ) {
      this.#highlight(this.#enabledItems[0]);
    }
    validateMultiSelect(this);
  }

  #snapshotAttributes(element: Element, names: string[]): void {
    let snapshot = this.#authoredAttributes.get(element);
    if (!snapshot) {
      snapshot = new Map();
      this.#authoredAttributes.set(element, snapshot);
    }
    for (const name of names) {
      if (!snapshot.has(name)) snapshot.set(name, element.getAttribute(name));
    }
  }

  #restoreAuthoredState(): void {
    for (const [element, attributes] of this.#authoredAttributes) {
      for (const [name, value] of attributes) {
        if (value === null) element.removeAttribute(name);
        else element.setAttribute(name, value);
      }
    }
    for (const [part, nodes] of this.#authoredValueNodes)
      part.replaceChildren(...nodes);
    this.#authoredAttributes.clear();
    this.#authoredValueNodes.clear();
    this.#activeItem = undefined;
  }

  #rebuildControlOptions(): void {
    const control = this.#control;
    if (!control) return;
    const currentValue = this.value;
    const fragment = document.createDocumentFragment();
    const defaults: unknown = (() => {
      try {
        return JSON.parse(this.dataset.defaultValue ?? "[]");
      } catch {
        return [];
      }
    })();
    const defaultValues = Array.isArray(defaults) ? defaults : [];

    const groups = new Map<HTMLElement, HTMLOptGroupElement>();
    for (const item of this.#items) {
      const option = document.createElement("option");
      option.value = itemValue(item);
      option.text = itemText(item);
      option.disabled = isItemDisabled(item);
      option.defaultSelected = defaultValues.includes(option.value);
      option.selected = currentValue.includes(option.value);

      const group = item.closest<HTMLElement>(groupSelector);
      if (!group || group.closest(tagName) !== this) {
        fragment.append(option);
        continue;
      }

      let optgroup = groups.get(group);
      if (!optgroup) {
        optgroup = document.createElement("optgroup");
        optgroup.label =
          group
            .querySelector<HTMLElement>(groupLabelSelector)
            ?.textContent?.trim() ?? "";
        groups.set(group, optgroup);
        fragment.append(optgroup);
      }
      optgroup.append(option);
    }

    control.replaceChildren(fragment);
  }

  #synchronizeValue(): void {
    const value = this.value;
    const selected = this.#items.filter((item) =>
      value.includes(itemValue(item)),
    );
    const valuePart = owned(this, valueSelector);
    for (const item of this.#items) {
      const isSelected = value.includes(itemValue(item));
      item.setAttribute("aria-selected", isSelected ? "true" : "false");
      item.toggleAttribute("data-selected", isSelected);
      item.setAttribute(
        "aria-disabled",
        isItemDisabled(item) ? "true" : "false",
      );
    }
    const count = selected.length;
    const countText = String(count);
    const hasValue = count > 0;
    this.setAttribute("data-count", countText);
    this.toggleAttribute("data-has-value", hasValue);
    if (valuePart) {
      const text = hasValue
        ? valuePart.dataset.format === "count"
          ? (valuePart.dataset.countLabel ?? "{count} selected").replace(
              "{count}",
              countText,
            )
          : selected.map(itemText).join(", ")
        : (valuePart.dataset.placeholderText ?? "");
      if (valuePart.textContent !== text) valuePart.textContent = text;
      valuePart.toggleAttribute("data-placeholder", !hasValue);
      valuePart.setAttribute("data-count", countText);
      valuePart.toggleAttribute("data-has-value", hasValue);
    }
    this.#trigger?.toggleAttribute("data-placeholder", !hasValue);
    this.#trigger?.setAttribute("data-count", countText);
    this.#trigger?.toggleAttribute("data-has-value", hasValue);
    if (this.#control?.validity.valid) {
      this.#trigger?.removeAttribute("aria-invalid");
      this.#content?.removeAttribute("aria-invalid");
    }
    for (const clear of ownedAll<HTMLButtonElement>(this, clearSelector)) {
      clear.disabled =
        clear.hasAttribute("data-item-disabled") ||
        this.disabled ||
        this.readOnly ||
        !value.length;
      clear.hidden = !value.length;
      clear.toggleAttribute("data-disabled", clear.disabled);
    }
    if (!hasValue || this.disabled || this.readOnly) {
      this.#setClearHovered(false);
    }
  }

  #setValue(
    requestedValues: string[],
    reason: MultiSelectChangeReason,
    emitNativeEvents: boolean,
  ): boolean {
    const control = this.#control;
    if (!control) return false;
    const nextValue = [
      ...new Set(
        Array.from(control.options)
          .filter((option) => requestedValues.includes(option.value))
          .map((option) => option.value),
      ),
    ];
    const previousValue = this.value;
    if (
      nextValue.length === previousValue.length &&
      nextValue.every((value, index) => value === previousValue[index])
    )
      return false;
    if (reason !== "programmatic") {
      const detail: MultiSelectBeforeValueChangeDetail = {
        value: [...nextValue],
        previousValue: [...previousValue],
        reason,
      };
      const allowed = this.dispatchEvent(
        new CustomEvent("ormo:multi-select-before-value-change", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail,
        }),
      );
      if (!allowed) return false;
    }

    for (const option of control.options)
      option.selected = nextValue.includes(option.value);
    this.#synchronizeValue();

    if (emitNativeEvents) {
      control.dispatchEvent(new Event("input", { bubbles: true }));
      control.dispatchEvent(new Event("change", { bubbles: true }));
    }

    const detail: MultiSelectValueChangeDetail = {
      value: nextValue,
      previousValue,
      reason,
    };
    this.dispatchEvent(
      new CustomEvent("ormo:multi-select-value-change", {
        bubbles: true,
        composed: true,
        detail,
      }),
    );
    return true;
  }

  #highlight(item: HTMLElement | undefined): void {
    for (const candidate of this.#items) {
      candidate.toggleAttribute("data-highlighted", candidate === item);
    }
    this.#activeItem = item;
    const content = this.#content;
    if (item) {
      content?.setAttribute("aria-activedescendant", item.id);
      item.scrollIntoView?.({ block: "nearest" });
    } else {
      content?.removeAttribute("aria-activedescendant");
    }
  }

  #moveHighlight(delta: number): void {
    const items = this.#enabledItems;
    if (!items.length) return;
    this.#highlight(
      moveCollectionItem({
        items,
        current: this.#activeItem,
        delta: delta < 0 ? -1 : 1,
      }),
    );
  }

  #show(reason: MultiSelectOpenChangeReason): void {
    if (this.disabled || this.readOnly || this.open) return;
    const content = this.#content;
    if (!content) return;
    this.#pendingOpenReason = reason;
    const selected =
      this.#enabledItems.find((item) => this.value.includes(itemValue(item))) ??
      this.#enabledItems[0];
    this.#highlight(
      selected && !isItemDisabled(selected) ? selected : undefined,
    );
    this.#measureTrigger();
    this.#transition.beginOpening(content, () => this.open);
    try {
      content.showPopover();
      this.#synchronizeOpen(true, reason);
    } catch {
      content.hidden = false;
      content.setAttribute("data-open", "");
      this.#synchronizeOpen(true, reason);
    }
  }

  #hide(reason: MultiSelectOpenChangeReason): void {
    if (!this.open) return;
    const content = this.#content;
    if (!content) return;
    this.#pendingOpenReason = reason;
    this.#transition.beginClosing(content, () => this.open);
    try {
      content.hidePopover();
      this.#synchronizeOpen(false, reason);
    } catch {
      content.hidden = true;
      content.removeAttribute("data-open");
      this.#synchronizeOpen(false, reason);
    }
  }

  #synchronizeOpen(open: boolean, reason: MultiSelectOpenChangeReason): void {
    if ((this.dataset.state === "open") === open) return;
    this.dataset.state = open ? "open" : "closed";
    this.toggleAttribute("data-open", open);
    this.#trigger?.setAttribute("aria-expanded", open ? "true" : "false");
    if (this.#trigger) this.#trigger.dataset.state = open ? "open" : "closed";
    if (this.#content) this.#content.dataset.state = open ? "open" : "closed";

    if (open) {
      this.#startPositioner();
      this.#content?.focus();
    } else {
      this.#stopPositioner();
      this.#highlight(undefined);
    }

    const detail: MultiSelectOpenChangeDetail = { open, reason };
    this.dispatchEvent(
      new CustomEvent("ormo:multi-select-open-change", {
        bubbles: true,
        composed: true,
        detail,
      }),
    );
  }

  #startPositioner(): void {
    this.#stopPositioner();
    const trigger = this.#trigger;
    const content = this.#content;
    if (!trigger || !content) return;

    this.#measureTrigger();

    if (this.dataset.positioning !== "floating") return;
    const positioner = getFloatingPositioner();
    if (!positioner) return;
    content.setAttribute("data-ormo-multi-select-positioning", "floating");
    this.#positionerCleanup =
      positioner({
        root: this,
        trigger,
        content,
        side: parseSide(content.dataset.side),
        align: parseAlign(content.dataset.align),
        sideOffset: parseSideOffset(content),
      }) ?? undefined;
  }

  #measureTrigger(): void {
    const trigger = this.#trigger;
    const content = this.#content;
    if (!trigger || !content) return;

    const rect = trigger.getBoundingClientRect();
    content.style.setProperty(
      "--ormo-multi-select-trigger-width",
      `${rect.width}px`,
    );
    content.style.setProperty(
      "--ormo-multi-select-trigger-height",
      `${rect.height}px`,
    );
  }

  #stopPositioner(): void {
    this.#positionerCleanup?.();
    this.#positionerCleanup = undefined;
    const content = this.#content;
    content?.removeAttribute("data-ormo-multi-select-positioning");
    content?.style.removeProperty("--ormo-multi-select-trigger-width");
    content?.style.removeProperty("--ormo-multi-select-trigger-height");
  }

  #selectItem(item: HTMLElement): void {
    if (this.disabled || this.readOnly || isItemDisabled(item)) return;
    const value = itemValue(item);
    const selected = this.value;
    this.#setValue(
      selected.includes(value)
        ? selected.filter((entry) => entry !== value)
        : [...selected, value],
      "item",
      true,
    );
    this.#highlight(item);
    this.#content?.focus();
  }

  #typeaheadSearch(character: string): void {
    const match = this.#typeahead.search(
      character,
      this.#enabledItems,
      itemText,
    );
    if (!match) return;
    if (!this.open) this.#show("trigger");
    this.#highlight(match);
  }

  #handleClick = (event: MouseEvent): void => {
    const target = event.target;
    if (
      !(target instanceof Element) ||
      target.closest(tagName) !== this ||
      this.disabled
    )
      return;
    if (target.closest(triggerSelector)) {
      // The runtime handles activation; do not also run the native toggle.
      event.preventDefault();
      if (this.readOnly) return;
      if (this.open) this.#hide("trigger");
      else this.#show("trigger");
      return;
    }
    if (this.readOnly) return;
    if (target.closest(clearSelector)) {
      const clear = target.closest<HTMLButtonElement>(clearSelector);
      if (clear?.disabled) return;
      this.#setValue([], "clear", true);
      this.#trigger?.focus();
      return;
    }
    const item = target.closest<HTMLElement>(itemSelector);
    if (item && this.contains(item)) this.#selectItem(item);
  };

  #handleKeyDown = (event: KeyboardEvent): void => {
    if (
      (event.target !== this.#trigger && event.target !== this.#content) ||
      this.disabled ||
      this.readOnly
    )
      return;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!this.open) this.#show("trigger");
      else this.#moveHighlight(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (event.key === "Home" && this.open) {
      event.preventDefault();
      this.#highlight(this.#enabledItems[0]);
      return;
    }
    if (event.key === "End" && this.open) {
      event.preventDefault();
      this.#highlight(this.#enabledItems.at(-1));
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!this.open) this.#show("trigger");
      else if (this.#activeItem) this.#selectItem(this.#activeItem);
      return;
    }
    if (event.key === "Escape" && this.open) {
      event.preventDefault();
      event.stopPropagation();
      this.#hide("escape");
      restoreFocus(this.#trigger);
      return;
    }
    if (event.key === "Tab" && this.open) {
      restoreFocus(this.#trigger);
      this.#hide("tab");
      return;
    }
    if (
      event.key.length === 1 &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      this.#typeaheadSearch(event.key);
    }
  };

  #handleToggle = (event: Event): void => {
    if (event.target !== this.#content) return;
    const open = this.open;
    const content = this.#content;
    if (!open && content && !content.hasAttribute(endingStyleAttribute)) {
      this.#transition.beginClosing(content, () => this.open);
    }
    // Native light dismissal must not steal focus from the clicked control.
    this.#synchronizeOpen(open, this.#pendingOpenReason);
    this.#pendingOpenReason = open ? "outside" : "programmatic";
  };

  #handlePointerMove = (event: PointerEvent): void => {
    if (!this.open) return;
    const target = event.target;
    if (
      !(target instanceof Element) ||
      target.closest(tagName) !== this ||
      this.disabled
    )
      return;
    const item = target.closest<HTMLElement>(itemSelector);
    if (item && this.contains(item) && !isItemDisabled(item)) {
      this.#highlight(item);
    }
  };

  #handleNativeChange = (event: Event): void => {
    if (event.target === this.#control) this.#synchronizeValue();
  };

  #redirectControlFocus = (event: Event): void => {
    if (event.target === this.#control && this.hasAttribute("data-enhanced"))
      this.#trigger?.focus();
  };

  #handleInvalid = (event: Event): void => {
    if (event.target !== this.#control) return;
    this.#trigger?.setAttribute("aria-invalid", "true");
    this.#content?.setAttribute("aria-invalid", "true");
  };

  #handleFormReset = (event: Event): void => {
    if (event.target !== this.#control?.form) return;
    clearTimeout(this.#resetTimer);
    // Reset's default action can run after the event's microtask checkpoint.
    this.#resetTimer = setTimeout(() => {
      this.#resetTimer = undefined;
      if (this.isConnected && !event.defaultPrevented) this.#synchronizeValue();
    }, 0);
  };

  #setClearHovered(hovered: boolean): void {
    this.toggleAttribute("data-clear-hovered", hovered);
    this.#trigger?.toggleAttribute("data-clear-hovered", hovered);
  }

  #handleClearHover = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof Element) || target.closest(tagName) !== this) {
      return;
    }
    const clear = target.closest<HTMLButtonElement>(clearSelector);
    if (!clear) return;
    if (event.type === "pointerover" || event.type === "focusin") {
      this.#setClearHovered(
        !clear.disabled && !this.disabled && !this.readOnly,
      );
      return;
    }
    const related =
      event instanceof MouseEvent || event instanceof FocusEvent
        ? event.relatedTarget
        : null;
    if (related instanceof Node && clear.contains(related)) return;
    this.#setClearHovered(false);
  };

  #handleBeforeSwap = (): void => {
    this.#stopPositioner();
    if (this.open) this.#hide("programmatic");
  };
}

if (!customElements.get(tagName)) {
  customElements.define(tagName, OrmoMultiSelect);
}
