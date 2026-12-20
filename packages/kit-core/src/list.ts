/**
 * Pure list navigation: typeahead buffering, arrow movement that skips disabled
 * items, and fuzzy scoring for filtered lists (combobox, command palette).
 */

export interface TypeaheadState { buffer: string; at: number }

/**
 * Append a key to the typeahead buffer (reset after `timeout` ms of quiet) and
 * return the index of the next matching label, starting after `from`. Typing the
 * same letter repeatedly cycles through items that start with it, as native
 * selects do.
 */
export function typeahead(
  state: TypeaheadState,
  key: string,
  now: number,
  labels: readonly string[],
  from: number,
  disabled: (i: number) => boolean = () => false,
  timeout = 1000,
) {
  const buffer = now - state.at > timeout ? key : state.buffer + key;
  state.buffer = buffer;
  state.at = now;
  const q = buffer.toLowerCase();
  const repeated = q.length > 1 && [...q].every(c => c === q[0]);
  const needle = repeated ? q[0]! : q;
  const n = labels.length;
  const start = repeated || q.length === 1 ? from + 1 : from;
  for (let k = 0; k < n; k++) {
    const i = (((start + k) % n) + n) % n;
    if (!disabled(i) && labels[i]!.toLowerCase().startsWith(needle)) return i;
  }
  return -1;
}

/** Move from `index` by `delta` (or to "first"/"last"), skipping disabled items. */
export function move(
  index: number,
  delta: number | "first" | "last",
  count: number,
  disabled: (i: number) => boolean = () => false,
  loop = true,
) {
  if (count === 0) return -1;
  if (delta === "first" || delta === "last") {
    const dir = delta === "first" ? 1 : -1;
    for (let k = 0, i = dir === 1 ? 0 : count - 1; k < count; k++, i += dir) if (!disabled(i)) return i;
    return -1;
  }
  let i = index;
  for (let k = 0; k < count; k++) {
    i += delta;
    if (i < 0 || i >= count) {
      if (!loop) return index;
      i = (i + count) % count;
    }
    if (!disabled(i)) return i;
  }
  return index;
}

/**
 * Fuzzy score of `query` against `text`, 0 when not every query character is
 * found in order. Prefix and word-start matches score highest; consecutive runs
 * beat scattered hits; shorter texts edge out longer ones.
 */
export function fuzzy(query: string, text: string) {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const t = text.toLowerCase();
  if (t === q) return 10;
  if (t.startsWith(q)) return 8 + q.length / t.length;
  const word = t.indexOf(" " + q);
  if (word >= 0) return 6 + q.length / t.length;
  const sub = t.indexOf(q);
  if (sub >= 0) return 4 + q.length / t.length;
  let score = 0, ti = 0, run = 0;
  for (const c of q) {
    const found = t.indexOf(c, ti);
    if (found < 0) return 0;
    run = found === ti ? run + 1 : 1;
    const atWord = found === 0 || t[found - 1] === " " || t[found - 1] === "-";
    score += run + (atWord ? 2 : 0);
    ti = found + 1;
  }
  return Math.min(3.9, score / (q.length * 3) + 1);
}
