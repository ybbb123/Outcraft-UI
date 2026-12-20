import { categories } from "./taxonomy.mjs";

export const SCHEMA_VERSION = 1;
const stop = new Set("a an and are as at be by can could find for from give have i in into is it look me of on or some that the to use want what when where which with would you".split(" "));
export const tokens = value => (String(value ?? "").slice(0, 1200).normalize("NFC").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) ?? [])
  .filter(word => word.length > 1 && !stop.has(word));

function stem(word) {
  if (word.length > 5 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

function normalized(vector) {
  let magnitude = 0;
  for (const value of vector) magnitude += value * value;
  if (!magnitude) return null;
  const norm = Math.sqrt(magnitude);
  return vector.map(value => value / norm);
}

function vocabulary(model) {
  if (!model?.words || model.words.length === 0) return null;
  const vectors = Uint8Array.from(atob(model.vectors), char => char.charCodeAt(0));
  if (vectors.length !== model.words.length * model.dimensions) throw new Error("Invalid word-vector model");
  return {
    dimensions: model.dimensions,
    rows: new Map(model.words.map((word, index) => [word, index * model.dimensions])),
    vectors,
  };
}

function embedding(words, model) {
  if (!model || !words.length) return null;
  const vector = new Float32Array(model.dimensions);
  for (const word of words) {
    const offset = model.rows.get(word) ?? model.rows.get(stem(word));
    if (offset === undefined) continue;
    for (let n = 0; n < vector.length; n += 1) vector[n] += model.vectors[offset + n] - 128;
  }
  return normalized(vector);
}

function similarity(left, right) {
  if (!left || !right) return 0;
  let value = 0;
  for (let n = 0; n < left.length; n += 1) value += left[n] * right[n];
  return value;
}

// Some upstream titles are copied from demo markup, not component labels.
function usableTitle(row) {
  const titleWords = tokens(row.title);
  return titleWords.length > Math.max(6, tokens(row.name).length * 3)
    ? row.name : row.title;
}

function oneEditAway(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return oneEditAway(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function weightedTerms(row, name, uniqueTerms, title) {
  const termMap = new Map();
  for (const [part, weight] of [
    [title, 4], [row.name, 3], [row.family, 2], [row.terms, 1.8],
    [row.description, 1], [name, 1.2], [row.category, 0.9], [row.framework, 0.9],
  ]) {
    for (const term of uniqueTerms(part)) termMap.set(term, (termMap.get(term) ?? 0) + weight);
  }
  return termMap;
}

// This is an explicit relationship, not an exact publisher implementation
// or semantic synonym. Only the small live gallery supplies these titles.
const exactKey = value => tokens(value).map(stem).join(" ");
function originalAlternatives(row, titles) {
  if (row.authorship !== "first-party-original" || !titles) return null;
  const names = new Map();
  for (const id of row.alternativesFor ?? []) {
    const [title, publisher] = titles[id] ?? [];
    if (!title || !publisher) continue;
    const slug = id.split("/").at(-1);
    const alternative = { id, title, publisher };
    for (const name of new Set([title, slug])) {
      for (const phrase of [name, publisher + " " + name, name + " " + publisher]) {
        const key = exactKey(phrase);
        if (key && !names.has(key)) names.set(key, alternative);
      }
    }
  }
  return names;
}

function rowVector(row, model, title) {
  const primary = tokens(`${title} ${row.family}`);
  return embedding([...primary, ...primary, ...tokens(`${row.description} ${row.terms}`)], model);
}

export function createSearch(catalogue, wordModel) {
  if (catalogue.schemaVersion !== SCHEMA_VERSION) throw new Error("Unsupported catalogue schema");
  const libraries = new Map(catalogue.libraries.map(library => [library.id, library]));
  const items = new Map(catalogue.components.map(row => [row.id, row]));
  let model = vocabulary(wordModel);
  const df = new Map();
  // More than a thousand rows share library, framework, category and name
  // labels. Normalize a short label once, not for every search record.
  const termLists = new Map();
  const uniqueTerms = value => {
    const tokenize = () => [...new Set(tokens(value).map(stem))];
    if (typeof value !== "string" || value.length > 90) return tokenize();
    if (!termLists.has(value)) termLists.set(value, tokenize());
    return termLists.get(value);
  };
  const exactNames = new Map();
  const nameWords = new Set();
  const index = catalogue.components.map(row => {
    const title = usableTitle(row);
    const counts = weightedTerms(row, libraries.get(row.library)?.name, uniqueTerms, title);
    for (const term of counts.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    const vector = model ? rowVector(row, model, title) : null;
    if (!exactNames.has(row.name)) exactNames.set(row.name, exactKey(row.name));
    const exact = exactNames.get(row.name);
    for (const word of exact.split(" ")) if (/^[a-z]{5,}$/.test(word)) nameWords.add(word);
    return { row, counts, length: counts.size, vector, exact, title,
      alternatives: originalAlternatives(row, catalogue.originalAlternativeTitles) };
  });
  termLists.clear();
  exactNames.clear();
  const average = index.reduce((total, record) => total + record.length, 0) / (index.length || 1);

  function setModel(words) {
    model = vocabulary(words)
    for(const record of index) {
      record.vector = model ? rowVector(record.row, model, record.title) : null;
    }
    wordModel=words
  }

  function find({ query = "", category, library, framework, license, kind, group = true, saved, browseOrder, limit = 24, offset = 0, semantic = true } = {}) {
    const input = String(query).trim().slice(0, 240);
    const raw = tokens(input).slice(0, 24);
    const exact = raw.map(stem).join(" ");
    // Correct only an unknown standalone word with one unambiguous name
    // match. Don't rewrite a prefix the visitor may still be typing.
    let correctedQuery;
    if (raw.length === 1 && /^[a-z]{5,}$/.test(exact) && !df.has(exact)
      && ![...nameWords].some(word => word.startsWith(exact))) {
      const candidates = [...nameWords].filter(word => oneEditAway(exact, word));
      if (candidates.length === 1) correctedQuery = candidates[0];
    }
    const rankedExact = correctedQuery ?? exact;
    const terms = correctedQuery ? [correctedQuery] : [...new Set(raw.map(stem))];
    const vector = semantic ? embedding(correctedQuery ? terms : raw, model) : null;
    const needsDropzone = terms.includes("file") && terms.includes("drag") && terms.includes("drop")
      && terms.every(term => ["file", "picker", "upload", "input", "drag", "drop", "dropzone"].includes(term));
    const idf = terms.map(term => Math.log(1 + (index.length - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5)));
    const matches = [];
    // A nonempty query with no searchable terms is not a browse request.
    for (const record of input && !terms.length ? [] : index) {
      const { row, counts, length } = record;
      if (saved && !saved.has(row.id)) continue;
      if ((category && row.category !== category) || (library && row.library !== library) ||
          (framework && row.framework !== framework) || (license && row.license.id !== license) ||
          (kind && row.kind !== kind)) continue;
      const originalAlternative = exact && record.alternatives?.get(exact);
      // This demo is intentionally tested with both a picker and a drop zone.
      const provenDropzone = needsDropzone && row.id === "chakra/file-upload";
      let keyword = 0;
      let coverage = 0;
      terms.forEach((term, position) => {
        const count = counts.get(term);
        if (!count) return;
        coverage += 1;
        keyword += idf[position] * count * 2.2 / (count + 1.2 * (0.5 + 0.5 * length / average));
      });
      const prefix = terms.length === 1 && terms[0].length > 2 && record.exact.split(" ").some(word => word.startsWith(terms[0]));
      const semantic = similarity(vector, record.vector);
      if (!provenDropzone && !originalAlternative && terms.length > 1 && coverage < Math.min(terms.length, Math.max(2, Math.ceil(terms.length / 2)))) continue;
      if (terms.length === 1 && !coverage && !prefix && !originalAlternative && (correctedQuery || semantic < 0.61)) continue;
      const fit = terms.length ? coverage / terms.length : 0;
      const score = keyword * 0.32 + fit * 2 + (record.exact === rankedExact && rankedExact ? 8 : prefix ? 0.65 : 0) + Math.max(0, semantic - 0.32) * 3;
      const match = { row, score, tier: !terms.length || fit === 1 || prefix ? "match" : "suggestion" };
      if (provenDropzone) {
        match.tier = "match";
        match.score += 12;
      }
      if (originalAlternative) {
        match.originalAlternative = originalAlternative;
        match.tier = "match";
        // Keep a native exact hit ahead of an independent alternative even
        // when the alternative happens to share its title or component family.
        match.score = 3.5;
      }
      matches.push(match);
    }

    const compare = (a, b) => a.tier.localeCompare(b.tier) || b.score - a.score || (libraries.get(a.row.library)?.order ?? 99) - (libraries.get(b.row.library)?.order ?? 99) ||
      a.row.title.localeCompare(b.row.title, "en") || a.row.id.localeCompare(b.row.id, "en");
    if (terms.length) matches.sort(compare);
    // Optional editorial order is for browsing only; rank before grouping and
    // pagination so the displayed variant and every page remain consistent.
    else if (browseOrder instanceof Map) {
      const rank = ({ row }) => browseOrder.get(row.id) ?? Infinity;
      matches.sort((a, b) => rank(a) - rank(b));
    }
    const result = [];
    const grouped = new Map();
    for (const entry of matches) {
      const key = entry.originalAlternative
        ? `alternative/${entry.row.id}`
        : `${entry.row.kind}/${entry.row.family}`;
      const bucket = group ? grouped.get(key) : null;
      if (bucket) {
        bucket.variants.push(entry.row.id);
        continue;
      }
      const hit = { ...entry, variants: [entry.row.id] };
      result.push(hit);
      grouped.set(key, hit);
    }
    const start = Math.max(0, Number.isInteger(offset) ? offset : 0);
    const size = Math.max(1, Math.min(60, Number.isInteger(limit) ? limit : 24));
    return {
      ...(correctedQuery ? { correctedQuery } : {}),
      total: result.length,
      strong: result.filter(hit => hit.tier === "match").length,
      implementations: matches.length,
      offset: start,
      nextOffset: result.length > start + size ? start + size : null,
      hits: result.slice(start, start + size),
    };
  }

  return { find, setModel, items, libraries, categories, get model(){return wordModel?.model ?? null}, catalogue };
}


// The startup transport interns duplicate dependency lists. Expand them before
// search/inspection, while the full catalogue and MCP continue to use plain
// publisher rows. Already-expanded data is accepted for cached deployments.
export function unpackGalleryEntry(data) {
  if (!Array.isArray(data.dependencySets)) return data;
  const { dependencySets, ...entry } = data;
  const fields = ["dependencies", "devDependencies", "registryDependencies"];
  entry.components = entry.components.map(({ dep, ...row }) => {
    for (const [i, field] of fields.entries()) {
      if (Number.isInteger(dep?.[i]) && Array.isArray(dependencySets[dep[i]]))
        row[field] = dependencySets[dep[i]];
    }
    return row;
  });
  return entry;
}

// Browsing tuples contain no install/source details. Zero is the optional
// field sentinel (null is a real value). Keep the schema separate from MCP.
export function unpackGalleryBrowse({ browseKeys, components, ...rest }) {
  if (!Array.isArray(browseKeys)) throw new Error("Unsupported browse payload");
  return {
    ...rest,
    components: components.map(tuple => {
      const row = {};
      for (let i = 0; i < tuple.length; i++) {
        if (tuple[i] !== 0) row[browseKeys[i]] = tuple[i];
      }
      return row;
    }),
  };
}
