import { experimental_AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import DefaultDrawer from "../fixtures/drawer/Default.astro";
import { findOpeningTag } from "./helpers/astro";

describe("Drawer markup", () => {
  let container: Awaited<ReturnType<typeof experimental_AstroContainer.create>>;
  beforeAll(async () => {
    container = await experimental_AstroContainer.create();
  });
  it("renders the initial state, placement, and semantic parts", async () => {
    const html = await container.renderToString(DefaultDrawer);
    expect(findOpeningTag(html, "ormo-drawer", 'id="site-drawer"')).toContain(
      'data-side="left"',
    );
    expect(findOpeningTag(html, "ormo-drawer", 'id="site-drawer"')).toContain(
      "data-initial-open",
    );
    expect(findOpeningTag(html, "dialog", 'id="drawer-positioner"')).toContain(
      'role="dialog"',
    );
    expect(findOpeningTag(html, "button", 'id="drawer-trigger"')).toContain(
      'aria-haspopup="dialog"',
    );
    expect(findOpeningTag(html, "div", "data-ormo-drawer-content")).toContain(
      'data-final-focus="#after-drawer"',
    );
    expect(html).toContain("data-ormo-drawer-backdrop");
    expect(html).toContain("data-ormo-drawer-close");
  });
});
