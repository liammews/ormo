let counter = 0;

export function isDuplicateId(element: HTMLElement): boolean {
  const id = element.id;
  if (!id) return false;
  const first = element.ownerDocument.getElementById(id);
  return first !== null && first !== element;
}

export function ensureUniqueId(
  element: HTMLElement,
  candidate: string,
): string {
  if (!element.id || isDuplicateId(element)) {
    let next = candidate;
    while (element.ownerDocument.getElementById(next)) {
      next = `${candidate}-${++counter}`;
    }
    element.id = next;
  }
  return element.id;
}
