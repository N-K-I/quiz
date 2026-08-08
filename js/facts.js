const FACTS_URL = new URL("../resources/facts.json", import.meta.url);

let cache = null;

export async function loadFacts() {
  if (cache) return cache;
  const res = await fetch(FACTS_URL);
  if (!res.ok) throw new Error(`Failed to load facts data: ${res.status}`);
  cache = await res.json();
  return cache;
}

export async function getSongFacts(artistId, songId) {
  const facts = await loadFacts();
  return facts[artistId]?.[songId] ?? {};
}

/**
 * Facts are keyed by hint number (1-based), mirroring the HINT1..HINT8 columns
 * they were authored against. Keys within the song's line count annotate that
 * line; anything beyond it is general song trivia with no line to sit on.
 */
export function splitFacts(rawFacts, lineCount) {
  const lineFacts = {};
  const extras = [];

  for (const [key, text] of Object.entries(rawFacts)) {
    const n = Number(key);
    if (!Number.isInteger(n) || n < 1) continue;
    if (n <= lineCount) lineFacts[n - 1] = text;
    else extras.push(text);
  }

  return { lineFacts, extras };
}
