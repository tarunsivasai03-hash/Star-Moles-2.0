/* Star Moles! — service worker for offline play.
   Code (HTML/CSS/JS) is network-first so updates show up right away;
   images and web fonts are cache-first. Bump VERSION when the asset list changes. */
const VERSION = "star-moles-v5";

const SPRITES = ["mole", "king-mole", "golden-mole", "ice-mole", "sleepy-mole"].flatMap((type) =>
  ["hungry", "fed", "sad", "leaving"].map((state) => `./assets/img/${type}-${state}.webp`));

const CORE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./js/storage.js",
  "./js/audio.js",
  "./js/effects.js",
  "./js/achievements.js",
  "./js/balance.js",
  "./js/game.js",
  "./assets/img/background.webp",
  "./assets/img/worm.webp",
  "./assets/img/win.webp",
  "./assets/img/cursor.png",
  "./assets/img/cursor-worm.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/favicon-32.png",
  ...SPRITES,
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const networkFirst = async (request) => {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === "navigate") return cache.match("./index.html");
    throw new Error("offline");
  }
};

const cacheFirst = async (request) => {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
};

// Google Fonts (CSS + font files): cached after the first visit so the game keeps its type offline
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (url.origin !== self.location.origin) return;
  const isCode = request.mode === "navigate" || ["script", "style", "manifest", "document"].includes(request.destination);
  event.respondWith(isCode ? networkFirst(request) : cacheFirst(request));
});
