export interface TooltipTriggerAttrs {
  "data-ormo-tooltip-trigger": "";
  "data-state": "closed";
  "data-ormo-tooltip-for"?: string;
}

/** Returns HTML attributes that wire a custom element or Button as a Tooltip trigger. */
export function tooltipTriggerAttrs(target?: string): TooltipTriggerAttrs {
  return {
    "data-ormo-tooltip-trigger": "",
    "data-state": "closed",
    ...(target !== undefined ? { "data-ormo-tooltip-for": target } : {}),
  };
}
