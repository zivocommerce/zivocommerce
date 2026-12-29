export function storefrontPortal(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  return document.querySelector<HTMLElement>(".zivo-shell") ?? document.body;
}
