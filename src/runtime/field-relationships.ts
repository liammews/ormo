import { ensureUniqueId } from "./unique-id";

let generatedId = 0;

export function getRelationshipTokens(value: string | null): string[] {
  return value?.split(/\s+/).filter(Boolean) ?? [];
}

export function prepareFieldRelationshipIds(options: {
  root: HTMLElement;
  control: HTMLElement | undefined;
  group: HTMLElement | undefined;
  labels: HTMLLabelElement[];
  descriptions: HTMLElement[];
  errors: HTMLElement[];
  managedLabels: Set<HTMLLabelElement>;
}): void {
  const { root, control, group, labels, descriptions, errors, managedLabels } =
    options;
  if (!control && !group) return;
  const previousControlId = control?.id;
  ensureUniqueId(root, `ormo-field-${++generatedId}`);
  if (control) ensureUniqueId(control, `${root.id}-control`);
  if (group) ensureUniqueId(group, `${root.id}-group`);

  const generatedControlId = `${root.id}-control`;
  labels.forEach((label, index) => {
    ensureUniqueId(label, `${root.id}-label-${index + 1}`);
    const wasClonedFor =
      Boolean(
        previousControlId && control && control.id !== previousControlId,
      ) && label.htmlFor === previousControlId;
    const hasGeneratedFor =
      wasClonedFor ||
      label.hasAttribute("data-ormo-field-generated-for") ||
      (label.htmlFor === generatedControlId &&
        !root.ownerDocument.getElementById(generatedControlId));
    if (
      control &&
      (!label.htmlFor || managedLabels.has(label) || hasGeneratedFor)
    ) {
      if (label.htmlFor !== control.id) label.htmlFor = control.id;
      label.removeAttribute("data-ormo-field-generated-for");
      managedLabels.add(label);
    }
  });
  descriptions.forEach((element, index) => {
    ensureUniqueId(element, `${root.id}-description-${index + 1}`);
  });
  errors.forEach((element, index) => {
    ensureUniqueId(element, `${root.id}-error-${index + 1}`);
  });
}

export function setDescribedBy(
  target: HTMLElement,
  authoredIds: Iterable<string>,
  managedElements: HTMLElement[],
): Set<string> {
  const managedIds = new Set(managedElements.map((element) => element.id));
  const ids = Array.from(new Set([...authoredIds, ...managedIds]));
  if (ids.length > 0) {
    const value = ids.join(" ");
    if (target.getAttribute("aria-describedby") !== value) {
      target.setAttribute("aria-describedby", value);
    }
  } else if (target.hasAttribute("aria-describedby")) {
    target.removeAttribute("aria-describedby");
  }
  return managedIds;
}
