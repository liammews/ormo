import { afterEach, describe, expect, it, vi } from "vitest";
import type { OrmoDrawerElement } from "../../src/components/drawer/types";
import "../../src/runtime/drawer";

function createDrawer(modal = true) {
  const root = document.createElement("ormo-drawer") as OrmoDrawerElement;
  if (modal) root.setAttribute("data-modal", "");
  root.innerHTML = `<button data-ormo-drawer-trigger>Menu</button><dialog data-ormo-drawer-positioner><div data-ormo-drawer-backdrop></div><div data-ormo-drawer-content><h2 data-ormo-drawer-title>Menu</h2><p data-ormo-drawer-description>Links</p><a href="/about">About</a><button data-ormo-drawer-close>Close</button></div></dialog>`;
  document.body.append(root);
  return {
    root,
    trigger: root.querySelector<HTMLButtonElement>(
      "[data-ormo-drawer-trigger]",
    )!,
    positioner: root.querySelector<HTMLDialogElement>("dialog")!,
    close: root.querySelector<HTMLButtonElement>("[data-ormo-drawer-close]")!,
  };
}
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("drawer", () => {
  it("dismisses only the drawer that owns the backdrop", () => {
    const outer = createDrawer();
    const inner = createDrawer();
    outer.positioner
      .querySelector("[data-ormo-drawer-content]")!
      .append(inner.root);
    outer.trigger.click();
    inner.trigger.click();
    inner.positioner
      .querySelector<HTMLElement>("[data-ormo-drawer-backdrop]")!
      .click();
    expect(inner.root.open).toBe(false);
    expect(outer.root.open).toBe(true);
    expect(
      document.documentElement.hasAttribute("data-ormo-scroll-locked"),
    ).toBe(true);
  });

  it("ignores a queued close event after reopening", () => {
    const { root, trigger, positioner } = createDrawer();
    trigger.click();
    root.hide();
    root.show();
    positioner.dispatchEvent(new Event("close"));
    expect(root.open).toBe(true);
    expect(root.dataset.state).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(
      document.documentElement.hasAttribute("data-ormo-scroll-locked"),
    ).toBe(true);
    expect(positioner.contains(document.activeElement)).toBe(true);
  });

  it("wires labels and opens from its trigger", () => {
    const { root, trigger, positioner } = createDrawer();
    trigger.click();
    expect(root.open).toBe(true);
    expect(positioner.open).toBe(true);
    expect(positioner.getAttribute("aria-labelledby")).toMatch(/-title$/);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(
      document.documentElement.hasAttribute("data-ormo-scroll-locked"),
    ).toBe(true);
  });
  it("closes and restores focus", () => {
    const { root, trigger, close } = createDrawer();
    trigger.focus();
    trigger.click();
    close.click();
    expect(root.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });
  it("supports cancellable state changes", () => {
    const { root, trigger } = createDrawer();
    root.addEventListener("ormo:drawer-open-change", (event) =>
      event.preventDefault(),
    );
    trigger.click();
    expect(root.open).toBe(false);
  });
  it("opens non-modally without locking scroll", () => {
    const { root, trigger, positioner } = createDrawer(false);
    trigger.click();
    expect(root.open).toBe(true);
    expect(positioner.getAttribute("aria-modal")).toBeNull();
    expect(
      document.documentElement.hasAttribute("data-ormo-scroll-locked"),
    ).toBe(false);
  });
  it("supports detached triggers", () => {
    const { root } = createDrawer();
    root.id = "navigation-drawer";
    const trigger = document.createElement("button");
    trigger.setAttribute("data-ormo-drawer-trigger", "");
    trigger.setAttribute("data-ormo-drawer-for", root.id);
    document.body.prepend(trigger);
    trigger.click();
    expect(root.open).toBe(true);
    root.hide();
    expect(document.activeElement).toBe(trigger);
  });
  it("supports initialFocus selector and exposes presence transition hooks", () => {
    const { root, positioner, trigger } = createDrawer();
    const content = root.querySelector<HTMLElement>(
      "[data-ormo-drawer-content]",
    )!;
    const secondary = document.createElement("button");
    secondary.id = "drawer-initial-target";
    secondary.textContent = "Secondary";
    content.append(secondary);
    content.dataset.initialFocus = "#drawer-initial-target";

    trigger.click();
    expect(root.open).toBe(true);
    expect(document.activeElement).toBe(secondary);
    expect(positioner.hasAttribute("data-starting-style")).toBe(true);

    root.hide();
    expect(root.open).toBe(false);
    expect(positioner.hasAttribute("data-ending-style")).toBe(true);
  });
});
