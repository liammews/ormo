export interface AlertDialogTriggerAttrs {
  "aria-haspopup": "dialog";
  "data-ormo-alert-dialog-trigger": "";
  "data-state": "closed";
  "data-ormo-alert-dialog-for"?: string;
}

/** Returns HTML attributes that wire a custom element or Button as an AlertDialog trigger. */
export function alertDialogTriggerAttrs(
  target?: string,
): AlertDialogTriggerAttrs {
  return {
    "aria-haspopup": "dialog",
    "data-ormo-alert-dialog-trigger": "",
    "data-state": "closed",
    ...(target !== undefined ? { "data-ormo-alert-dialog-for": target } : {}),
  };
}
