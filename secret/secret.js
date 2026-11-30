"use strict";

/*
 * THE MOVIE
 * Put the video at assets/secret/movie.mp4 (or change the path below).
 */
const MOVIE = "../assets/secret/movie.mp4";

/*
 * THE SIDE PHOTOS
 * Put photos in assets/secret/scenes/ and list when each one should appear.
 *   at:    when to switch, as "minutes:seconds" ("1:05", "0:12.5") or plain seconds (65)
 *   left:  photo for the left side (leave it out to keep the current left photo)
 *   right: photo for the right side (leave it out to keep the current right photo)
 * Use null to go back to the bookshelf on that side. Before the first scene, both sides show the bookshelf.
 */
const SCENES = [
  // { at: "0:05", left: "first-date-left.jpg", right: "first-date-right.jpg" },
  // { at: "0:42", left: "beach.jpg" },
  // { at: "1:30", left: null, right: null },
];

const SCENE_FOLDER = "../assets/secret/scenes/";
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

function seconds(at) {
  if (typeof at === "number") return at;
  return String(at).split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

const gate = document.getElementById("secret-gate");
const card = gate.querySelector(".secret-card");
const input = document.getElementById("secret-code");
const message = document.getElementById("secret-message");
const theatre = document.getElementById("secret-theatre");
const movie = document.getElementById("secret-movie");
const missing = document.getElementById("movie-missing");
let wrongCount = 0;

const scenes = SCENES
  .map((scene) => ({ ...scene, time: seconds(scene.at) }))
  .filter((scene) => Number.isFinite(scene.time))
  .sort((first, second) => first.time - second.time);

const sides = ["left", "right"].map((name) => ({
  name,
  layers: [...theatre.querySelectorAll(`.secret-scene-${name} .scene-photo`)],
  current: null,
  front: null,
}));

function photoUrl(file) {
  return file ? new URL(SCENE_FOLDER + file, document.baseURI).href : null;
}

function showPhoto(side, src) {
  if (side.current === src) return;
  side.current = src;
  if (!src) {
    if (side.front) side.front.classList.remove("is-shown");
    side.front = null;
    return;
  }
  const next = side.layers.find((layer) => layer !== side.front);
  next.src = src;
  next.decode().catch(() => {}).then(() => {
    if (side.current !== src) return;
    next.classList.add("is-shown");
    if (side.front && side.front !== next) side.front.classList.remove("is-shown");
    side.front = next;
  });
}

function syncScenes() {
  const now = movie.currentTime;
  for (const side of sides) {
    let file = null;
    for (const scene of scenes) {
      if (scene.time > now) break;
      if (side.name in scene) file = scene[side.name];
    }
    showPhoto(side, photoUrl(file));
  }
}

function followMovie() {
  syncScenes();
  if (!movie.paused && !movie.ended) requestAnimationFrame(followMovie);
}

function openTheatre() {
  for (const scene of scenes) {
    for (const file of [scene.left, scene.right]) if (file) new Image().src = photoUrl(file);
  }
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
movie.addEventListener("play", () => requestAnimationFrame(followMovie));
movie.addEventListener("seeked", syncScenes);
movie.addEventListener("timeupdate", syncScenes);
movie.addEventListener("error", () => {
  movie.hidden = true;
  missing.hidden = false;
});
input.focus();
