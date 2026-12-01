export interface PopoverTriggerAttrs {
  "aria-haspopup": "dialog";
  "aria-expanded": "false";
  "data-ormo-popover-trigger": "";
  "data-state": "closed";
  "data-ormo-popover-for"?: string;
}

/** Returns HTML attributes that wire a custom element or Button as a Popover trigger. */
export function popoverTriggerAttrs(target?: string): PopoverTriggerAttrs {
  return {
    "aria-haspopup": "dialog",
    "aria-expanded": "false",
    "data-ormo-popover-trigger": "",
    "data-state": "closed",
    ...(target !== undefined ? { "data-ormo-popover-for": target } : {}),
  };
}
