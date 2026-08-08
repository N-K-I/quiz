import { getVisibleArtists } from "./data.js";
import { applyAccent } from "./color.js";

const container = document.getElementById("artist-list");

const howtoLink = document.getElementById("howto-link");
const howtoSheet = document.getElementById("howto-sheet");
const howtoBackdrop = document.getElementById("howto-backdrop");
const howtoClose = document.getElementById("howto-close");

function openHowTo() {
  howtoSheet.classList.add("open");
  howtoBackdrop.classList.add("open");
}

function closeHowTo() {
  howtoSheet.classList.remove("open");
  howtoBackdrop.classList.remove("open");
}

howtoLink.addEventListener("click", openHowTo);
howtoClose.addEventListener("click", closeHowTo);
howtoBackdrop.addEventListener("click", closeHowTo);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeHowTo();
});

try {
  const artists = await getVisibleArtists();
  container.innerHTML = "";

  for (const artist of artists) {
    const row = document.createElement("a");
    row.href = `html/artist.html?artist=${encodeURIComponent(artist.id)}`;
    row.className = "artist-row";
    applyAccent(row, artist.accent);

    const dot = document.createElement("span");
    dot.className = "artist-dot";

    const name = document.createElement("span");
    name.className = "artist-row-name";
    name.textContent = artist.name;

    const count = document.createElement("span");
    count.className = "artist-row-count";
    count.textContent = `${artist.songs.length} songs`;

    const chevron = document.createElement("span");
    chevron.className = "artist-row-chevron";
    chevron.textContent = "›";

    row.append(dot, name, count, chevron);
    container.appendChild(row);
  }
} catch (err) {
  container.textContent = "Couldn't load artists — check resources/lyrics.json.";
  console.error(err);
}
