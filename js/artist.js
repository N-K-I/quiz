import { getArtist, getVolumes, songsInVolume } from "./data.js";
import { getSolved } from "./storage.js";
import { applyAccent } from "./color.js";

const params = new URLSearchParams(location.search);
const artistId = params.get("artist");
const requestedVolume = Number(params.get("volume")) || null;

const nameEl = document.getElementById("artist-name");
const progressTextEl = document.getElementById("artist-progress-text");
const dotEl = document.getElementById("artist-dot");
const volumeToggleEl = document.getElementById("volume-toggle");
const constellationEl = document.getElementById("constellation");
const svgEl = document.getElementById("connector-svg");
const fillEl = document.getElementById("progress-fill");
const labelEl = document.getElementById("progress-label");

const PER_ROW = 4;
const ROW_HEIGHT = 76;

/** Stable pseudo-random in [0,1) — the scatter must not move between loads. */
function noise(seed) {
  const x = Math.sin(seed * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Serpentine rows of stars with per-star jitter, so the map reads as a
 * constellation rather than a grid. Positions are percentages of the
 * container, which keeps them correct at any width.
 */
function layoutNodes(count) {
  const rows = Math.max(1, Math.ceil(count / PER_ROW));

  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / PER_ROW);
    const col = i % PER_ROW;
    const serpentine = row % 2 === 0 ? col : PER_ROW - 1 - col;

    const xBase = 16 + serpentine * (68 / (PER_ROW - 1));
    const yBase = ((row + 0.5) / rows) * 100;

    return {
      x: clamp(xBase + (noise(i + 1) * 2 - 1) * 7, 10, 90),
      y: clamp(yBase + (noise(i + 51) * 2 - 1) * (28 / rows), 3, 97),
      size: 30 + noise(i + 101) * 12,
    };
  });
}

if (!artistId) {
  nameEl.textContent = "No artist selected";
} else {
  init();
}

async function init() {
  const artist = await getArtist(artistId);
  const volumes = getVolumes(artist);
  const volume = volumes.includes(requestedVolume) ? requestedVolume : volumes[0];
  const volumeSongs = songsInVolume(artist, volume);
  const solvedIds = getSolved(artistId);
  const solvedHere = volumeSongs.filter((s) => solvedIds.includes(s.id)).length;

  nameEl.textContent = artist.name;
  progressTextEl.textContent = `${solvedHere} of ${volumeSongs.length} stars lit`;
  applyAccent(dotEl, artist.accent);

  if (volumes.length > 1) {
    volumeToggleEl.hidden = false;
    volumeToggleEl.innerHTML = "";
    volumes.forEach((v) => {
      const segment = document.createElement("a");
      segment.href = `artist.html?artist=${encodeURIComponent(artistId)}&volume=${v}`;
      segment.className = "segment" + (v === volume ? " active" : "");
      applyAccent(segment, artist.accent);
      segment.textContent = `Vol. ${v}`;
      volumeToggleEl.appendChild(segment);
    });
  }

  fillEl.style.width = `${volumeSongs.length ? (solvedHere / volumeSongs.length) * 100 : 0}%`;
  labelEl.textContent = `${solvedHere} / ${volumeSongs.length}`;

  const nodes = layoutNodes(volumeSongs.length);
  const rows = Math.max(1, Math.ceil(volumeSongs.length / PER_ROW));
  constellationEl.style.minHeight = `${rows * ROW_HEIGHT}px`;

  constellationEl.querySelectorAll(".star").forEach((el) => el.remove());

  volumeSongs.forEach((song, index) => {
    const node = nodes[index];
    const star = document.createElement("a");
    star.href = `quiz.html?artist=${encodeURIComponent(artistId)}&song=${song.id}`;
    star.className = "star" + (solvedIds.includes(song.id) ? " solved" : "");
    star.style.left = `${node.x}%`;
    star.style.top = `${node.y}%`;
    star.style.width = `${node.size}px`;
    star.style.height = `${node.size}px`;
    star.style.animationDelay = `${(index % 7) * 0.4}s`;
    applyAccent(star, artist.accent);
    star.textContent = index + 1;
    constellationEl.appendChild(star);
  });

  svgEl.innerHTML = nodes.length
    ? `<polyline points="${nodes.map((n) => `${n.x.toFixed(2)},${n.y.toFixed(2)}`).join(" ")}" />`
    : "";
}
