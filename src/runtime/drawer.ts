import type {
  DrawerChangeReason,
  DrawerOpenChangeDetail,
  OrmoDrawerElement,
} from "../components/drawer/types";
import {
  getTabbableElements,
  isProgrammaticallyFocusable,
  resolveFinalFocus,
  restoreFocus,
} from "./focus";
import { lockModalScroll, unlockModalScroll } from "./modal-scroll-lock";
import { endingStyleAttribute, PopupTransition } from "./popup-transition";
import "./drawer.css";

const rootTag = "ormo-drawer";
const triggerSelector = "[data-ormo-drawer-trigger]";
const targetAttribute = "data-ormo-drawer-for";
const positionerSelector = "[data-ormo-drawer-positioner]";
const contentSelector = "[data-ormo-drawer-content]";
const backdropSelector = "[data-ormo-drawer-backdrop]";
const closeSelector = "[data-ormo-drawer-close]";
const titleSelector = "[data-ormo-drawer-title]";
const descriptionSelector = "[data-ormo-drawer-description]";
let generatedId = 0;

function owns(element: Element, root: HTMLElement): boolean {
  return element.closest(rootTag) === root;
}
function setAttribute(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

export function validateDrawer(root: HTMLElement): void {
  if (!import.meta.env.DEV) return;
  const positioners = Array.from(
    root.querySelectorAll(positionerSelector),
  ).filter((part) => owns(part, root));
  const positioner = positioners[0];
  if (!positioner) {
    console.warn(
      "[Ormo Drawer] Add Drawer.Positioner inside Drawer.Root.",
      root,
    );
    return;
  }
  if (positioners.length !== 1)
    console.warn(
      "[Ormo Drawer] Drawer.Root must contain one Drawer.Positioner.",
      root,
    );
  if (!positioner.querySelector(contentSelector))
    console.warn(
      "[Ormo Drawer] Add Drawer.Content inside Drawer.Positioner.",
      root,
    );
  if (
    !positioner.querySelector(titleSelector) &&
    !positioner.hasAttribute("aria-label") &&
    !positioner.hasAttribute("aria-labelledby")
  )
    console.warn(
      "[Ormo Drawer] Add Drawer.Title or label Drawer.Positioner.",
      root,
    );
  if (!positioner.querySelector(closeSelector))
    console.warn("[Ormo Drawer] Add Drawer.Close.", root);
}

export class OrmoDrawer extends HTMLElement implements OrmoDrawerElement {
  #controller?: AbortController;
  #observer?: MutationObserver;
  #pendingRestoreFocusVisible: boolean | undefined;
  #invoker: HTMLElement | undefined;
  #managedPositioner: HTMLDialogElement | undefined;
  #transition = new PopupTransition();
  #initialised = false;

  connectedCallback(): void {
    this.#controller?.abort();
    this.#controller = new AbortController();
    this.#prepare();
    this.addEventListener("click", this.#onClick, {
      signal: this.#controller.signal,
    });
    this.addEventListener("keydown", this.#onKeyDown, {
      signal: this.#controller.signal,
    });
    this.addEventListener("cancel", this.#onCancel, {
      capture: true,
      signal: this.#controller.signal,
    });
    this.addEventListener("close", this.#onNativeClose, {
      capture: true,
      signal: this.#controller.signal,
    });
    this.ownerDocument.addEventListener("click", this.#onDocumentClick, {
      signal: this.#controller.signal,
    });
    this.#observer = new MutationObserver(() => this.#prepare());
    this.#observer.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "id",
        "aria-label",
        "aria-labelledby",
        "aria-describedby",
      ],
    });
    if (!this.#initialised) {
      this.#initialised = true;
      if (this.hasAttribute("data-initial-open")) {
        const positioner = this.#positioner;
        if (positioner?.open) positioner.removeAttribute("open");
        queueMicrotask(() => {
          if (this.isConnected) this.#setOpen(true, "programmatic", false);
        });
      }
    }
  }
  disconnectedCallback(): void {
    this.#transition.clear();
    this.#controller?.abort();
    this.#observer?.disconnect();
    if (this.#managedPositioner?.open)
      this.#managedPositioner.removeAttribute("open");
    this.#managedPositioner = undefined;
    this.#initialised = false;
    unlockModalScroll(this.ownerDocument, this);
    this.#restoreFocus();
  }
  get open(): boolean {
    return this.#positioner?.open ?? false;
  }
  set open(value: boolean) {
    this.#setOpen(Boolean(value), "programmatic");
  }
  show(): void {
    this.#setOpen(true, "programmatic");
  }
  hide(): void {
    this.#setOpen(false, "programmatic");
  }
  toggle(force = !this.open): void {
    this.#setOpen(force, "programmatic");
  }
  get #positioner(): HTMLDialogElement | undefined {
    return Array.from(
      this.querySelectorAll<HTMLDialogElement>(positionerSelector),
    ).find((part) => owns(part, this));
  }
  get #content(): HTMLElement | undefined {
    return Array.from(this.querySelectorAll<HTMLElement>(contentSelector)).find(
      (part) => owns(part, this),
    );
  }
  get #modal(): boolean {
    return this.hasAttribute("data-modal");
  }

  #prepare(): void {
    this.id ||= `ormo-drawer-${++generatedId}`;
    const positioner = this.#positioner;
    if (
      this.#managedPositioner &&
      this.#managedPositioner !== positioner &&
      this.#managedPositioner.open
    )
      this.#managedPositioner.removeAttribute("open");
    this.#managedPositioner = positioner;
    if (!positioner) {
      this.#syncState(false);
      unlockModalScroll(this.ownerDocument, this);
      validateDrawer(this);
      return;
    }
    positioner.id ||= `${this.id}-positioner`;
    positioner.setAttribute("role", "dialog");
    positioner.toggleAttribute("aria-modal", this.#modal);
    positioner.toggleAttribute("data-non-modal", !this.#modal);
    const title = Array.from(
      positioner.querySelectorAll<HTMLElement>(titleSelector),
    ).find((part) => owns(part, this));
    const description = Array.from(
      positioner.querySelectorAll<HTMLElement>(descriptionSelector),
    ).find((part) => owns(part, this));
    if (
      title &&
      !positioner.hasAttribute("aria-label") &&
      !positioner.hasAttribute("aria-labelledby")
    ) {
      title.id ||= `${this.id}-title`;
      setAttribute(positioner, "aria-labelledby", title.id);
    }
    if (description && !positioner.hasAttribute("aria-describedby")) {
      description.id ||= `${this.id}-description`;
      setAttribute(positioner, "aria-describedby", description.id);
    }
    this.#syncTriggers(positioner);
    this.#syncState(positioner.open);
    validateDrawer(this);
  }
  #triggers(): HTMLElement[] {
    return Array.from(
      this.ownerDocument.querySelectorAll<HTMLElement>(triggerSelector),
    ).filter((trigger) => {
      const target = trigger.getAttribute(targetAttribute);
      return target
        ? this.ownerDocument.getElementById(target) === this
        : owns(trigger, this);
    });
  }
  #syncTriggers(positioner: HTMLDialogElement): void {
    for (const trigger of this.#triggers()) {
      trigger.setAttribute("aria-haspopup", "dialog");
      trigger.setAttribute("aria-controls", positioner.id);
      trigger.setAttribute("aria-expanded", String(positioner.open));
      trigger.dataset.state = positioner.open ? "open" : "closed";
      trigger.toggleAttribute("data-open", positioner.open);
    }
  }
  #syncState(open: boolean): void {
    const state = open ? "open" : "closed";
    this.dataset.state = state;
    this.toggleAttribute("data-open", open);
    const positioner = this.#positioner;
    if (positioner) {
      positioner.dataset.state = state;
      positioner.toggleAttribute("data-open", open);
      this.#syncTriggers(positioner);
    }
  }
  #setOpen(next: boolean, reason: DrawerChangeReason, announce = true): void {
    const positioner = this.#positioner;
    if (!positioner || positioner.open === next) return;
    const event = new CustomEvent<DrawerOpenChangeDetail>(
      "ormo:drawer-open-change",
      {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: { open: next, reason },
      },
    );
    if (announce && !this.dispatchEvent(event)) return;
    if (
      this.hasAttribute("data-open-controlled") &&
      reason !== "programmatic"
    ) {
      this.#syncState(positioner.open);
      return;
    }
    if (next) {
      const active = this.ownerDocument.activeElement;
      if (active instanceof HTMLElement) this.#invoker ??= active;
      this.#transition.beginOpening(positioner, () => positioner.open);
      if (this.#modal) positioner.showModal();
      else positioner.show();
      if (this.#modal) lockModalScroll(this.ownerDocument, this);
      this.#syncState(true);
      const content = this.#content ?? positioner;
      const initialTarget = this.#resolveInitialFocus(content);
      const autofocus = Array.from(
        content.querySelectorAll<HTMLElement>("[autofocus]"),
      ).find(isProgrammaticallyFocusable);
      (
        initialTarget ??
        autofocus ??
        getTabbableElements(content, (item) => owns(item, this))[0] ??
        positioner
      ).focus();
    } else {
      this.#transition.beginClosing(positioner, () => positioner.open);
      positioner.close();
    }
  }
  #resolveInitialFocus(content: HTMLElement): HTMLElement | undefined {
    const selector = content.dataset.initialFocus?.trim();
    if (!selector) return undefined;
    try {
      const target = content.querySelector<HTMLElement>(selector);
      if (target && isProgrammaticallyFocusable(target)) return target;
      if (import.meta.env.DEV) {
        console.warn(
          `[Ormo Drawer] initialFocus selector "${selector}" must match a focusable element inside Drawer.Content.`,
          this,
        );
      }
    } catch {
      if (import.meta.env.DEV) {
        console.warn(
          `[Ormo Drawer] initialFocus selector "${selector}" is not valid CSS.`,
          this,
        );
      }
    }
    return undefined;
  }
  #restoreFocus(): void {
    const content = this.#content;
    const selector = content?.dataset.finalFocus;
    const target = resolveFinalFocus({
      content: content ?? this,
      invoker: this.#invoker,
      owner: this,
      explicitTarget: selector
        ? (this.ownerDocument.querySelector<HTMLElement>(selector) ?? undefined)
        : undefined,
      warningPrefix: "[Ormo Drawer]",
    });
    const focusVisible = this.#pendingRestoreFocusVisible;
    this.#pendingRestoreFocusVisible = undefined;
    restoreFocus(target, { focusVisible });
    this.#invoker = undefined;
  }
  #finishClose(): void {
    const positioner = this.#positioner;
    if (positioner && !positioner.hasAttribute(endingStyleAttribute)) {
      this.#transition.beginClosing(positioner, () => positioner.open);
    }
    unlockModalScroll(this.ownerDocument, this);
    this.#syncState(false);
    this.#restoreFocus();
  }
  #onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const trigger = event.target.closest<HTMLElement>(triggerSelector);
    if (trigger && this.#triggers().includes(trigger)) {
      this.#invoker = trigger;
      this.#setOpen(true, "trigger");
      return;
    }
    const close = event.target.closest<HTMLElement>(closeSelector);
    if (close && owns(close, this)) {
      this.#pendingRestoreFocusVisible = event.detail > 0 ? false : undefined;
      this.#setOpen(false, "close");
      return;
    }
    const backdrop = event.target.closest(backdropSelector);
    if (
      backdrop &&
      owns(backdrop, this) &&
      !this.hasAttribute("data-disable-pointer-dismissal")
    ) {
      this.#pendingRestoreFocusVisible = false;
      this.#setOpen(false, "outside");
    }
  };
  #onDocumentClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const trigger = event.target.closest<HTMLElement>(triggerSelector);
    if (!trigger || owns(trigger, this)) return;
    if (trigger.getAttribute(targetAttribute) !== this.id) return;
    this.#invoker = trigger;
    this.#setOpen(true, "trigger");
  };
  #onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && this.open && !this.#modal) {
      event.preventDefault();
      this.#setOpen(false, "escape");
    }
  };
  #onCancel = (event: Event): void => {
    if (event.target !== this.#positioner) return;
    event.preventDefault();
    this.#setOpen(false, "escape");
  };
  #onNativeClose = (event: Event): void => {
    const positioner = this.#positioner;
    if (event.target === positioner && !positioner?.open) this.#finishClose();
  };
}

if (!customElements.get(rootTag)) customElements.define(rootTag, OrmoDrawer);
