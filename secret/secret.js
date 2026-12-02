"use strict";

/*
 * THE MOVIE
 * Upload the video as secret/my_pretty.mp4 (same folder as this file). Nothing else needs to change.
 */
const MOVIE = "my_pretty.mp4";

const GHOST_EVERY_MS = 5000;
const GHOST_LIFE_MS = 4800;
const GHOSTS = [
  "He knows your phone number\u2026 so you\u2019d better get his right \u{1F440}",
  "Here\u2019s proof: yours is 604 704 1444 \u{1F60C}",
  "Hint: near the end of his, the same number shows up three times in a row \u{1F92B}",
  "This is a very important part of our relationship \u{1F495}",
  "I believe in you. Unlock that beautiful brain of yours \u{1F9E0}\u2728",
  "It shouldn\u2019t be taking this long\u2026 \u{1F608}",
];

const SALT = "shelf-of-hearts:";
const ANSWER = "f9fd5ff48df291a8cc39b7c3ea5775bd64d536ec9382ab495e3320133bd6d736";
const WRONG = [
  "Nope \u{1F60F} Try again.",
  "Hmm\u2026 are you sure you know him? \u{1F608}",
  "Wrong! He\u2019s going to hear about this. \u{1F608}",
  "So close (probably). One more try \u{1F48B}",
];

// Synchronous SHA-256, so the movie can start inside the same click that unlocks it.
function sha256Hex(text) {
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const k = [];
  const h = [];
  for (let n = 2, found = 0; found < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    if (found < 8) h[found] = (Math.sqrt(n) * 2 ** 32) | 0;
    k[found++] = (Math.cbrt(n) * 2 ** 32) | 0;
  }
  const bytes = new TextEncoder().encode(text);
  const words = new Uint32Array((((bytes.length + 8) >> 6) + 1) * 16);
  bytes.forEach((byte, i) => { words[i >> 2] |= byte << (24 - (i % 4) * 8); });
  words[bytes.length >> 2] |= 0x80 << (24 - (bytes.length % 4) * 8);
  words[words.length - 1] = bytes.length * 8;
  const hash = Uint32Array.from(h);
  const w = new Uint32Array(64);
  for (let block = 0; block < words.length; block += 16) {
    for (let i = 0; i < 64; i++) {
      if (i < 16) { w[i] = words[block + i]; continue; }
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    let [a, b, c, d, e, f, g, hh] = hash;
    for (let i = 0; i < 64; i++) {
      const t1 = hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + k[i] + w[i];
      const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c));
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((value, i) => { hash[i] += value; });
  }
  return Array.from(hash, (value) => value.toString(16).padStart(8, "0")).join("");
}

const gate = document.getElementById("secret-gate");
const card = gate.querySelector(".secret-card");
const input = document.getElementById("secret-code");
const message = document.getElementById("secret-message");
const theatre = document.getElementById("secret-theatre");
const movie = document.getElementById("secret-movie");
const missing = document.getElementById("movie-missing");
const ghostLayer = document.getElementById("secret-ghosts");
let wrongCount = 0;
let ghostIndex = 0;

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

// Pick a random spot where the ghost, including its drift, stays on screen and off the question card.
function placeGhost(ghost) {
  const pad = 12;
  const drift = 40;
  const width = ghost.offsetWidth;
  const height = ghost.offsetHeight;
  const box = card.getBoundingClientRect();
  const keepOut = { left: box.left - 10, right: box.right + 10, top: box.top - 10, bottom: box.bottom + 10 };
  const roomX = Math.max(0, innerWidth - width - 2 * (pad + drift));
  const roomY = Math.max(0, innerHeight - height - 2 * (pad + drift));
  let x = pad;
  let y = pad;
  for (let attempt = 0; attempt < 60; attempt++) {
    const tryX = pad + drift + Math.random() * roomX;
    const tryY = pad + drift + Math.random() * roomY;
    const area = { left: tryX - drift, right: tryX + width + drift, top: tryY - drift, bottom: tryY + height + drift };
    if (!overlaps(area, keepOut)) { x = tryX; y = tryY; break; }
    if (attempt === 59) {
      x = pad + roomX / 2;
      y = box.top - pad > innerHeight - box.bottom ? pad : innerHeight - height - pad;
    }
  }
  const angle = Math.random() * Math.PI * 2;
  ghost.style.setProperty("--x", `${Math.round(x)}px`);
  ghost.style.setProperty("--y", `${Math.round(y)}px`);
  ghost.style.setProperty("--dx", `${Math.round(Math.cos(angle) * drift)}px`);
  ghost.style.setProperty("--dy", `${Math.round(Math.sin(angle) * drift)}px`);
}

function showGhost() {
  if (gate.hidden || document.hidden) return;
  const ghost = document.createElement("p");
  ghost.className = "secret-ghost";
  ghost.textContent = GHOSTS[ghostIndex];
  ghostIndex = (ghostIndex + 1) % GHOSTS.length;
  ghostLayer.append(ghost);
  placeGhost(ghost);
  ghost.classList.add("is-floating");
  setTimeout(() => ghost.remove(), GHOST_LIFE_MS);
}

const ghostTimer = setInterval(showGhost, GHOST_EVERY_MS);

function openTheatre() {
  clearInterval(ghostTimer);
  ghostLayer.replaceChildren();
  gate.hidden = true;
  theatre.hidden = false;
  movie.src = MOVIE;
  movie.focus();
  const playing = movie.play();
  if (playing) playing.catch(() => {});
}

function unlock() {
  let digits = input.value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (sha256Hex(SALT + digits) === ANSWER) {
    openTheatre();
    return;
  }
  message.textContent = WRONG[wrongCount++ % WRONG.length];
  card.classList.remove("is-wrong");
  void card.offsetWidth;
  card.classList.add("is-wrong");
  input.select();
}

document.getElementById("secret-submit").addEventListener("click", unlock);
input.addEventListener("keydown", (event) => { if (event.key === "Enter") unlock(); });
movie.addEventListener("error", () => {
  movie.hidden = true;
  missing.hidden = false;
});
input.focus();
