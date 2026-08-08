const DATA_URL = new URL("../resources/lyrics.json", import.meta.url);

let cache = null;

export async function loadData() {
  if (cache) return cache;
  const res = await fetch(DATA_URL);
  if (!res.ok) throw new Error(`Failed to load lyrics data: ${res.status}`);
  cache = await res.json();
  return cache;
}

/**
 * Artists to offer in the UI. An artist with `hidden: true` in lyrics.json is
 * kept in the data (and still reachable by direct URL) but not listed.
 */
export async function getVisibleArtists() {
  const data = await loadData();
  return data.artists.filter((a) => !a.hidden);
}

export async function getArtist(artistId) {
  const data = await loadData();
  const artist = data.artists.find((a) => a.id === artistId);
  if (!artist) throw new Error(`Unknown artist: ${artistId}`);
  return artist;
}

export async function getSong(artistId, songId) {
  const artist = await getArtist(artistId);
  const song = artist.songs.find((s) => s.id === Number(songId));
  if (!song) throw new Error(`Unknown song ${songId} for artist ${artistId}`);
  return { artist, song };
}

export function getVolumes(artist) {
  return [...new Set(artist.songs.map((s) => s.volume ?? 1))].sort((a, b) => a - b);
}

export function songsInVolume(artist, volume) {
  return artist.songs.filter((s) => (s.volume ?? 1) === volume);
}

export function starNumber(artist, song) {
  return songsInVolume(artist, song.volume ?? 1).findIndex((s) => s.id === song.id) + 1;
}
