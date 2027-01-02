// Navigation seam: the app root registers the real router; canvas previews leave it unset (no-op).
// Keeping expo-router out of components lets the canvas host bundle them (expo-router cannot bundle there).
export type Navigator = { push: (href: string) => void; replace: (href: string) => void; back: () => void };
let nav: Navigator | null = null;

export function setNavigator(n: Navigator | null) {
  nav = n;
}

export const navigate = (href: string) => nav?.replace(href); // tab switches, flow completion
export const push = (href: string) => nav?.push(href);
export const back = () => nav?.back();

// Follow a link: push by default, replace when a flow step must not be returned to (receipts, confirmations).
export function go(href: string, replace?: boolean) {
  if (replace) navigate(href);
  else push(href);
}
