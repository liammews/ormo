// @ts-ignore -- Astro source modules are resolved by Astro's compiler.
export { default as Button } from "./Button.astro";
export { setButtonState } from "./state";

export type {
  ButtonAsButtonProps,
  ButtonAsLinkProps,
  ButtonAsNonNativeProps,
  ButtonProps,
  ButtonType,
} from "./types";
export type { ButtonElement, ButtonState } from "./state";
