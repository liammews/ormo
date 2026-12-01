export interface DrawerTriggerAttrs {
  "aria-haspopup": "dialog";
  "aria-expanded": "false";
  "data-ormo-drawer-trigger": "";
  "data-state": "closed";
  "data-ormo-drawer-for"?: string;
}

/** Returns HTML attributes that wire a custom element or Button as a Drawer trigger. */
export function drawerTriggerAttrs(target?: string): DrawerTriggerAttrs {
  return {
    "aria-haspopup": "dialog",
    "aria-expanded": "false",
    "data-ormo-drawer-trigger": "",
    "data-state": "closed",
    ...(target !== undefined ? { "data-ormo-drawer-for": target } : {}),
  };
}
