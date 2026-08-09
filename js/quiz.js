import { getSong, songsInVolume, starNumber } from "./data.js";
import { markSolved, registerGiveUp } from "./storage.js";
import { getSongFacts, splitFacts } from "./facts.js";

const params = new URLSearchParams(location.search);
const artistId = params.get("artist");
const songId = params.get("song");

const backLink = document.getElementById("back-link");
const breadcrumbEl = document.getElementById("quiz-breadcrumb");
const lineCounterEl = document.getElementById("line-counter");
const worthLabelEl = document.getElementById("worth-label");
const lyricLinesEl = document.getElementById("lyric-lines");
const revealRowEl = document.getElementById("reveal-row");
const feedbackEl = document.getElementById("quiz-feedback");
const unsolvedPanel = document.getElementById("unsolved-panel");
const form = document.getElementById("answer-form");
const input = document.getElementById("answer-input");
const skipButton = document.getElementById("skip-button");
const giveupButton = document.getElementById("giveup-button");
const solvedCard = document.getElementById("solved-card");
const solvedSongEl = document.getElementById("solved-song");
const solvedMetaEl = document.getElementById("solved-meta");
const solvedNextButton = document.getElementById("solved-next");
const tooltipEl = document.getElementById("fact-tooltip");
const scrollbarEl = document.getElementById("lyric-scrollbar");
const revealAlbumButton = document.getElementById("reveal-album");
const infoButton = document.getElementById("info-button");
const factOverlay = document.getElementById("fact-overlay");
const factCloseButton = document.getElementById("fact-close");
const factModalBody = document.getElementById("fact-modal-body");

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Lyrics mark underlined words with <angle brackets>. Escape everything
// first so no raw HTML from the data file can slip through, then turn
// just those escaped bracket pairs into real <u> tags.
function formatLyricLine(text) {
  return escapeHtml(text).replace(/&lt;(.+?)&gt;/g, "<u>$1</u>");
}

function normalize(str) {
  return str
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Every song is worth 2 points; peeking at the album gives one of them back. */
function worthFor(albumRevealed = false) {
  return albumRevealed ? 1 : 2;
}

function buildFactBadge(fact) {
  const wrap = document.createElement("span");
  wrap.className = "fact-wrap";

  const icon = document.createElement("button");
  icon.type = "button";
  icon.className = "fact-icon";
  icon.textContent = "✦";
  icon.dataset.fact = fact;
  icon.setAttribute("aria-label", "Fun fact about this line");

  wrap.appendChild(icon);
  return wrap;
}

// Custom scroll indicator: the native bar is hidden in CSS, this one fades in
// while the lyric list is being scrolled and fades out once it settles.
let scrollbarTimer = null;
let userIsScrolling = false;

function updateScrollbar() {
  const viewport = lyricLinesEl.clientHeight;
  const content = lyricLinesEl.scrollHeight;

  if (content <= viewport + 1) {
    scrollbarEl.classList.remove("visible");
    return;
  }

  // Geometry is kept current even while hidden, so the indicator is already
  // in the right place the instant it does appear.
  const thumb = Math.max(24, viewport * (viewport / content));
  const travel = viewport - thumb;
  const progress = lyricLinesEl.scrollTop / (content - viewport);

  scrollbarEl.style.height = `${thumb}px`;
  scrollbarEl.style.transform = `translateY(${progress * travel}px)`;

  // Only surface it for scrolling the user actually performed — the
  // auto-scroll after revealing a line must not flash it.
  if (!userIsScrolling) return;

  scrollbarEl.classList.add("visible");
  clearTimeout(scrollbarTimer);
  scrollbarTimer = setTimeout(() => {
    scrollbarEl.classList.remove("visible");
    userIsScrolling = false;
  }, 700);
}

function markUserScrolling() {
  userIsScrolling = true;
}

let openFactIcon = null;

function closeTooltip() {
  tooltipEl.hidden = true;
  openFactIcon = null;
}

/** Pin the tooltip above its star, flipping below when there is no room and
    clamping to the viewport so it stays fully on screen on narrow phones. */
function positionTooltip(icon) {
  const gap = 10;
  const edge = 12;
  const anchor = icon.getBoundingClientRect();
  // offsetWidth/Height ignore the popIn scale transform that is mid-flight
  // when we measure; getBoundingClientRect would report the shrunken box.
  const width = tooltipEl.offsetWidth;
  const height = tooltipEl.offsetHeight;

  let left = anchor.left + anchor.width / 2 - width / 2;
  left = Math.max(edge, Math.min(left, window.innerWidth - width - edge));

  let top = anchor.top - height - gap;
  if (top < edge) {
    top = Math.min(anchor.bottom + gap, window.innerHeight - height - edge);
  }

  tooltipEl.style.left = `${Math.round(left)}px`;
  tooltipEl.style.top = `${Math.round(top)}px`;
}

// One delegated listener covers every star, including the ones render()
// recreates on each reveal.
document.addEventListener("click", (event) => {
  const icon = event.target.closest(".fact-icon");
  if (!icon) {
    closeTooltip();
    return;
  }
  if (openFactIcon === icon) {
    closeTooltip();
    return;
  }
  tooltipEl.textContent = icon.dataset.fact ?? "";
  tooltipEl.hidden = false;
  openFactIcon = icon;
  positionTooltip(icon);
});

// A viewport-positioned tooltip can't follow its line, so dismiss it on move.
window.addEventListener("resize", closeTooltip);
document.addEventListener("scroll", closeTooltip, true);
lyricLinesEl.addEventListener("scroll", updateScrollbar, { passive: true });

// Flags that the scrolling about to happen came from the user, not from the
// programmatic scroll-to-bottom on reveal. Touch is flagged on start so iOS
// momentum keeps the indicator up until it settles.
["wheel", "touchstart", "touchmove", "pointerdown"].forEach((type) => {
  lyricLinesEl.addEventListener(type, markUserScrolling, { passive: true });
});

if (!artistId || !songId) {
  lyricLinesEl.textContent = "No song selected.";
} else {
  init();
}

async function init() {
  const { artist, song } = await getSong(artistId, songId);

  let lineFacts = {};
  let extraFacts = [];
  try {
    const raw = await getSongFacts(artistId, song.id);
    ({ lineFacts, extras: extraFacts } = splitFacts(raw, song.lines.length));
  } catch (err) {
    console.error(err);
  }

  infoButton.hidden = extraFacts.length === 0;

  const volume = song.volume ?? 1;
  const star = starNumber(artist, song);

  backLink.href = `artist.html?artist=${encodeURIComponent(artistId)}&volume=${volume}`;
  breadcrumbEl.textContent = `${artist.name} · Star ${star}`;

  let revealedCount = 1;
  let albumRevealed = false;

  const album = (song.album ?? "").trim();

  function renderAlbumHint() {
    if (albumRevealed) {
      revealAlbumButton.classList.add("revealed");
      revealAlbumButton.disabled = true;
      revealAlbumButton.innerHTML = "";
      const caption = document.createElement("span");
      caption.className = "album-caption";
      caption.textContent = "Album";
      const name = document.createElement("span");
      name.textContent = album;
      revealAlbumButton.append(caption, name);
    } else if (!album) {
      revealAlbumButton.disabled = true;
      revealAlbumButton.textContent = "No album";
      revealAlbumButton.title = "This song has no album in lyrics.json yet";
    } else {
      revealAlbumButton.textContent = "♪ Reveal album";
    }
  }

  // Appends exactly the newly revealed line rather than wiping and rebuilding
  // the whole list. Previously shown lines were being torn down and recreated
  // on every reveal, which replayed their lineIn animation too — the visible
  // "bounce" — instead of only the new line animating in.
  let renderedLineCount = 0;

  function appendLine(index) {
    const div = document.createElement("div");
    div.className = "lyric-line";

    const textSpan = document.createElement("span");
    textSpan.innerHTML = formatLyricLine(song.lines[index]);
    div.appendChild(textSpan);

    const fact = lineFacts[index];
    if (fact) {
      div.appendChild(buildFactBadge(fact));
    }

    lyricLinesEl.appendChild(div);
    renderedLineCount += 1;
  }

  function render() {
    lineCounterEl.textContent = `LINE ${revealedCount} OF ${song.lines.length}`;
    const worth = worthFor(albumRevealed);
    worthLabelEl.textContent = `WORTH ${worth} ${worth === 1 ? "PT" : "PTS"}`;

    while (renderedLineCount < revealedCount) {
      appendLine(renderedLineCount);
    }

    const allShown = revealedCount >= song.lines.length;
    revealRowEl.textContent = allShown ? "All lines revealed" : "＋ Reveal next line";
    revealRowEl.classList.toggle("done", allShown);
    renderAlbumHint();
  }
  render();

  function revealNextLine() {
    if (revealedCount < song.lines.length) {
      revealedCount += 1;
      render();
      // Instant, not smooth: the browser's scroll animation and the new
      // line's own lineIn animation were running at once, two independent
      // motions with different timing fighting each other — that was the
      // bounce. Snapping the scroll position puts the line in its final
      // spot immediately; lineIn is then the only motion the user sees.
      lyricLinesEl.scrollTop = lyricLinesEl.scrollHeight;
    }
  }

  function revealAlbum() {
    if (albumRevealed || !album) return;
    albumRevealed = true;
    render();
  }

  function lockForm() {
    input.disabled = true;
    skipButton.disabled = true;
    giveupButton.disabled = true;
  }

  function goToNextSong() {
    const songs = songsInVolume(artist, volume);
    const currentIndex = songs.findIndex((s) => s.id === song.id);
    const next = songs[currentIndex + 1];
    if (next) {
      location.href = `quiz.html?artist=${encodeURIComponent(artistId)}&song=${next.id}`;
    } else {
      location.href = `artist.html?artist=${encodeURIComponent(artistId)}&volume=${volume}`;
    }
  }

  function goBackToMap() {
    location.href = `artist.html?artist=${encodeURIComponent(artistId)}&volume=${volume}`;
  }

  function renderFactModal() {
    factModalBody.innerHTML = "";
    if (!extraFacts.length) {
      const empty = document.createElement("p");
      empty.className = "fact-modal-empty";
      empty.textContent = "No extra facts for this song yet.";
      factModalBody.appendChild(empty);
      return;
    }
    extraFacts.forEach((text) => {
      const item = document.createElement("p");
      item.className = "fact-modal-item";
      item.textContent = text;
      factModalBody.appendChild(item);
    });
  }

  function closeFactModal() {
    factOverlay.hidden = true;
  }

  infoButton.addEventListener("click", () => {
    renderFactModal();
    factOverlay.hidden = false;
  });
  factCloseButton.addEventListener("click", closeFactModal);
  factOverlay.addEventListener("click", (event) => {
    if (event.target === factOverlay) closeFactModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeFactModal();
  });

  revealRowEl.addEventListener("click", revealNextLine);
  revealAlbumButton.addEventListener("click", revealAlbum);

  // Unlike Give up, Skip doesn't show the answer or affect the streak — it's
  // just "not now", not a failed attempt.
  skipButton.addEventListener("click", goToNextSong);

  input.addEventListener("input", () => {
    feedbackEl.textContent = "";
    feedbackEl.className = "quiz-feedback";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (normalize(input.value) === normalize(song.title)) {
      const worth = worthFor(albumRevealed);
      markSolved(artistId, song.id, { hints: revealedCount, points: worth });
      unsolvedPanel.hidden = true;
      solvedSongEl.textContent = `"${song.title}" — ${artist.name}`;
      solvedMetaEl.textContent = `+${worth} ${worth === 1 ? "point" : "points"} · Star ${star} lit`;
      solvedCard.hidden = false;
    } else {
      feedbackEl.textContent = "Not quite — give it another go";
      feedbackEl.className = "quiz-feedback wrong";
      input.select();
    }
  });

  solvedNextButton.addEventListener("click", goToNextSong);

  giveupButton.addEventListener("click", () => {
    registerGiveUp(artistId);
    feedbackEl.textContent = `The answer was "${song.title}".`;
    feedbackEl.className = "quiz-feedback error";
    lockForm();
    setTimeout(goBackToMap, 1800);
  });
}
