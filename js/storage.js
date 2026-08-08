const STORAGE_KEY = "lyricquiz:progress";

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function writeAll(progress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

/**
 * Normalised entry for one artist. Older saves only had `solved`, so every
 * field is defaulted here rather than assumed present.
 */
function artistEntry(progress, artistId) {
  const entry = progress[artistId] ?? {};
  return {
    solved: entry.solved ?? [],
    records: entry.records ?? {},
    bestStreak: entry.bestStreak ?? 0,
    currentStreak: entry.currentStreak ?? 0,
  };
}

export function getSolved(artistId) {
  return artistEntry(readAll(), artistId).solved;
}

export function isSolved(artistId, songId) {
  return getSolved(artistId).includes(Number(songId));
}

export function markSolved(artistId, songId, { hints = 1, points = 0 } = {}) {
  const progress = readAll();
  const entry = artistEntry(progress, artistId);
  const id = Number(songId);

  // Replaying a song you already solved shouldn't inflate the streak, but a
  // better result (fewer hints) should still replace the recorded one.
  if (!entry.solved.includes(id)) {
    entry.solved = [...entry.solved, id];
    entry.currentStreak += 1;
    entry.bestStreak = Math.max(entry.bestStreak, entry.currentStreak);
  }

  const previous = entry.records[id];
  if (!previous || points > previous.points) {
    entry.records[id] = { hints, points };
  }

  progress[artistId] = entry;
  writeAll(progress);
}

export function registerGiveUp(artistId) {
  const progress = readAll();
  const entry = artistEntry(progress, artistId);
  entry.currentStreak = 0;
  progress[artistId] = entry;
  writeAll(progress);
}

export function getArtistStats(artistId) {
  const entry = artistEntry(readAll(), artistId);
  const records = Object.values(entry.records);
  const points = records.reduce((sum, r) => sum + (r.points ?? 0), 0);
  const totalHints = records.reduce((sum, r) => sum + (r.hints ?? 0), 0);

  return {
    solved: entry.solved,
    points,
    bestStreak: entry.bestStreak,
    avgHints: records.length ? totalHints / records.length : 0,
    scoredCount: records.length,
  };
}
