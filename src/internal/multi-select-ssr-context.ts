import { AsyncLocalStorage } from "node:async_hooks";
import { decodeHTML } from "entities";

export interface MultiSelectSsrItem {
  value: string;
  textValue: string;
  disabled: boolean;
  groupId: string | undefined;
  groupLabel: string | undefined;
}

export interface MultiSelectSsrContext {
  native: boolean;
  rootId: string;
  defaultValue: string[];
  readOnly?: boolean;
  items: MultiSelectSsrItem[];
  placeholder?: string;
  groupCount: number;
}

export interface MultiSelectGroupSsrContext {
  id: string;
  labelId: string;
  label: string | undefined;
}

const selectStorage = new AsyncLocalStorage<MultiSelectSsrContext[]>();
const groupStorage = new AsyncLocalStorage<MultiSelectGroupSsrContext[]>();
let generatedRootId = 0;

export function createMultiSelectRootId(): string {
  generatedRootId += 1;
  return `ormo-multi-select-${generatedRootId}`;
}

export async function renderWithMultiSelectContext(
  context: MultiSelectSsrContext,
  render: () => Promise<string>,
): Promise<string> {
  const parent = selectStorage.getStore() ?? [];
  return selectStorage.run([...parent, context], () =>
    groupStorage.run([], render),
  );
}

export function getMultiSelectSsrContext(): MultiSelectSsrContext | undefined {
  return selectStorage.getStore()?.at(-1);
}

export async function renderWithMultiSelectGroupContext(
  context: MultiSelectGroupSsrContext,
  render: () => Promise<string>,
): Promise<string> {
  const parent = groupStorage.getStore() ?? [];
  return groupStorage.run([...parent, context], render);
}

export function getMultiSelectGroupSsrContext():
  MultiSelectGroupSsrContext | undefined {
  return groupStorage.getStore()?.at(-1);
}

export function htmlToText(html: string): string {
  return decodeHTML(html.replace(/<[^>]*>/g, " "))
    .replace(/\u00a0/g, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

export function multiSelectItemHtmlToText(html: string): string {
  return htmlToText(
    html.replace(
      /<span\b[^>]*data-ormo-multi-select-item-indicator[^>]*>[\s\S]*?<\/span>/gi,
      " ",
    ),
  );
}
