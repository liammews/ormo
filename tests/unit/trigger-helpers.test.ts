import { describe, expect, it } from "vitest";

import { alertDialogTriggerAttrs } from "../../src/components/alert-dialog/helpers";
import { dialogTriggerAttrs } from "../../src/components/dialog/helpers";
import { drawerTriggerAttrs } from "../../src/components/drawer/helpers";
import { dropdownMenuTriggerAttrs } from "../../src/components/dropdown-menu/helpers";
import { popoverTriggerAttrs } from "../../src/components/popover/helpers";
import { tooltipTriggerAttrs } from "../../src/components/tooltip/helpers";

describe("trigger attribute helpers", () => {
  it("returns dialog trigger attributes with optional target", () => {
    expect(dialogTriggerAttrs()).toEqual({
      "aria-haspopup": "dialog",
      "data-ormo-dialog-trigger": "",
      "data-state": "closed",
    });
    expect(dialogTriggerAttrs("settings")).toEqual({
      "aria-haspopup": "dialog",
      "data-ormo-dialog-trigger": "",
      "data-state": "closed",
      "data-ormo-dialog-for": "settings",
    });
  });

  it("returns alert-dialog, drawer, popover, tooltip, and dropdown-menu trigger attributes", () => {
    expect(alertDialogTriggerAttrs("confirm")).toEqual({
      "aria-haspopup": "dialog",
      "data-ormo-alert-dialog-trigger": "",
      "data-state": "closed",
      "data-ormo-alert-dialog-for": "confirm",
    });
    expect(drawerTriggerAttrs("filters")).toEqual({
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
      "data-ormo-drawer-trigger": "",
      "data-state": "closed",
      "data-ormo-drawer-for": "filters",
    });
    expect(popoverTriggerAttrs("menu")).toEqual({
      "aria-haspopup": "dialog",
      "aria-expanded": "false",
      "data-ormo-popover-trigger": "",
      "data-state": "closed",
      "data-ormo-popover-for": "menu",
    });
    expect(tooltipTriggerAttrs("help")).toEqual({
      "data-ormo-tooltip-trigger": "",
      "data-state": "closed",
      "data-ormo-tooltip-for": "help",
    });
    expect(dropdownMenuTriggerAttrs()).toEqual({
      "aria-haspopup": "menu",
      "aria-expanded": "false",
      "data-ormo-dropdown-menu-trigger": "",
      "data-state": "closed",
    });
  });
});
