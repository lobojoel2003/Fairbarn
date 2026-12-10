/**
 * Offline storage for the scale and ring-clerk screens.
 *
 * - `cache` keeps the last snapshot of animals and classes so a phone that loses signal in
 *   the barn can keep looking up ear tags.
 * - `outbox` holds weigh-ins and placings recorded while offline. They are replayed to
 *   /api/sync in order whenever the connection is back, and removed once the server answers.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SyncOp, SyncOpResult } from '#lib/domain/sync.ts';
import { SYNC_BATCH_LIMIT } from '#lib/domain/sync.ts';

interface FairbarnDB extends DBSchema {
	outbox: { key: string; value: SyncOp & { queuedAt: number } };
	cache: { key: string; value: unknown };
}

let dbPromise: Promise<IDBPDatabase<FairbarnDB>> | null = null;
function db() {
	dbPromise ??= openDB<FairbarnDB>('fairbarn', 1, {
		upgrade(database) {
			database.createObjectStore('outbox', { keyPath: 'opId' });
			database.createObjectStore('cache');
		}
	});
	return dbPromise;
}

export interface Rejected {
	op: SyncOp;
	error: string;
}

export const syncState = $state({
	online: true,
	pending: 0,
	syncing: false,
	lastSyncAt: null as string | null,
	lastError: null as string | null,
	rejected: [] as Rejected[]
});

type ResultListener = (result: SyncOpResult, op: SyncOp) => void;
const listeners: ResultListener[] = [];

export function onSyncResult(fn: ResultListener) {
	listeners.push(fn);
	return () => {
		const i = listeners.indexOf(fn);
		if (i >= 0) listeners.splice(i, 1);
	};
}

export function newOpId(): string {
	if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
	// Fallback for plain-http LAN setups where randomUUID is unavailable.
	const b = crypto.getRandomValues(new Uint8Array(16));
	b[6] = (b[6] & 0x0f) | 0x40;
	b[8] = (b[8] & 0x3f) | 0x80;
	const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

async function refreshCount() {
	syncState.pending = await (await db()).count('outbox');
}

export async function enqueue(op: SyncOp) {
	await (await db()).put('outbox', { ...op, queuedAt: Date.now() });
	await refreshCount();
	void flush();
}

export async function cacheGet<T>(key: string): Promise<T | undefined> {
	return (await (await db()).get('cache', key)) as T | undefined;
}

export async function cacheSet(key: string, value: unknown) {
	await (await db()).put('cache', $state.snapshot(value), key);
}

let flushing: Promise<void> | null = null;

/** Send queued ops to the server. Safe to call often; concurrent calls share one run. */
export function flush(): Promise<void> {
	flushing ??= run().finally(() => {
		flushing = null;
	});
	return flushing;
}

async function run() {
	if (typeof navigator !== 'undefined' && !navigator.onLine) {
		syncState.online = false;
		return;
	}
	const database = await db();
	syncState.syncing = true;
	try {
		for (;;) {
			const queued = (await database.getAll('outbox')).sort((a, b) => a.queuedAt - b.queuedAt);
			if (queued.length === 0) break;
			const batch = queued.slice(0, SYNC_BATCH_LIMIT);
			const ops: SyncOp[] = batch.map(({ queuedAt: _q, ...op }) => op);
			const res = await fetch('/api/sync', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ops })
			});
			if (res.status === 401) throw new Error('Signed out. Sign in again to upload your records.');
			if (!res.ok) throw new Error(`Upload failed (${res.status}). Will retry.`);
			const { results } = (await res.json()) as { results: SyncOpResult[] };
			let progressed = false;
			for (const result of results) {
				const op = ops.find((o) => o.opId === result.opId);
				if (!op) continue;
				if (result.ok || !result.retry) {
					await database.delete('outbox', result.opId);
					progressed = true;
				}
				if (!result.ok && !result.retry) {
					syncState.rejected = [...syncState.rejected, { op, error: result.error ?? 'Rejected' }];
				}
				for (const fn of listeners) fn(result, op);
			}
			await refreshCount();
			if (!progressed) throw new Error(results.find((r) => r.error)?.error ?? 'Upload stalled.');
		}
		syncState.online = true;
		syncState.lastError = null;
		syncState.lastSyncAt = new Date().toISOString();
	} catch (err) {
		syncState.lastError = err instanceof Error ? err.message : String(err);
		if (err instanceof TypeError) syncState.online = false; // network failure
	} finally {
		syncState.syncing = false;
		await refreshCount();
	}
}

/** Start background syncing; returns a stop function. Call from onMount. */
export function startSync(intervalMs = 15_000): () => void {
	syncState.online = navigator.onLine;
	const online = () => {
		syncState.online = true;
		void flush();
	};
	const offline = () => {
		syncState.online = false;
	};
	const visible = () => {
		if (document.visibilityState === 'visible') void flush();
	};
	window.addEventListener('online', online);
	window.addEventListener('offline', offline);
	document.addEventListener('visibilitychange', visible);
	const timer = setInterval(() => void flush(), intervalMs);
	void refreshCount().then(() => flush());
	return () => {
		window.removeEventListener('online', online);
		window.removeEventListener('offline', offline);
		document.removeEventListener('visibilitychange', visible);
		clearInterval(timer);
	};
}

export function dismissRejected() {
	syncState.rejected = [];
}

/** Fetch a fresh snapshot when online, falling back to the cached copy. */
export async function loadSnapshot<T>(
	url: string,
	key: string
): Promise<{ data: T | null; fresh: boolean }> {
	try {
		const res = await fetch(url, { headers: { accept: 'application/json' } });
		if (res.ok) {
			const data = (await res.json()) as T;
			await cacheSet(key, data);
			syncState.online = true;
			return { data, fresh: true };
		}
	} catch {
		syncState.online = false;
	}
	return { data: (await cacheGet<T>(key)) ?? null, fresh: false };
}
