import { getVisibleArtists } from "./data.js";
import { getArtistStats } from "./storage.js";
import { applyAccent, shade } from "./color.js";

const RING_RADIUS = 42;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const toggleEl = document.getElementById("profile-toggle");
const ringProgressEl = document.getElementById("ring-progress");
const ringStop1 = document.getElementById("ring-stop-1");
const ringStop2 = document.getElementById("ring-stop-2");
const ringValueEl = document.getElementById("ring-value");
const ringSubEl = document.getElementById("ring-sub");
const ringPctEl = document.getElementById("ring-pct");
const albumCoverEl = document.getElementById("album-cover");
const albumNameEl = document.getElementById("album-name");
const albumStatEl = document.getElementById("album-stat");
const statStreakEl = document.getElementById("stat-streak");
const statPointsEl = document.getElementById("stat-points");
const statHintsEl = document.getElementById("stat-hints");

const params = new URLSearchParams(location.search);

/**
 * Album with the most stars lit. Ties break toward the more complete album,
 * then the larger one, so the pick is stable rather than array-order luck.
 */
function bestAlbum(artist, solvedIds) {
  const albums = new Map();

  for (const song of artist.songs) {
    const name = (song.album ?? "").trim();
    if (!name) continue;
    const entry = albums.get(name) ?? { total: 0, lit: 0 };
    entry.total += 1;
    if (solvedIds.includes(song.id)) entry.lit += 1;
    albums.set(name, entry);
  }

  let best = null;
  for (const [name, entry] of albums) {
    const candidate = { name, ...entry, ratio: entry.lit / entry.total };
    if (
      !best ||
      candidate.lit > best.lit ||
      (candidate.lit === best.lit && candidate.ratio > best.ratio) ||
      (candidate.lit === best.lit && candidate.ratio === best.ratio && candidate.total > best.total)
    ) {
      best = candidate;
    }
  }

  return best;
}

function render(artist) {
  const stats = getArtistStats(artist.id);
  const total = artist.songs.length;
  const lit = artist.songs.filter((s) => stats.solved.includes(s.id)).length;
  const pct = total ? lit / total : 0;

  applyAccent(document.documentElement, artist.accent);

  ringStop1.setAttribute("stop-color", artist.accent);
  ringStop2.setAttribute("stop-color", shade(artist.accent));
  ringProgressEl.setAttribute("stroke-dasharray", RING_CIRCUMFERENCE.toFixed(1));
  ringProgressEl.setAttribute("stroke-dashoffset", (RING_CIRCUMFERENCE * (1 - pct)).toFixed(1));

  ringValueEl.textContent = lit;
  ringSubEl.textContent = `of ${total} stars`;
  ringPctEl.textContent = `${Math.round(pct * 100)}% complete`;

  const album = bestAlbum(artist, stats.solved);
  if (album) {
    albumNameEl.textContent = album.name;
    albumStatEl.textContent = `${album.lit} of ${album.total} stars lit here`;
  } else {
    albumNameEl.textContent = "No album data yet";
    albumStatEl.textContent = "Add album names in lyrics.json";
  }
  applyAccent(albumCoverEl, artist.accent);

  statStreakEl.textContent = stats.bestStreak;
  statPointsEl.textContent = stats.points;
  statHintsEl.textContent = stats.scoredCount ? stats.avgHints.toFixed(1) : "—";
}

function renderToggle(artists, activeId, onSelect) {
  toggleEl.innerHTML = "";
  artists.forEach((artist) => {
    const segment = document.createElement("button");
    segment.type = "button";
    segment.className = "segment" + (artist.id === activeId ? " active" : "");
    applyAccent(segment, artist.accent);
    segment.textContent = artist.name;
    segment.addEventListener("click", () => onSelect(artist.id));
    toggleEl.appendChild(segment);
  });
}

try {
  const artists = await getVisibleArtists();
  let activeId = artists.some((a) => a.id === params.get("artist"))
    ? params.get("artist")
    : artists[0].id;

  const select = (id) => {
    activeId = id;
    const artist = artists.find((a) => a.id === id);
    renderToggle(artists, activeId, select);
    render(artist);
    history.replaceState(null, "", `?artist=${encodeURIComponent(id)}`);
  };

  select(activeId);
} catch (err) {
  ringSubEl.textContent = "Couldn't load stats";
  console.error(err);
}
