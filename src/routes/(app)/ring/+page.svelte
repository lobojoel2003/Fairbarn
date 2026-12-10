<script lang="ts">
	import { onMount } from 'svelte';
	import { ArrowDown, ArrowUp, Printer, RefreshCw, Trophy, X } from '@lucide/svelte';
	import SyncIndicator from '#lib/components/SyncIndicator.svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import {
		cacheSet,
		enqueue,
		loadSnapshot,
		newOpId,
		onSyncResult,
		startSync,
		syncState,
		dismissRejected
	} from '#lib/client/offline.svelte.ts';
	import { moveItem } from '#lib/domain/sale-order.ts';
	import { formatRange, formatWeight } from '#lib/domain/weights.ts';
	import type { ShowSnapshot, SnapshotAnimal } from '#lib/types.ts';

	const CACHE_KEY = 'show-snapshot';
	let snapshot = $state<ShowSnapshot | null>(null);
	let fresh = $state(false);
	let speciesId = $state<number | null>(null);
	let classId = $state<number | null>(null);
	let draft = $state<number[]>([]);
	let dirty = $state(false);
	let saved = $state<string | null>(null);
	let grand = $state<number | null>(null);
	let reserve = $state<number | null>(null);

	const speciesList = $derived(
		snapshot?.species.filter((s) => snapshot!.animals.some((a) => a.speciesId === s.id)) ?? []
	);
	const classList = $derived(snapshot?.classes.filter((c) => c.speciesId === speciesId) ?? []);
	const inClass = (id: number) =>
		snapshot?.animals.filter((a) => a.classId === id && a.status === 'weighed') ?? [];
	const current = $derived(classList.find((c) => c.id === classId) ?? null);
	const showing = $derived(current ? inClass(current.id) : []);
	const byId = (id: number) => snapshot?.animals.find((a) => a.id === id);
	const unplaced = $derived(
		showing.filter((a) => !draft.includes(a.id)).sort((a, b) => (a.weight ?? 0) - (b.weight ?? 0))
	);
	const speciesAnimals = $derived(
		(
			snapshot?.animals.filter(
				(a) => a.speciesId === speciesId && a.status === 'weighed' && a.placing
			) ?? []
		).sort((a, b) => (a.placing ?? 99) - (b.placing ?? 99))
	);

	function pickSpecies(id: number) {
		speciesId = id;
		classId = null;
		const champs = snapshot?.animals.filter((a) => a.speciesId === id) ?? [];
		grand = champs.find((a) => a.champion === 'grand')?.id ?? null;
		reserve = champs.find((a) => a.champion === 'reserve')?.id ?? null;
	}

	function pickClass(id: number) {
		if (dirty && !confirm('Leave this class without saving its placings?')) return;
		classId = id;
		draft = inClass(id)
			.filter((a) => a.placing)
			.sort((a, b) => a.placing! - b.placing!)
			.map((a) => a.id);
		dirty = false;
		saved = null;
	}

	const place = (a: SnapshotAnimal) => {
		draft = [...draft, a.id];
		dirty = true;
	};
	const unplace = (id: number) => {
		draft = draft.filter((x) => x !== id);
		dirty = true;
	};
	const move = (i: number, d: number) => {
		draft = moveItem(draft, i, i + d);
		dirty = true;
	};

	let saveError = $state<string | null>(null);

	/** Queue an op in the background; the screen has already moved on. */
	function persist(op: Parameters<typeof enqueue>[0]) {
		void (async () => {
			try {
				await enqueue(op);
				if (snapshot) await cacheSet(CACHE_KEY, snapshot);
			} catch {
				saveError = 'Could not save on this device. Try again.';
			}
		})();
	}

	function savePlacings() {
		if (!snapshot || !current) return;
		const order = $state.snapshot(draft);
		// Update the screen first so the clerk can move straight to the next class.
		for (const a of inClass(current.id)) {
			const idx = order.indexOf(a.id);
			a.placing = idx >= 0 ? idx + 1 : null;
		}
		dirty = false;
		saveError = null;
		saved = `${current.name} placings saved${syncState.online ? '' : ' on this device'}.`;
		persist({
			kind: 'place',
			opId: newOpId(),
			at: new Date().toISOString(),
			classId: current.id,
			order
		});
	}

	function saveChampions() {
		if (!snapshot || !speciesId) return;
		if (grand && grand === reserve) {
			alert('Grand and reserve champion must be different animals.');
			return;
		}
		for (const a of snapshot.animals.filter((x) => x.speciesId === speciesId)) {
			a.champion = a.id === grand ? 'grand' : a.id === reserve ? 'reserve' : null;
		}
		saveError = null;
		saved = 'Champions saved.';
		persist({
			kind: 'champion',
			opId: newOpId(),
			at: new Date().toISOString(),
			speciesId,
			grandAnimalId: grand,
			reserveAnimalId: reserve
		});
	}

	async function refresh() {
		const res = await loadSnapshot<ShowSnapshot>('/api/offline', CACHE_KEY);
		if (res.data) snapshot = res.data;
		fresh = res.fresh;
		if (snapshot && speciesId === null && snapshot.species.length) {
			const first = snapshot.species.find((s) =>
				snapshot!.animals.some((a) => a.speciesId === s.id)
			);
			if (first) pickSpecies(first.id);
		}
	}

	onMount(() => {
		const stop = startSync();
		const off = onSyncResult(() => {});
		void refresh();
		return () => {
			stop();
			off();
		};
	});

	const placedCount = (id: number) => inClass(id).filter((a) => a.placing).length;
</script>

<svelte:head><title>Ring clerk · Fairbarn</title></svelte:head>

<div class="mb-5 flex flex-wrap items-center justify-between gap-3">
	<div>
		<h1 class="font-display text-2xl font-semibold">Ring clerk</h1>
		<p class="text-sm text-stone-500">
			Tap animals in placing order, then save. Works without signal.{fresh
				? ''
				: ' Showing the copy saved on this device.'}
		</p>
	</div>
	<div class="flex items-center gap-2">
		<SyncIndicator />
		<button class="btn btn-ghost btn-sm" onclick={refresh} aria-label="Refresh">
			<RefreshCw size={15} />
		</button>
	</div>
</div>

{#if syncState.rejected.length}
	<div class="alert-error mb-4 flex justify-between gap-3">
		<span>{syncState.rejected.map((r) => r.error).join(' ')}</span>
		<button onclick={dismissRejected} aria-label="Dismiss"><X size={16} /></button>
	</div>
{/if}

{#if !snapshot}
	<div class="card p-8 text-center text-stone-500">Loading classes…</div>
{:else}
	<div class="mb-4 flex flex-wrap gap-2">
		{#each speciesList as s (s.id)}
			<button
				class="btn {speciesId === s.id ? 'btn-primary' : 'btn-secondary'}"
				onclick={() => pickSpecies(s.id)}
			>
				{s.name}
			</button>
		{/each}
	</div>

	<div class="grid gap-6 lg:grid-cols-[18rem_1fr]">
		<aside class="space-y-2">
			{#each classList as c (c.id)}
				{@const n = inClass(c.id).length}
				<button
					class="card flex w-full items-center justify-between p-3 text-left transition hover:ring-barn-300 {classId ===
					c.id
						? 'ring-2 ring-barn-700'
						: ''}"
					onclick={() => pickClass(c.id)}
					disabled={n === 0}
				>
					<span>
						<span class="block font-semibold">{c.name}</span>
						<span class="block text-xs text-stone-500">{formatRange(c)} · {n} head</span>
					</span>
					{#if n > 0 && placedCount(c.id) === n}
						<span class="badge bg-pasture-50 text-pasture-700 ring-pasture-100">Placed</span>
					{:else if placedCount(c.id) > 0}
						<span class="badge bg-hay-50 text-hay-800 ring-hay-200">{placedCount(c.id)}/{n}</span>
					{/if}
				</button>
			{/each}
			{#if speciesId}
				<a class="btn btn-ghost w-full" href="/pdf/ring-sheets?species={speciesId}" target="_blank">
					<Printer size={15} /> Print ring sheets
				</a>
			{/if}
		</aside>

		<section>
			{#if saveError}<p class="alert-error mb-4" role="alert">{saveError}</p>
			{:else if saved}<p class="alert-success mb-4" role="status">{saved}</p>{/if}
			{#if !current}
				<div class="card p-8 text-center text-stone-500">Choose a class to place.</div>
			{:else}
				<div class="card p-4 sm:p-5">
					<div class="mb-4 flex flex-wrap items-center justify-between gap-2">
						<h2 class="font-display text-xl font-semibold">
							{current.name}
							<span class="text-sm font-normal text-stone-500">{formatRange(current)}</span>
						</h2>
						<div class="flex gap-2">
							<button
								class="btn btn-ghost btn-sm"
								onclick={() => {
									draft = [];
									dirty = true;
								}}
								disabled={!draft.length}
							>
								Clear
							</button>
							<button
								class="btn btn-primary"
								onclick={savePlacings}
								disabled={!dirty}
								data-testid="save-placings"
							>
								Save placings
							</button>
						</div>
					</div>

					<div class="grid gap-5 md:grid-cols-2">
						<div>
							<h3 class="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
								Placings
							</h3>
							{#if draft.length === 0}
								<p
									class="rounded-lg border-2 border-dashed border-stone-200 p-6 text-center text-sm text-stone-400"
								>
									Tap the first-place animal →
								</p>
							{/if}
							<ol class="space-y-1.5">
								{#each draft as id, i (id)}
									{@const a = byId(id)}
									{#if a}
										<li
											class="flex items-center gap-2 rounded-lg bg-white p-2 ring-1 ring-stone-200"
										>
											<RibbonBadge placing={i + 1} />
											<span class="min-w-0 flex-1">
												<span class="font-mono text-sm font-semibold">{a.earTag}</span>
												<span class="block truncate text-xs text-stone-500">
													{a.exhibitorName} · {formatWeight(a.weight)}
												</span>
											</span>
											<button
												class="btn btn-ghost btn-sm px-1.5"
												onclick={() => move(i, -1)}
												disabled={i === 0}
												aria-label="Move up"
											>
												<ArrowUp size={15} />
											</button>
											<button
												class="btn btn-ghost btn-sm px-1.5"
												onclick={() => move(i, 1)}
												disabled={i === draft.length - 1}
												aria-label="Move down"
											>
												<ArrowDown size={15} />
											</button>
											<button
												class="btn btn-ghost btn-sm px-1.5"
												onclick={() => unplace(id)}
												aria-label="Remove"
											>
												<X size={15} />
											</button>
										</li>
									{/if}
								{/each}
							</ol>
						</div>
						<div>
							<h3 class="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
								In the ring ({unplaced.length})
							</h3>
							<ul class="space-y-1.5">
								{#each unplaced as a (a.id)}
									<li>
										<button
											class="flex w-full items-center gap-3 rounded-lg bg-stone-50 p-2.5 text-left ring-1 ring-stone-200 hover:bg-hay-50 hover:ring-hay-300"
											onclick={() => place(a)}
										>
											<span
												class="grid size-8 place-items-center rounded-full bg-white text-sm font-bold text-stone-400 ring-1 ring-stone-200"
											>
												{draft.length + 1}
											</span>
											<span>
												<span class="font-mono text-sm font-semibold">{a.earTag}</span>
												<span class="block text-xs text-stone-500">
													{a.exhibitorName} · {formatWeight(a.weight)}
												</span>
											</span>
										</button>
									</li>
								{/each}
							</ul>
						</div>
					</div>
				</div>
			{/if}

			{#if speciesId && speciesAnimals.length}
				<div class="card mt-6 p-4 sm:p-5">
					<h2 class="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
						<Trophy size={18} class="text-purple-700" /> Champion drive
					</h2>
					<div class="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
						<div>
							<label class="label" for="grand">Grand champion</label>
							<select class="input" id="grand" bind:value={grand}>
								<option value={null}>—</option>
								{#each speciesAnimals as a (a.id)}<option value={a.id}>
										{a.earTag} · {a.exhibitorName} ({snapshot.classes.find(
											(c) => c.id === a.classId
										)?.name} #{a.placing})
									</option>{/each}
							</select>
						</div>
						<div>
							<label class="label" for="reserve">Reserve champion</label>
							<select class="input" id="reserve" bind:value={reserve}>
								<option value={null}>—</option>
								{#each speciesAnimals as a (a.id)}<option value={a.id}>
										{a.earTag} · {a.exhibitorName} ({snapshot.classes.find(
											(c) => c.id === a.classId
										)?.name} #{a.placing})
									</option>{/each}
							</select>
						</div>
						<button class="btn btn-primary" onclick={saveChampions}>Save champions</button>
					</div>
				</div>
			{/if}
		</section>
	</div>
{/if}
