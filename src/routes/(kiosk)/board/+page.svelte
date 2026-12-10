<script lang="ts">
	import { onMount } from 'svelte';
	import { Maximize } from '@lucide/svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { championLabel, ordinal, ribbonFor } from '#lib/domain/format.ts';
	import { formatCents, formatCentsWhole } from '#lib/domain/money.ts';
	import { formatWeight } from '#lib/domain/weights.ts';
	import type { BoardLot, BoardSnapshot } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Starts from the server render, then follows the live stream.
	let snap = $derived<BoardSnapshot | null>(data.snapshot);
	let connected = $state(true);
	let clock = $state('');
	let idle = $state(false);

	const cur = $derived(snap?.current ?? null);
	const bidText = (lot: { priceBasis: 'per_lb' | 'per_head' }, cents: number | null) =>
		cents === null
			? '—'
			: lot.priceBasis === 'per_lb'
				? formatCents(cents)
				: formatCentsWhole(cents);
	const placingText = (lot: BoardLot) =>
		championLabel(lot.champion) ??
		(lot.placing
			? `${ordinal(lot.placing)} place${lot.className ? ` · ${lot.className}` : ''}`
			: (lot.className ?? ''));

	const ribbonClass = (lot: BoardLot) => {
		if (lot.champion) return 'bg-purple-600 text-white';
		switch (ribbonFor(lot.placing)) {
			case 'blue':
				return 'bg-blue-600 text-white';
			case 'red':
				return 'bg-red-600 text-white';
			case 'white':
				return 'bg-white text-stone-900';
			case 'pink':
				return 'bg-pink-300 text-pink-950';
			case 'green':
				return 'bg-green-600 text-white';
			default:
				return 'bg-white/10 text-white';
		}
	};

	onMount(() => {
		let source: EventSource | null = null;
		let poll: ReturnType<typeof setInterval> | null = null;

		// Any event from the stream (board updates and 20-second pings) proves it is live.
		let lastSeen = Date.now();
		const seen = () => {
			lastSeen = Date.now();
			connected = true;
		};
		const connect = () => {
			source = new EventSource('/api/board/stream');
			source.addEventListener('board', (e) => {
				snap = JSON.parse((e as MessageEvent<string>).data) as BoardSnapshot;
				seen();
			});
			source.addEventListener('ping', seen);
			source.onopen = seen;
			source.onerror = () => (connected = false);
		};
		connect();

		// Safety net: if the stream drops or a proxy buffers it, poll until events flow again.
		const fallback = async () => {
			if (connected && Date.now() - lastSeen < 45_000) return;
			connected = false;
			try {
				const res = await fetch('/api/board');
				if (res.ok) snap = (await res.json()) as BoardSnapshot;
			} catch {
				/* stay on the last known board */
			}
		};
		poll = setInterval(() => void fallback(), 10_000);

		const tick = () =>
			(clock = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }));
		tick();
		const clockTimer = setInterval(tick, 15_000);

		let idleTimer: ReturnType<typeof setTimeout>;
		const wake = () => {
			idle = false;
			clearTimeout(idleTimer);
			idleTimer = setTimeout(() => (idle = true), 4000);
		};
		wake();
		window.addEventListener('mousemove', wake);

		return () => {
			source?.close();
			if (poll) clearInterval(poll);
			clearInterval(clockTimer);
			clearTimeout(idleTimer);
			window.removeEventListener('mousemove', wake);
		};
	});

	function fullscreen() {
		void document.documentElement.requestFullscreen?.();
	}
</script>

<svelte:head>
	<title>{snap ? `${snap.fair.name} Sale Board` : 'Sale Board'}</title>
	<meta name="robots" content="index" />
</svelte:head>

<div
	class="board relative flex min-h-screen flex-col overflow-hidden bg-stone-950 text-white {idle
		? 'cursor-none'
		: ''}"
>
	<div
		class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(127,29,29,0.55),transparent_60%)]"
	></div>

	<header class="relative flex items-center justify-between gap-6 px-[3vw] pt-[2.5vh]">
		<div class="flex items-center gap-4">
			<span class="rounded-xl bg-barn-50 p-1.5"><Logo size={44} /></span>
			<div>
				<p class="font-display text-[clamp(1.2rem,2.2vw,2.4rem)] leading-tight font-semibold">
					{snap?.fair.name}
				</p>
				<p class="text-[clamp(0.8rem,1.1vw,1.2rem)] tracking-[0.25em] text-hay-300 uppercase">
					{snap?.fair.year} Junior Livestock Sale
				</p>
			</div>
		</div>
		<div class="flex items-center gap-8 text-right">
			<div>
				<p class="text-[clamp(0.7rem,0.9vw,1rem)] tracking-widest text-stone-400 uppercase">
					Lots sold
				</p>
				<p class="text-[clamp(1.2rem,2.2vw,2.4rem)] font-bold tabular-nums">
					{snap?.totals.sold ?? 0}<span class="text-stone-500"> / {snap?.totals.lots ?? 0}</span>
				</p>
			</div>
			<div>
				<p class="text-[clamp(0.7rem,0.9vw,1rem)] tracking-widest text-stone-400 uppercase">
					Sale total
				</p>
				<p
					class="text-[clamp(1.2rem,2.2vw,2.4rem)] font-bold text-hay-300 tabular-nums"
					data-testid="board-total"
				>
					{formatCentsWhole((snap?.totals.grossCents ?? 0) + (snap?.totals.addonCents ?? 0))}
				</p>
			</div>
			<p
				class="hidden text-[clamp(1rem,1.6vw,1.8rem)] font-semibold text-stone-400 tabular-nums md:block"
			>
				{clock}
			</p>
		</div>
	</header>

	<main
		class="relative grid flex-1 gap-[2vw] px-[3vw] py-[3vh] lg:grid-cols-[1fr_minmax(18rem,28vw)]"
	>
		<section
			class="flex flex-col justify-center rounded-3xl bg-white/[0.04] p-[3vw] ring-1 ring-white/10"
			data-testid="board-current"
		>
			{#if cur}
				<div class="flex flex-wrap items-baseline justify-between gap-4">
					<p class="text-[clamp(1.5rem,3vw,3.5rem)] font-black tracking-wider text-hay-400">
						LOT {cur.lotNumber}
					</p>
					<p
						class="rounded-full bg-white/10 px-4 py-1 text-[clamp(0.9rem,1.4vw,1.6rem)] font-semibold"
					>
						{cur.species}
					</p>
				</div>
				<h1
					class="mt-[1vh] font-display text-[clamp(2.5rem,6.5vw,7.5rem)] leading-[1.02] font-semibold"
				>
					{cur.exhibitorName}
				</h1>
				<p class="mt-[1vh] text-[clamp(1.1rem,2vw,2.4rem)] text-stone-300">
					{cur.club ?? cur.clubType}
				</p>
				<div class="mt-[2vh] flex flex-wrap items-center gap-3 text-[clamp(1rem,1.5vw,1.8rem)]">
					{#if placingText(cur)}
						<span class="rounded-full px-4 py-1 font-semibold {ribbonClass(cur)}">
							{placingText(cur)}
						</span>
					{/if}
					{#if cur.weight}<span class="text-stone-300">{formatWeight(cur.weight)}</span>{/if}
					{#if cur.breed}<span class="text-stone-400">{cur.breed}</span>{/if}
				</div>

				<div
					class="mt-[4vh] flex flex-wrap items-end justify-between gap-6 border-t border-white/10 pt-[3vh]"
				>
					{#if cur.status === 'sold'}
						<div class="sold-stamp">
							<p
								class="text-[clamp(3rem,8vw,9rem)] leading-none font-black tracking-wider text-pasture-500"
							>
								SOLD
							</p>
							<p class="mt-2 text-[clamp(1.1rem,2vw,2.4rem)] text-stone-200">
								to <strong>{cur.buyers.join(' & ')}</strong>
							</p>
						</div>
						<div class="text-right">
							<p class="text-[clamp(2rem,5vw,6rem)] leading-none font-black tabular-nums">
								{bidText(cur, cur.bidCents)}<span class="text-[0.4em] text-stone-400">
									{cur.priceBasis === 'per_lb' ? '/lb' : ''}
								</span>
							</p>
							<p
								class="mt-2 text-[clamp(1.1rem,2vw,2.4rem)] font-semibold text-hay-300 tabular-nums"
							>
								{formatCents(cur.grossCents)}
							</p>
						</div>
					{:else if cur.status === 'no_sale'}
						<p class="text-[clamp(2rem,5vw,6rem)] font-black text-stone-500">NO SALE</p>
					{:else}
						<div>
							<p
								class="text-[clamp(0.9rem,1.3vw,1.5rem)] tracking-[0.3em] text-stone-400 uppercase"
							>
								Current bid
							</p>
							<p
								class="text-[clamp(3rem,9vw,10rem)] leading-none font-black tabular-nums"
								data-testid="board-bid"
							>
								{bidText(cur, cur.currentBidCents)}<span class="text-[0.35em] text-stone-400">
									{cur.priceBasis === 'per_lb' && cur.currentBidCents !== null ? '/lb' : ''}
								</span>
							</p>
						</div>
						{#if cur.estimateCents !== null && cur.priceBasis === 'per_lb'}
							<div class="text-right">
								<p
									class="text-[clamp(0.9rem,1.3vw,1.5rem)] tracking-[0.3em] text-stone-400 uppercase"
								>
									Lot total
								</p>
								<p class="text-[clamp(1.8rem,4vw,4.5rem)] font-bold text-hay-300 tabular-nums">
									{formatCents(cur.estimateCents)}
								</p>
							</div>
						{/if}
					{/if}
				</div>
				{#if cur.addonCount}
					<p class="mt-[2vh] text-[clamp(0.9rem,1.3vw,1.5rem)] text-pasture-500">
						+ {formatCents(cur.addonCents)} in add-ons from {cur.addonCount} supporter{cur.addonCount ===
						1
							? ''
							: 's'}
					</p>
				{/if}
			{:else}
				<div class="text-center">
					<p class="font-display text-[clamp(2.5rem,6vw,7rem)] font-semibold">
						Welcome to the sale
					</p>
					<p class="mt-4 text-[clamp(1.1rem,2vw,2.4rem)] text-stone-300">
						{snap?.totals.lots
							? `${snap.totals.lots} lots · the first animal will be in the ring shortly`
							: 'The sale order will appear here.'}
					</p>
				</div>
			{/if}
		</section>

		<aside class="flex flex-col gap-[2vh]">
			<div class="rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/10">
				<h2 class="mb-3 text-sm font-semibold tracking-[0.25em] text-stone-400 uppercase">
					Up next
				</h2>
				<ol class="space-y-2">
					{#each snap?.upNext ?? [] as lot (lot.lotId)}
						<li class="flex items-baseline gap-3 text-[clamp(0.9rem,1.25vw,1.4rem)]">
							<span class="w-12 shrink-0 font-bold text-hay-400 tabular-nums">{lot.lotNumber}</span>
							<span class="min-w-0 flex-1 truncate">{lot.exhibitorName}</span>
							<span class="shrink-0 text-stone-400">{lot.species.replace(/^Market /, '')}</span>
						</li>
					{:else}
						<li class="text-stone-500">—</li>
					{/each}
				</ol>
			</div>
			<div class="flex-1 rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/10">
				<h2 class="mb-3 text-sm font-semibold tracking-[0.25em] text-stone-400 uppercase">
					Recently sold
				</h2>
				<ol class="space-y-2">
					{#each snap?.recent.slice(0, 6) ?? [] as lot (lot.lotId)}
						<li class="text-[clamp(0.85rem,1.15vw,1.3rem)]">
							<div class="flex items-baseline gap-3">
								<span class="w-12 shrink-0 font-bold text-stone-400 tabular-nums">
									{lot.lotNumber}
								</span>
								<span class="min-w-0 flex-1 truncate">{lot.exhibitorName}</span>
								<span class="shrink-0 font-semibold text-pasture-500 tabular-nums">
									{formatCentsWhole(lot.grossCents)}
								</span>
							</div>
							<p class="truncate pl-15 text-[0.8em] text-stone-500">{lot.buyers.join(' & ')}</p>
						</li>
					{:else}
						<li class="text-stone-500">—</li>
					{/each}
				</ol>
			</div>
			{#if snap?.addonsOpen}
				<div class="flex items-center gap-4 rounded-3xl bg-hay-300 p-4 text-stone-900">
					<div
						class="qr size-[clamp(5rem,8vw,9rem)] shrink-0 rounded-lg bg-white p-2"
						aria-label="QR code for the add-on page"
					>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG generated server-side by the qrcode library from our own URL -->
						{@html data.qr}
					</div>
					<div>
						<p class="text-[clamp(1rem,1.4vw,1.6rem)] leading-tight font-bold">
							Add to any lot from your phone
						</p>
						<p class="mt-1 text-[clamp(0.8rem,1vw,1.1rem)] font-semibold break-all text-barn-900">
							{data.addonUrl}
						</p>
					</div>
				</div>
			{/if}
		</aside>
	</main>

	{#if snap?.message}
		<div
			class="relative bg-hay-400 px-[3vw] py-[1.5vh] text-center text-[clamp(1.1rem,2vw,2.4rem)] font-bold text-stone-950"
		>
			{snap.message}
		</div>
	{/if}

	<div
		class="absolute right-4 bottom-3 flex items-center gap-3 text-xs text-stone-500 transition-opacity {idle
			? 'opacity-0'
			: 'opacity-100'}"
	>
		<span class="inline-flex items-center gap-1.5">
			<span class="size-2 rounded-full {connected ? 'bg-pasture-500' : 'animate-pulse bg-barn-500'}"
			></span>{connected ? 'Live' : 'Reconnecting…'}
		</span>
		<button
			class="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-white/10"
			onclick={fullscreen}
		>
			<Maximize size={14} /> Full screen
		</button>
	</div>
</div>

<style>
	.qr :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.sold-stamp {
		animation: stamp 420ms cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	@keyframes stamp {
		from {
			transform: scale(1.6) rotate(-6deg);
			opacity: 0;
		}
		to {
			transform: scale(1) rotate(0);
			opacity: 1;
		}
	}
</style>
