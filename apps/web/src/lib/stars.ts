/** Star count, read once at build time. Null when GitHub can't be reached or the number is too small to mean anything. */
export async function starCount(): Promise<string | null> {
  try {
    const res = await fetch("https://api.github.com/repos/ybbb123/Outcraft-UI", { cache: "force-cache", signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const n = ((await res.json()) as { stargazers_count?: number }).stargazers_count ?? 0;
    if (n < 25) return null;
    return n < 1000 ? String(n) : `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  } catch {
    return null;
  }
}
