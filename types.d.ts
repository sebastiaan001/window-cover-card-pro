// Types for the type check only (npm run typecheck). Home Assistant doesn't load this file.

// The card's own elements are all HTML elements, so a query returns an HTMLElement (with style, dataset, hidden).
interface ParentNode {
  querySelector<E extends Element = HTMLElement>(selectors: string): E | null;
  querySelectorAll<E extends Element = HTMLElement>(selectors: string): NodeListOf<E>;
}

// Home Assistant's form element, used by the editor.
interface HaForm extends HTMLElement {
  hass: any;
  data: Record<string, any>;
  schema: any[];
  computeLabel: (s: { name: string; label?: string; text?: string }) => string;
  computeHelper: (s: { name: string }) => string | undefined;
}
interface HTMLElementTagNameMap { "ha-form": HaForm }

// What Home Assistant puts on window for custom cards.
interface Window {
  customCards?: { type: string; name: string; description?: string; preview?: boolean; documentationURL?: string }[];
  loadCardHelpers?: () => Promise<any>;
}
