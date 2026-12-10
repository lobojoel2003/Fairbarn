/// <reference lib="webworker" />
/**
 * Offline support. App code and assets are cached on install; the weigh-in and ring-clerk
 * pages are kept from the last visit so a phone with no signal can still open them. Their
 * data lives in IndexedDB (see #lib/client/offline.svelte.ts), not here.
 */
import { self } from '$app/service-worker';
import { immutable, assets } from '$app/manifest';
import { version } from '$app/env';

const APP_CACHE = `fairbarn-app-${version}`;
const PAGE_CACHE = 'fairbarn-pages';
const OFFLINE_PAGES = ['/scale', '/ring', '/dashboard'];
const NEVER_CACHE = /^\/(api|pdf|export|logout|login|setup)(\/|$)/;

const precache = [
	...immutable.map((f) => `/${f.path}`.replace(/^\/\//, '/')),
	...assets.map((f) => `/${f.path}`.replace(/^\/\//, '/'))
];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(APP_CACHE)
			.then((cache) => cache.addAll(precache))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((k) => k.startsWith('fairbarn-app-') && k !== APP_CACHE)
						.map((k) => caches.delete(k))
				)
			)
			.then(() => self.clients.claim())
	);
});

const offlinePage = () =>
	new Response(
		`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · Fairbarn</title>
<body style="font-family:system-ui;margin:0;display:grid;place-items:center;min-height:100vh;background:#fafaf9;color:#1c1917">
<div style="max-width:28rem;padding:2rem;text-align:center"><h1 style="font-size:1.5rem">You are offline</h1>
<p>This page has not been opened on this device yet. The weigh-in station and ring clerk screens work offline once you have opened them with a connection.</p>
<p><a href="/scale" style="color:#7f1d1d">Weigh-in station</a> · <a href="/ring" style="color:#7f1d1d">Ring clerk</a></p></div></body>`,
		{ status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } }
	);

function pageKey(url: URL): string | null {
	const path = url.pathname.replace(/\/__data\.json$/, '') || '/';
	if (!OFFLINE_PAGES.includes(path)) return null;
	return url.pathname; // HTML and __data.json are cached separately, without the query string
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin || NEVER_CACHE.test(url.pathname)) return;

	// Build output and static files: cache first, they never change for a given version.
	if (precache.includes(url.pathname)) {
		event.respondWith(caches.match(url.pathname).then((hit) => hit ?? fetch(request)));
		return;
	}

	const key = pageKey(url);
	const isPage = request.mode === 'navigate' || url.pathname.endsWith('/__data.json');
	if (!isPage) return;

	// Pages: network first, falling back to the copy from the last visit.
	event.respondWith(
		(async () => {
			try {
				const response = await fetch(request);
				if (key && response.ok && response.type === 'basic' && !response.redirected) {
					const cache = await caches.open(PAGE_CACHE);
					await cache.put(key, response.clone());
				}
				return response;
			} catch {
				if (key) {
					const cached = await caches.match(key);
					if (cached) return cached;
				}
				return request.mode === 'navigate' ? offlinePage() : Response.error();
			}
		})()
	);
});

self.addEventListener('message', (event) => {
	if (event.data === 'clear-pages') event.waitUntil(caches.delete(PAGE_CACHE));
});
