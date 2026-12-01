import { experimental_AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";

import Default from "../fixtures/tabs/Default.astro";
import Indicator from "../../src/components/tabs/Indicator.astro";
import Panel from "../../src/components/tabs/Panel.astro";
import Root from "../../src/components/tabs/Root.astro";
import { findOpeningTag } from "./helpers/astro";

describe("Tabs markup", () => {
  let container: Awaited<ReturnType<typeof experimental_AstroContainer.create>>;

  beforeAll(async () => {
    container = await experimental_AstroContainer.create();
  });

  it("renders orientation and initial selection on the server", async () => {
    const html = await container.renderToString(Default);
    const root = findOpeningTag(html, "ormo-tabs", 'id="project-tabs"');
    const selected = findOpeningTag(html, "button", 'aria-selected="true"');
    const panel = findOpeningTag(html, "div", 'data-state="active"');

    expect(root).toContain('data-orientation="vertical"');
    expect(root).toContain("data-activate-on-focus");
    expect(root).toContain('data-loop-focus="false"');
    expect(selected).toContain('tabindex="0"');
    expect(selected).toContain("aria-controls=");
    expect(panel).toContain("aria-labelledby=");
    expect(panel).not.toContain(" hidden");
  });

  it("renders disabled and inactive tabs", async () => {
    const html = await container.renderToString(Default);
    const disabled = findOpeningTag(html, "button", "disabled");
    const inactive = findOpeningTag(html, "div", 'data-state="inactive"');

    expect(disabled).toContain('aria-selected="false"');
    expect(disabled).toContain('tabindex="-1"');
    expect(inactive).toContain("hidden");
  });

  it("renders Indicator, data-active, and hiddenUntilFound markers", async () => {
    const defaultHtml = await container.renderToString(Default);
    const selected = findOpeningTag(
      defaultHtml,
      "button",
      'aria-selected="true"',
    );
    expect(selected).toContain("data-active");

    const indicatorHtml = await container.renderToString(Indicator);
    const indicator = findOpeningTag(
      indicatorHtml,
      "span",
      "data-ormo-tabs-indicator",
    );
    expect(indicator).toContain('aria-hidden="true"');

    const rootHtml = await container.renderToString(Root, {
      props: { id: "searchable-tabs", hiddenUntilFound: true },
    });
    const root = findOpeningTag(rootHtml, "ormo-tabs", 'id="searchable-tabs"');
    expect(root).toContain("data-hidden-until-found");

    const panelHtml = await container.renderToString(Panel, {
      props: { value: "details" },
    });
    expect(panelHtml).toContain("hidden");
  });
});
