<script lang="ts">
	import { enhance } from '$app/forms';
	import { Gavel, Monitor, Search, UserPlus, X } from '@lucide/svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatBid } from '#lib/domain/format.ts';
	import { centsToInput, formatCents, formatCentsWhole, parseDollars } from '#lib/domain/money.ts';
	import { formatWeight } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let selectedId = $state<number | null>(null);
	let filter = $state('');
	let bid = $state('');
	let basis = $state<'per_lb' | 'per_head'>('per_lb');
	let buyerIds = $state<number[]>([]);
	let bidderInput = $state('');
	let bidderError = $state<string | null>(null);
	let showNewBuyer = $state(false);
	let busy = $state(false);

	const selected = $derived(data.lots.find((l) => l.id === selectedId) ?? null);
	const onBoard = $derived(data.lots.find((l) => l.id === data.board.lotId) ?? null);
	const visibleLots = $derived(
		data.lots.filter((l) => {
			const q = filter.trim().toLowerCase();
			return (
				!q ||
				String(l.lotNumber) === q ||
				l.exhibitor.toLowerCase().includes(q) ||
				l.species.toLowerCase().includes(q)
			);
		})
	);
	const bidCents = $derived(parseDollars(bid));
	const estimate = $derived(
		bidCents === null || !selected
			? null
			: basis === 'per_head'
				? bidCents
				: selected.weight
					? Math.round(bidCents * selected.weight)
					: null
	);
	const totals = $derived({
		sold: data.lots.filter((l) => l.status === 'sold').length,
		gross: data.lots.reduce((a, l) => a + (l.status === 'sold' ? (l.grossCents ?? 0) : 0), 0),
		remaining: data.lots.filter((l) => l.status === 'pending').length
	});
	const buyerLabel = (id: number) => {
		const b = data.buyers.find((x) => x.id === id);
		return b
			? `${b.bidderNumber ? `#${b.bidderNumber} ` : ''}${b.company ?? b.name}`
			: `Buyer ${id}`;
	};

	// Follow the board: pick the lot that is in the ring when the page loads or the board moves.
	let lastBoardLot: number | null = null;
	$effect(() => {
		if (data.board.lotId !== lastBoardLot) {
			lastBoardLot = data.board.lotId;
			if (data.board.lotId) select(data.board.lotId);
			else if (selectedId === null)
				select(data.lots.find((l) => l.status === 'pending')?.id ?? null);
		}
	});

	function select(id: number | null) {
		selectedId = id;
		const lot = data.lots.find((l) => l.id === id);
		basis = lot?.priceBasis ?? 'per_lb';
		bid =
			lot?.status === 'sold'
				? centsToInput(lot.bidCents)
				: lot && lot.id === data.board.lotId && data.board.bidCents !== null
					? centsToInput(data.board.bidCents)
					: '';
		buyerIds = lot?.status === 'sold' ? [...lot.buyerIds] : [];
		bidderInput = '';
		bidderError = null;
	}

	function addBidder() {
		const n = Number(bidderInput.trim().replace(/^#/, ''));
		const b = data.buyers.find((x) => x.bidderNumber === n);
		if (!b) {
			bidderError = `No buyer with bidder #${bidderInput}. Add them below.`;
			showNewBuyer = true;
			return;
		}
		if (!buyerIds.includes(b.id)) buyerIds = [...buyerIds, b.id];
		bidderInput = '';
		bidderError = null;
	}

	// Push the live bid to the board while the auctioneer calls it.
	let bidTimer: ReturnType<typeof setTimeout> | undefined;
	function pushBid() {
		clearTimeout(bidTimer);
		if (!selected || selected.id !== data.board.lotId || selected.status !== 'pending') return;
		bidTimer = setTimeout(() => {
			void fetch('/api/sale/bid', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ bidCents: parseDollars(bid) })
			});
		}, 250);
	}

	const nextPending = $derived(
		selected
			? (data.lots.find((l) => l.status === 'pending' && l.lotNumber > selected.lotNumber) ?? null)
			: null
	);

	const submitting = () => {
		busy = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = false;
		};
	};
</script>

<svelte:head><title>Sale clerk · Fairbarn</title></svelte:head>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
	<div>
		<h1 class="font-display text-2xl font-semibold">Sale clerk</h1>
		<p class="text-sm text-stone-500">
			{totals.sold} sold · {totals.remaining} to go · {formatCentsWhole(totals.gross)} so far
		</p>
	</div>
	<a class="btn btn-secondary" href="/board" target="_blank"><Monitor size={16} /> Open board</a>
</div>

{#if form?.error}<p class="alert-error mb-4" role="alert">{form.error}</p>{/if}

{#if data.lots.length === 0}
	<div class="card p-8 text-center text-stone-500">
		No sale order yet. Build it under <a class="link" href="/sale-order">Sale order</a>.
	</div>
{:else}
	<div class="grid gap-5 xl:grid-cols-[22rem_1fr]">
		<aside class="card flex max-h-[75vh] flex-col overflow-hidden">
			<div class="border-b border-stone-200 p-3">
				<div class="relative">
					<Search size={15} class="absolute top-2.5 left-3 text-stone-400" />
					<input
						class="input pl-9"
						placeholder="Lot #, exhibitor, species"
						bind:value={filter}
						aria-label="Find a lot"
					/>
				</div>
			</div>
			<ul class="flex-1 divide-y divide-stone-100 overflow-y-auto">
				{#each visibleLots as lot (lot.id)}
					<li>
						<button
							class="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-stone-50 {selectedId ===
							lot.id
								? 'bg-hay-50'
								: ''}"
							onclick={() => select(lot.id)}
						>
							<span
								class="w-10 text-center text-lg font-bold tabular-nums {lot.status === 'pending'
									? 'text-stone-900'
									: 'text-stone-400'}"
							>
								{lot.lotNumber}
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm font-semibold">{lot.exhibitor}</span>
								<span class="block truncate text-xs text-stone-500">
									{lot.species}{lot.className ? ` · ${lot.className}` : ''}
								</span>
							</span>
							{#if lot.id === data.board.lotId}
								<span class="badge bg-barn-800 text-white ring-barn-900">On board</span>
							{:else if lot.status === 'sold'}
								<span class="text-xs font-semibold text-pasture-700 tabular-nums">
									{formatCentsWhole(lot.grossCents)}
								</span>
							{:else if lot.status === 'no_sale'}
								<span class="text-xs text-stone-400">No sale</span>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		</aside>

		<section>
			{#if selected}
				<div class="card overflow-hidden">
					<div
						class="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 bg-stone-50 p-5"
					>
						<div>
							<p class="text-sm font-semibold tracking-wide text-barn-800 uppercase">
								Lot {selected.lotNumber}
							</p>
							<h2 class="font-display text-3xl font-semibold">{selected.exhibitor}</h2>
							<p class="text-stone-600">{selected.club ?? ''}</p>
							<p class="mt-2 flex flex-wrap items-center gap-2 text-sm">
								<span class="font-semibold">{selected.species}</span>
								{#if selected.className}<span class="text-stone-500">
										{selected.className}
									</span>{/if}
								<RibbonBadge placing={selected.placing} champion={selected.champion} />
								<span class="text-stone-500">
									Tag {selected.earTag} · {formatWeight(selected.weight)}
								</span>
							</p>
						</div>
						<div class="flex flex-col items-end gap-2">
							<StatusBadge status={selected.status} />
							{#if selected.id !== data.board.lotId}
								<form method="POST" action="?/bring" use:enhance>
									<input type="hidden" name="lotId" value={selected.id} />
									<button class="btn btn-primary"><Monitor size={16} /> Put on board</button>
								</form>
							{:else}
								<span class="text-xs font-semibold text-barn-700">● Showing on the board</span>
							{/if}
							{#if selected.addonCents}<span class="text-xs text-stone-500">
									{formatCents(selected.addonCents)} in add-ons
								</span>{/if}
						</div>
					</div>

					<form method="POST" action="?/sell" use:enhance={submitting} class="space-y-5 p-5">
						<input type="hidden" name="lotId" value={selected.id} />
						<input type="hidden" name="priceBasis" value={basis} />
						{#each buyerIds as id (id)}<input type="hidden" name="buyerId" value={id} />{/each}

						<div class="grid gap-4 md:grid-cols-[1fr_auto]">
							<div>
								<div class="mb-1 flex items-center justify-between">
									<label class="label mb-0" for="bid">Winning bid</label>
									<div class="inline-flex rounded-lg bg-stone-100 p-0.5 text-xs font-semibold">
										<button
											type="button"
											class="rounded-md px-2 py-1 {basis === 'per_lb'
												? 'bg-white shadow'
												: 'text-stone-500'}"
											onclick={() => (basis = 'per_lb')}
										>
											per lb
										</button>
										<button
											type="button"
											class="rounded-md px-2 py-1 {basis === 'per_head'
												? 'bg-white shadow'
												: 'text-stone-500'}"
											onclick={() => (basis = 'per_head')}
										>
											per head
										</button>
									</div>
								</div>
								<div class="relative">
									<span
										class="absolute top-1/2 left-4 -translate-y-1/2 text-3xl font-bold text-stone-400"
									>
										$
									</span>
									<input
										id="bid"
										name="bid"
										class="input py-4 pl-10 text-4xl font-bold tabular-nums"
										inputmode="decimal"
										autocomplete="off"
										placeholder={basis === 'per_lb' ? '4.25' : '1500'}
										bind:value={bid}
										oninput={pushBid}
										data-testid="bid-input"
									/>
									<span class="absolute top-1/2 right-4 -translate-y-1/2 text-lg text-stone-400">
										{basis === 'per_lb' ? '/lb' : 'per head'}
									</span>
								</div>
							</div>
							<div class="rounded-xl bg-stone-50 p-4 text-right ring-1 ring-stone-200 md:min-w-48">
								<p class="text-xs font-semibold tracking-wide text-stone-500 uppercase">
									Lot total
								</p>
								<p class="text-3xl font-bold text-barn-800 tabular-nums">
									{estimate === null ? '—' : formatCents(estimate)}
								</p>
								{#if basis === 'per_lb' && selected.weight}<p class="text-xs text-stone-500">
										× {formatWeight(selected.weight)}
									</p>{/if}
							</div>
						</div>

						<div>
							<label class="label" for="bidder">Buyer bidder numbers</label>
							<div class="flex flex-wrap items-center gap-2">
								{#each buyerIds as id (id)}
									<span
										class="inline-flex items-center gap-1 rounded-full bg-barn-50 py-1 pr-1 pl-3 text-sm font-semibold text-barn-900 ring-1 ring-barn-200"
									>
										{buyerLabel(id)}
										<button
											type="button"
											class="rounded-full p-0.5 hover:bg-barn-100"
											onclick={() => (buyerIds = buyerIds.filter((b) => b !== id))}
											aria-label="Remove buyer"
										>
											<X size={14} />
										</button>
									</span>
								{/each}
								<input
									id="bidder"
									class="input w-36"
									placeholder="Bidder #"
									inputmode="numeric"
									bind:value={bidderInput}
									onkeydown={(e) => {
										if (e.key === 'Enter') {
											e.preventDefault();
											addBidder();
										}
									}}
									data-testid="bidder-input"
								/>
								<button type="button" class="btn btn-secondary" onclick={addBidder}>Add</button>
								<button
									type="button"
									class="btn btn-ghost"
									onclick={() => (showNewBuyer = !showNewBuyer)}
								>
									<UserPlus size={16} /> New buyer
								</button>
							</div>
							{#if bidderError}<p class="mt-1 text-sm text-barn-700">{bidderError}</p>{/if}
							{#if buyerIds.length > 1}<p class="hint">
									Buyer group: the price is split evenly on their invoices.
								</p>{/if}
						</div>

						<div class="flex flex-wrap gap-3 border-t border-stone-100 pt-5">
							<button
								class="btn btn-lg flex-1 bg-barn-800 text-xl tracking-wide text-white hover:bg-barn-900"
								disabled={busy || !bidCents || !buyerIds.length}
								data-testid="sold-button"
							>
								<Gavel size={22} />
								{selected.status === 'sold' ? 'Correct sale' : 'SOLD'}
							</button>
							{#if selected.status === 'pending'}
								<button class="btn btn-secondary btn-lg" formaction="?/nosale" disabled={busy}>
									No sale
								</button>
							{:else}
								<button
									class="btn btn-secondary btn-lg"
									formaction="?/reopen"
									disabled={busy}
									onclick={(e) => {
										if (!confirm('Reopen this lot? Its buyers will be removed.'))
											e.preventDefault();
									}}
								>
									Reopen
								</button>
							{/if}
						</div>
					</form>

					{#if selected.status === 'sold'}
						<div
							class="flex flex-wrap items-center justify-between gap-3 border-t border-pasture-100 bg-pasture-50 px-5 py-4"
						>
							<p class="font-semibold text-pasture-700">
								Sold {formatBid(selected.priceBasis, selected.bidCents)} = {formatCents(
									selected.grossCents
								)} to {selected.buyerIds.map(buyerLabel).join(', ')}
							</p>
							{#if nextPending}
								<form method="POST" action="?/bring" use:enhance>
									<input type="hidden" name="lotId" value={nextPending.id} />
									<button class="btn btn-primary">Next: lot {nextPending.lotNumber} →</button>
								</form>
							{/if}
						</div>
					{/if}
				</div>

				{#if showNewBuyer}
					<form
						method="POST"
						action="?/addBuyer"
						class="card mt-4 grid gap-3 p-4 sm:grid-cols-6"
						use:enhance={() =>
							async ({ result, update }) => {
								if (result.type === 'success' && result.data?.newBuyerId) {
									buyerIds = [...buyerIds, result.data.newBuyerId as number];
									showNewBuyer = false;
									bidderError = null;
								}
								await update({ reset: result.type === 'success' });
							}}
					>
						<p class="text-sm font-semibold sm:col-span-6">Register a buyer</p>
						<div class="sm:col-span-1">
							<label class="label" for="nb-num">Bidder #</label><input
								class="input"
								id="nb-num"
								name="bidderNumber"
								type="number"
								value={Number(bidderInput) || data.nextBidder}
								required
							/>
						</div>
						<div class="sm:col-span-2">
							<label class="label" for="nb-name">Name</label><input
								class="input"
								id="nb-name"
								name="name"
								required
							/>
						</div>
						<div class="sm:col-span-3">
							<label class="label" for="nb-company">Business</label><input
								class="input"
								id="nb-company"
								name="company"
							/>
						</div>
						<div class="sm:col-span-3">
							<label class="label" for="nb-phone">Phone</label><input
								class="input"
								id="nb-phone"
								name="phone"
								type="tel"
							/>
						</div>
						<div class="sm:col-span-3">
							<label class="label" for="nb-email">Email</label><input
								class="input"
								id="nb-email"
								name="email"
								type="email"
							/>
						</div>
						<div class="flex justify-end gap-2 sm:col-span-6">
							<button type="button" class="btn btn-ghost" onclick={() => (showNewBuyer = false)}>
								Cancel
							</button><button class="btn btn-primary">Add buyer</button>
						</div>
					</form>
				{/if}
			{:else}
				<div class="card p-8 text-center text-stone-500">Pick a lot from the list.</div>
			{/if}

			<form
				method="POST"
				action="?/message"
				use:enhance={() =>
					async ({ update }) =>
						update({ reset: false })}
				class="card mt-4 flex flex-wrap items-end gap-2 p-4"
			>
				<div class="min-w-60 flex-1">
					<label class="label" for="message">Board announcement</label>
					<input
						class="input"
						id="message"
						name="message"
						maxlength="160"
						placeholder="Sale resumes at 1:30 · Thank you to our buyers!"
						value={data.board.message}
					/>
				</div>
				<button class="btn btn-secondary">Show on board</button>
				{#if onBoard}<span class="w-full text-xs text-stone-500">
						Board is showing lot {onBoard.lotNumber}.
					</span>{/if}
			</form>
		</section>
	</div>
{/if}
