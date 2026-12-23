/**
 * Let the keyboard reach an Original that is operated, not just looked at. Leaves the author's own tabindex, role and
 * label alone, and does nothing inside a link or button. Returns a function that puts everything back.
 */
export function focusable(host: HTMLElement, label: string): () => void {
  if (host.hasAttribute("tabindex") || host.closest("a,button,[aria-hidden=true],[inert]")) return () => {};
  const added = Object.entries({ tabindex: "0", role: "group", "aria-label": label }).filter(([k]) => !host.hasAttribute(k));
  for (const [k, v] of added) host.setAttribute(k, v);
  return () => { for (const [k] of added) host.removeAttribute(k); };
}
