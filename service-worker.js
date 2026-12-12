const CACHE_NAME = 'uninox-v1';
const ASSETS = [
    './',
    './index.html',
    './css/main.css',
    './css/editor.css',
    './css/mobile.css',
    './js/main.js'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
    );
});

self.addEventListener('fetch', (e) => {
    e.respondWith(
        caches.match(e.request).then((res) => res || fetch(e.request))
    );
});
