import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  OrmoMultiSelectElement,
  MultiSelectValueChangeEvent,
} from "../../src/components/multi-select/types";
import "../../src/runtime/multi-select";

function createMultiSelect(): OrmoMultiSelectElement {
  const root = document.createElement("ormo-multi-select");
  root.dataset.defaultValue = '["fr"]';
  root.innerHTML = `
    <select multiple name="countries" data-ormo-multi-select-control>
      <option value="fr" selected>France</option>
      <option value="gb">United Kingdom</option>
      <option value="us" disabled>United States</option>
    </select>
    <button type="button" aria-label="Countries" aria-haspopup="listbox" data-ormo-multi-select-trigger>
      <span data-ormo-multi-select-value data-placeholder-text="Choose countries">Choose countries</span>
    </button>
    <button type="button" hidden data-ormo-multi-select-clear>Clear countries</button>
    <div role="listbox" aria-multiselectable="true" popover="auto" tabindex="-1" data-ormo-multi-select-content>
      <div role="option" data-ormo-multi-select-item data-value="fr">France</div>
      <div role="option" data-ormo-multi-select-item data-value="gb">United Kingdom</div>
      <div role="option" data-ormo-multi-select-item data-value="us" data-disabled>United States</div>
    </div>`;
  document.body.append(root);
  return root;
}
const trigger = (root: HTMLElement) =>
  root.querySelector<HTMLButtonElement>("[data-ormo-multi-select-trigger]")!;
const content = (root: HTMLElement) =>
  root.querySelector<HTMLElement>("[data-ormo-multi-select-content]")!;
const control = (root: HTMLElement) =>
  root.querySelector<HTMLSelectElement>("select")!;
const item = (root: HTMLElement, value: string) =>
  root.querySelector<HTMLElement>(`[data-value="${value}"]`)!;
const key = (target: HTMLElement, key: string) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => document.body.replaceChildren());

describe("MultiSelect", () => {
  it("preserves multiple defaults and labels the listbox", () => {
    const root = createMultiSelect();
    expect(root.value).toEqual(["fr"]);
    expect(root.hasAttribute("data-enhanced")).toBe(true);
    expect(trigger(root).getAttribute("aria-controls")).toBe(content(root).id);
    expect(content(root).getAttribute("aria-labelledby")).toBe(
      trigger(root).id,
    );
    expect(trigger(root).textContent?.trim()).toBe("France");
    expect(control(root).getAttribute("aria-hidden")).toBe("true");
  });

  it("moves focus separately from selection and toggles without closing", () => {
    const root = createMultiSelect();
    key(trigger(root), "ArrowDown");
    expect(root.open).toBe(true);
    expect(document.activeElement).toBe(content(root));
    key(content(root), "ArrowDown");
    expect(root.value).toEqual(["fr"]);
    expect(content(root).getAttribute("aria-activedescendant")).toBe(
      item(root, "gb").id,
    );
    key(content(root), " ");
    expect(root.value).toEqual(["fr", "gb"]);
    expect(item(root, "gb").getAttribute("aria-selected")).toBe("true");
    expect(root.open).toBe(true);
    expect(trigger(root).textContent?.trim()).toBe("France, United Kingdom");
    key(content(root), "Enter");
    expect(root.value).toEqual(["fr"]);
    key(content(root), "Escape");
    expect(root.open).toBe(false);
    expect(document.activeElement).toBe(trigger(root));
  });

  it("skips disabled options and supports Home, End and typeahead", () => {
    const root = createMultiSelect();
    key(trigger(root), "u");
    expect(root.open).toBe(true);
    expect(root.value).toEqual(["fr"]);
    expect(content(root).getAttribute("aria-activedescendant")).toBe(
      item(root, "gb").id,
    );
    key(content(root), "Home");
    expect(content(root).getAttribute("aria-activedescendant")).toBe(
      item(root, "fr").id,
    );
    key(content(root), "End");
    key(content(root), "ArrowDown");
    expect(content(root).getAttribute("aria-activedescendant")).toBe(
      item(root, "gb").id,
    );
    item(root, "us").click();
    expect(root.value).toEqual(["fr"]);
  });

  it("cancels additions, removals and clear before emitting native events", () => {
    const root = createMultiSelect();
    const before = vi.fn((event: Event) => event.preventDefault());
    const change = vi.fn();
    root.addEventListener("ormo:multi-select-before-value-change", before);
    root.addEventListener("change", change);
    root.show();
    item(root, "gb").click();
    item(root, "fr").click();
    root
      .querySelector<HTMLButtonElement>("[data-ormo-multi-select-clear]")!
      .click();
    expect(before).toHaveBeenCalledTimes(3);
    expect(root.value).toEqual(["fr"]);
    expect(change).not.toHaveBeenCalled();
  });

  it("emits arrays and native events, and keeps the multiple control selected", () => {
    const root = createMultiSelect();
    const form = document.createElement("form");
    document.body.append(form);
    form.append(root);
    const change = vi.fn();
    const input = vi.fn();
    const after = vi.fn();
    root.addEventListener("change", change);
    root.addEventListener("input", input);
    root.addEventListener("ormo:multi-select-value-change", after);
    root.show();
    item(root, "gb").click();
    expect(change).toHaveBeenCalledOnce();
    expect(input).toHaveBeenCalledOnce();
    expect(
      (after.mock.calls[0]![0] as MultiSelectValueChangeEvent).detail,
    ).toEqual({ value: ["fr", "gb"], previousValue: ["fr"], reason: "item" });
    expect(
      Array.from(control(root).options)
        .filter((option) => option.selected)
        .map((option) => option.value),
    ).toEqual(["fr", "gb"]);
  });

  it("normalises programmatic values and emits no native input or change", () => {
    const root = createMultiSelect();
    const native = vi.fn();
    const after = vi.fn();
    root.addEventListener("change", native);
    root.addEventListener("ormo:multi-select-value-change", after);
    root.value = ["gb", "missing", "fr", "gb"];
    expect(root.value).toEqual(["fr", "gb"]);
    root.value = ["gb", "fr"];
    expect(after).toHaveBeenCalledOnce();
    expect(native).not.toHaveBeenCalled();
    const value = root.value;
    value.length = 0;
    expect(root.value).toEqual(["fr", "gb"]);
  });

  it("clears and restores the placeholder and form defaults", async () => {
    const root = createMultiSelect();
    const form = document.createElement("form");
    document.body.append(form);
    form.append(root);
    root.value = ["fr", "gb"];
    const clear = root.querySelector<HTMLButtonElement>(
      "[data-ormo-multi-select-clear]",
    )!;
    clear.click();
    expect(root.value).toEqual([]);
    expect(clear.hidden).toBe(true);
    expect(trigger(root).textContent?.trim()).toBe("Choose countries");
    form.reset();
    await flush();
    expect(root.value).toEqual(["fr"]);
    expect(trigger(root).textContent?.trim()).toBe("France");
  });

  it("closes and blocks user changes when disabled", async () => {
    const root = createMultiSelect();
    root.show();
    root.disabled = true;
    expect(root.open).toBe(false);
    expect(control(root).disabled).toBe(true);
    expect(trigger(root).disabled).toBe(true);
    item(root, "gb").click();
    root.show();
    expect(root.open).toBe(false);
    expect(root.value).toEqual(["fr"]);
    root.removeAttribute("data-disabled");
    await flush();
    expect(trigger(root).disabled).toBe(false);
    root.show();
    expect(root.open).toBe(true);
  });

  it("keeps dynamic items, disabled state, labels and reset values in sync", async () => {
    const root = createMultiSelect();
    const form = document.createElement("form");
    document.body.append(form);
    form.append(root);
    root.value = ["fr", "gb"];
    const newItem = document.createElement("div");
    newItem.dataset.ormoMultiSelectItem = "";
    newItem.dataset.value = "ca";
    newItem.textContent = "Canada";
    content(root).append(newItem);
    item(root, "gb").setAttribute("data-disabled", "");
    await flush();
    expect(root.value).toEqual(["fr", "gb"]);
    expect(control(root).options[1]!.disabled).toBe(true);
    newItem.click();
    expect(root.value).toEqual(["fr", "gb", "ca"]);
    newItem.textContent = "Canada updated";
    await flush();
    expect(trigger(root).textContent).toContain("Canada updated");
    item(root, "gb").remove();
    await flush();
    expect(root.value).toEqual(["fr", "ca"]);
    expect(control(root).options[0]!.defaultSelected).toBe(true);
    expect(control(root).options[2]!.defaultSelected).toBe(false);
  });

  it("isolates nested roots and their events", async () => {
    const outer = createMultiSelect();
    const inner = createMultiSelect();
    outer.append(inner);
    await flush();
    inner.show();
    item(inner, "gb").click();
    expect(inner.value).toEqual(["fr", "gb"]);
    expect(outer.value).toEqual(["fr"]);
    expect(control(outer).options).toHaveLength(3);
    outer.value = [];
    expect(inner.value).toEqual(["fr", "gb"]);
  });

  it("restores authored state on disconnect and preserves selection on reconnect", () => {
    const root = createMultiSelect();
    const value = root.querySelector<HTMLElement>(
      "[data-ormo-multi-select-value]",
    )!;
    root.remove();
    value.innerHTML = "<strong>Choose countries</strong>";
    const authoredNode = value.firstChild;
    trigger(root).style.setProperty("anchor-name", "--authored", "important");
    document.body.append(root);
    root.value = ["fr", "gb"];
    root.show();
    root.remove();
    expect(root.hasAttribute("data-enhanced")).toBe(false);
    expect(control(root).hasAttribute("aria-hidden")).toBe(false);
    expect(content(root).hasAttribute("aria-activedescendant")).toBe(false);
    expect(trigger(root).getAttribute("aria-controls")).toBeNull();
    expect(trigger(root).style.getPropertyValue("anchor-name")).toBe(
      "--authored",
    );
    expect(trigger(root).style.getPropertyPriority("anchor-name")).toBe(
      "important",
    );
    expect(value.firstChild).toBe(authoredNode);
    expect(
      root.querySelector<HTMLButtonElement>("[data-ormo-multi-select-clear]")!
        .hidden,
    ).toBe(true);
    document.body.append(root);
    expect(root.value).toEqual(["fr", "gb"]);
    expect(trigger(root).textContent?.trim()).toBe("France, United Kingdom");
    const after = vi.fn();
    root.addEventListener("ormo:multi-select-value-change", after);
    item(root, "gb").click();
    expect(after).toHaveBeenCalledOnce();
  });

  it("synchronises native changes and reports required validation", () => {
    const root = createMultiSelect();
    control(root).required = true;
    root.value = [];
    control(root).dispatchEvent(new Event("invalid"));
    expect(trigger(root).getAttribute("aria-invalid")).toBe("true");
    control(root).options[1]!.selected = true;
    control(root).dispatchEvent(new Event("change", { bubbles: true }));
    expect(root.value).toEqual(["gb"]);
    expect(trigger(root).textContent?.trim()).toBe("United Kingdom");
    expect(trigger(root).hasAttribute("aria-invalid")).toBe(false);
  });
  it("restores an authored popover target on disconnect", () => {
    const root = createMultiSelect();
    const button = trigger(root);
    root.remove();
    button.setAttribute("popovertarget", "authored-popup");
    document.body.append(root);
    root.remove();
    expect(button.getAttribute("popovertarget")).toBe("authored-popup");
    document.body.append(root);
    button.click();
    expect(root.open).toBe(true);
    button.click();
    expect(root.open).toBe(false);
  });

  it("exposes count, has-value, count formatting, clear hover, and readOnly", () => {
    const root = createMultiSelect();
    root.value = ["fr", "gb"];
    const button = trigger(root);
    const valueEl = root.querySelector<HTMLElement>(
      "[data-ormo-multi-select-value]",
    )!;
    const clear = root.querySelector<HTMLButtonElement>(
      "[data-ormo-multi-select-clear]",
    )!;

    expect(root.getAttribute("data-count")).toBe("2");
    expect(root.hasAttribute("data-has-value")).toBe(true);
    expect(button.getAttribute("data-count")).toBe("2");
    expect(button.hasAttribute("data-has-value")).toBe(true);
    expect(valueEl.getAttribute("data-count")).toBe("2");

    valueEl.dataset.format = "count";
    valueEl.dataset.countLabel = "{count} countries";
    root.value = ["fr"];
    expect(valueEl.textContent).toBe("1 countries");
    expect(root.getAttribute("data-count")).toBe("1");

    clear.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    expect(root.hasAttribute("data-clear-hovered")).toBe(true);
    expect(button.hasAttribute("data-clear-hovered")).toBe(true);
    clear.dispatchEvent(new PointerEvent("pointerout", { bubbles: true }));
    expect(root.hasAttribute("data-clear-hovered")).toBe(false);

    root.readOnly = true;
    expect(button.hasAttribute("data-readonly")).toBe(true);
    expect(content(root).getAttribute("aria-readonly")).toBe("true");
    expect(button.disabled).toBe(false);
    expect(control(root).disabled).toBe(false);
    expect(clear.disabled).toBe(true);
    button.click();
    expect(root.open).toBe(false);

    root.readOnly = false;
    root.value = [];
    expect(root.getAttribute("data-count")).toBe("0");
    expect(root.hasAttribute("data-has-value")).toBe(false);
  });
});
