import { describe, expect, it } from "vitest";
import {
  getDrawerSsrContext,
  renderWithDrawerContext,
} from "../../src/internal/drawer-ssr-context";
describe("drawer SSR context", () => {
  it("scopes and restores nested state", async () => {
    expect(getDrawerSsrContext()).toBeUndefined();
    await renderWithDrawerContext({ open: true, modal: true }, async () => {
      expect(getDrawerSsrContext()).toEqual({ open: true, modal: true });
      await renderWithDrawerContext({ open: false, modal: false }, async () => {
        expect(getDrawerSsrContext()?.open).toBe(false);
        return "";
      });
      expect(getDrawerSsrContext()?.open).toBe(true);
      return "";
    });
    expect(getDrawerSsrContext()).toBeUndefined();
  });
});
