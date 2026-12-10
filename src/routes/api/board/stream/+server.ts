import { error } from '@sveltejs/kit';
import { loadBoardSnapshot } from '#lib/server/board.ts';
import { subscribeBoard } from '#lib/server/events.ts';
import { getActiveFair } from '#lib/server/fair.ts';
import type { BoardSnapshot } from '#lib/types.ts';
import type { RequestHandler } from './$types';

/** Server-Sent Events feed for the projector board and the public web page. */
export const GET: RequestHandler = async ({ request }) => {
	const fair = await getActiveFair();
	if (!fair) error(404, 'No fair.');
	const encoder = new TextEncoder();
	let cleanup = () => {};

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			let closed = false;
			const write = (chunk: string) => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					cleanup();
				}
			};
			const send = (snapshot: BoardSnapshot | null) => {
				if (snapshot) write(`event: board\ndata: ${JSON.stringify(snapshot)}\n\n`);
			};
			const unsubscribe = subscribeBoard(fair.id, send);
			// A real event (not a comment) so the browser can tell a live stream from a buffered one.
			const keepalive = setInterval(() => write('event: ping\ndata: {}\n\n'), 20_000);
			cleanup = () => {
				if (closed) return;
				closed = true;
				clearInterval(keepalive);
				unsubscribe();
				try {
					controller.close();
				} catch {
					/* already closed */
				}
			};
			request.signal.addEventListener('abort', cleanup);
			write('retry: 3000\n\n');
			send(await loadBoardSnapshot(fair.id));
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream; charset=utf-8',
			'cache-control': 'no-cache, no-transform',
			connection: 'keep-alive',
			'x-accel-buffering': 'no'
		}
	});
};
