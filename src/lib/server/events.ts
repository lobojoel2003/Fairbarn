/**
 * Live updates for the sale board.
 *
 * Writers call publishBoard(fairId). The change goes out over Postgres NOTIFY so every app
 * instance hears it; each instance rebuilds the snapshot once and fans it out to its
 * connected board screens over Server-Sent Events.
 */
import type { BoardSnapshot } from '#lib/types.ts';
import { loadBoardSnapshot } from './board';
import { client } from './db';

const CHANNEL = 'fairbarn_board';
type Listener = (snapshot: BoardSnapshot) => void;

const listeners = new Map<number, Set<Listener>>();
const pending = new Map<number, ReturnType<typeof setTimeout>>();
let listening: Promise<boolean> | null = null;

function ensureListening(): Promise<boolean> {
	listening ??= client
		.listen(CHANNEL, (payload) => {
			const fairId = Number(payload);
			if (Number.isInteger(fairId)) schedule(fairId);
		})
		.then(() => true)
		.catch((err: unknown) => {
			console.warn('[fairbarn] LISTEN failed; board updates are local to this process', err);
			return false;
		});
	return listening;
}

/** Coalesce bursts (typing a bid) into one snapshot per fair every 75 ms. */
function schedule(fairId: number) {
	if (!listeners.get(fairId)?.size || pending.has(fairId)) return;
	pending.set(
		fairId,
		setTimeout(() => {
			pending.delete(fairId);
			void broadcast(fairId);
		}, 75)
	);
}

async function broadcast(fairId: number) {
	const subs = listeners.get(fairId);
	if (!subs?.size) return;
	try {
		const snapshot = await loadBoardSnapshot(fairId);
		if (!snapshot) return;
		for (const fn of subs) fn(snapshot);
	} catch (err) {
		console.error('[fairbarn] board snapshot failed', err);
	}
}

export function subscribeBoard(fairId: number, fn: Listener): () => void {
	void ensureListening();
	const set = listeners.get(fairId) ?? new Set();
	set.add(fn);
	listeners.set(fairId, set);
	return () => {
		set.delete(fn);
		if (set.size === 0) listeners.delete(fairId);
	};
}

export async function publishBoard(fairId: number) {
	const ok = await ensureListening();
	if (ok) {
		try {
			await client.notify(CHANNEL, String(fairId));
			return;
		} catch (err) {
			console.warn('[fairbarn] NOTIFY failed; updating local boards only', err);
		}
	}
	schedule(fairId);
}

export function boardSubscriberCount(): number {
	let n = 0;
	for (const set of listeners.values()) n += set.size;
	return n;
}
