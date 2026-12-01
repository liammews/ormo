export interface DialogTriggerAttrs {
  "aria-haspopup": "dialog";
  "data-ormo-dialog-trigger": "";
  "data-state": "closed";
  "data-ormo-dialog-for"?: string;
}

/** Returns HTML attributes that wire a custom element or Button as a Dialog trigger. */
export function dialogTriggerAttrs(target?: string): DialogTriggerAttrs {
  return {
    "aria-haspopup": "dialog",
    "data-ormo-dialog-trigger": "",
    "data-state": "closed",
    ...(target !== undefined ? { "data-ormo-dialog-for": target } : {}),
  };
}
