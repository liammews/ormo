import { AsyncLocalStorage } from "node:async_hooks";
export interface DrawerSsrContext {
  open: boolean;
  modal: boolean;
}
const storage = new AsyncLocalStorage<DrawerSsrContext[]>();
export async function renderWithDrawerContext(
  context: DrawerSsrContext,
  render: () => Promise<string>,
): Promise<string> {
  return storage.run([...(storage.getStore() ?? []), context], render);
}
export function getDrawerSsrContext(): DrawerSsrContext | undefined {
  return storage.getStore()?.at(-1);
}
