export interface DropdownMenuTriggerAttrs {
  "aria-haspopup": "menu";
  "aria-expanded": "false";
  "data-ormo-dropdown-menu-trigger": "";
  "data-state": "closed";
}

/** Returns HTML attributes that wire a custom element or Button as a DropdownMenu trigger. */
export function dropdownMenuTriggerAttrs(): DropdownMenuTriggerAttrs {
  return {
    "aria-haspopup": "menu",
    "aria-expanded": "false",
    "data-ormo-dropdown-menu-trigger": "",
    "data-state": "closed",
  };
}
