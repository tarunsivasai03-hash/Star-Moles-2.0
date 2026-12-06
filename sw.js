/* Star Moles! — service worker for offline play.
   Code (HTML/CSS/JS) is network-first so updates show up right away;
   images are cache-first. Bump VERSION when the asset list changes. */
const VERSION = "star-moles-v2";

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

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const isCode = request.mode === "navigate" || ["script", "style", "manifest", "document"].includes(request.destination);
  event.respondWith(isCode ? networkFirst(request) : cacheFirst(request));
});
