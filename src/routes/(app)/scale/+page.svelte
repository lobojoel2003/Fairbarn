<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { CircleCheck, RefreshCw, TriangleAlert, X } from '@lucide/svelte';
	import SyncIndicator from '#lib/components/SyncIndicator.svelte';
	import TagScanner from '#lib/components/TagScanner.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import {
		cacheSet,
		dismissRejected,
		enqueue,
		loadSnapshot,
		newOpId,
		onSyncResult,
		startSync,
		syncState
	} from '#lib/client/offline.svelte.ts';
	import { normalizeTag } from '#lib/domain/format.ts';
	import {
		evaluateWeighIn,
		formatRange,
		formatWeight,
		roundToStep,
		type WeighResult
	} from '#lib/domain/weights.ts';
	import type { ShowSnapshot, SnapshotAnimal } from '#lib/types.ts';

	const CACHE_KEY = 'show-snapshot';

	let snapshot = $state<ShowSnapshot | null>(null);
	let fresh = $state(false);
	let loading = $state(true);
	let tagInput = $state('');
	let weightInput = $state('');
	let selected = $state<SnapshotAnimal | null>(null);
	let confirmOut = $state(false);
	let station = $state('Scale');
	let tagEl = $state<HTMLInputElement | null>(null);
	let weightEl = $state<HTMLInputElement | null>(null);

	type Recent = {
		opId: string;
		tag: string;
		name: string;
		weight: number;
		verdict: WeighResult;
		state: 'queued' | 'saved' | 'rejected';
		note?: string;
	};
	let recent = $state<Recent[]>([]);

	const speciesOf = (a: SnapshotAnimal) => snapshot?.species.find((s) => s.id === a.speciesId);
	const classesOf = (speciesId: number) =>
		snapshot?.classes.filter((c) => c.speciesId === speciesId) ?? [];
	const className = (id: number | null) => snapshot?.classes.find((c) => c.id === id)?.name ?? null;

	const matches = $derived.by(() => {
		const key = normalizeTag(tagInput);
		if (!snapshot || key.length < 2) return [];
		return snapshot.animals.filter((a) => a.tagKey.includes(key)).slice(0, 8);
	});

	const weight = $derived.by(() => {
		const n = Number(weightInput.replace(/,/g, ''));
		return weightInput.trim() && Number.isFinite(n) && n > 0 ? n : null;
	});

	const verdict = $derived.by<WeighResult | null>(() => {
		if (!selected || weight === null) return null;
		const sp = speciesOf(selected);
		return evaluateWeighIn({
			weight: roundToStep(weight, sp?.weightStep ?? 1),
			assignedClassId: selected.classId,
			speciesClasses: classesOf(selected.speciesId)
		});
	});

	const progress = $derived.by(() => {
		if (!snapshot) return [];
		return snapshot.species
			.map((s) => {
				const list = snapshot!.animals.filter(
					(a) => a.speciesId === s.id && a.status !== 'scratched' && a.status !== 'disqualified'
				);
				return {
					id: s.id,
					name: s.name,
					total: list.length,
					done: list.filter((a) => a.status === 'weighed' || a.status === 'out_of_limits').length,
					out: list.filter((a) => a.status === 'out_of_limits').length
				};
			})
			.filter((p) => p.total > 0);
	});

	async function refresh() {
		loading = true;
		const res = await loadSnapshot<ShowSnapshot>('/api/offline', CACHE_KEY);
		if (res.data) snapshot = res.data;
		fresh = res.fresh;
		loading = false;
		if (selected && snapshot)
			selected = snapshot.animals.find((a) => a.id === selected!.id) ?? null;
	}

	function lookup() {
		const key = normalizeTag(tagInput);
		if (!snapshot || !key) return;
		const exact = snapshot.animals.find((a) => a.tagKey === key);
		if (exact) void choose(exact);
		else if (matches.length === 1) void choose(matches[0]);
	}

	async function choose(a: SnapshotAnimal) {
		selected = a;
		tagInput = a.earTag;
		weightInput = '';
		confirmOut = false;
		await tick();
		weightEl?.focus();
	}

	function reset() {
		selected = null;
		tagInput = '';
		weightInput = '';
		confirmOut = false;
		void tick().then(() => tagEl?.focus());
	}

	function record() {
		if (!selected || weight === null || !verdict || !snapshot) return;
		if (verdict.inLimits === false && verdict.reason === 'invalid') return;
		if (!verdict.inLimits && !confirmOut) {
			confirmOut = true;
			return;
		}
		const animal = selected;
		const result = verdict;
		const sp = speciesOf(animal);
		const w = roundToStep(weight, sp?.weightStep ?? 1);
		const opId = newOpId();
		const at = new Date().toISOString();

		// Everything the volunteer sees changes right away, so scanning the next tag the moment
		// Record is tapped is safe. Saving happens in the background below.
		const row: Recent = {
			opId,
			tag: animal.earTag,
			name: animal.exhibitorName,
			weight: w,
			verdict: result,
			state: 'queued'
		};
		recent = [row, ...recent].slice(0, 25);
		const target = snapshot.animals.find((a) => a.id === animal.id);
		if (target) {
			target.weight = w;
			target.weighedAt = at;
			target.classId = result.classId;
			target.status = result.inLimits ? 'weighed' : 'out_of_limits';
		}
		navigator.vibrate?.(result.inLimits ? 40 : [80, 60, 80]);
		reset();

		// The row exists before the record is queued, so even an instant "Saved" from the server
		// finds it.
		void (async () => {
			try {
				await enqueue({ kind: 'weigh', opId, at, animalId: animal.id, weight: w, device: station });
				if (snapshot) await cacheSet(CACHE_KEY, snapshot);
			} catch {
				const item = recent.find((r) => r.opId === opId);
				if (item) {
					item.state = 'rejected';
					item.note = 'Could not save on this device. Weigh this animal again.';
				}
			}
		})();
	}

	onMount(() => {
		station = localStorage.getItem('fairbarn-station') ?? 'Scale 1';
		const stop = startSync();
		const off = onSyncResult((result) => {
			const item = recent.find((r) => r.opId === result.opId);
			if (!item) return;
			if (result.ok) {
				item.state = 'saved';
				if (result.weigh && result.weigh.inLimits !== item.verdict.inLimits)
					item.note = `Server: ${result.weigh.message}`;
			} else if (!result.retry) {
				item.state = 'rejected';
				item.note = result.error;
			}
		});
		void refresh().then(() => tagEl?.focus());
		return () => {
			stop();
			off();
		};
	});
</script>

<svelte:head><title>Weigh-in station · Fairbarn</title></svelte:head>

<div class="mx-auto max-w-3xl">
	<div class="mb-5 flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="font-display text-2xl font-semibold">Weigh-in station</h1>
			<p class="text-sm text-stone-500">
				{#if loading}Loading animals…{:else if snapshot}{snapshot.animals.length} animals on this device{fresh
						? ''
						: ' (saved copy)'}{:else}No animal list yet — connect once to download it.{/if}
			</p>
		</div>
		<div class="flex items-center gap-2">
			<SyncIndicator />
			<button class="btn btn-ghost btn-sm" onclick={refresh} aria-label="Refresh animal list">
				<RefreshCw size={15} />
			</button>
		</div>
	</div>

	{#if syncState.rejected.length}
		<div class="alert-error mb-4">
			<div class="flex items-start justify-between gap-3">
				<div>
					<strong>{syncState.rejected.length} weigh-in(s) were not accepted:</strong>
					<ul class="mt-1 list-disc pl-5">
						{#each syncState.rejected as r (r.op.opId)}<li>{r.error}</li>{/each}
					</ul>
				</div>
				<button onclick={dismissRejected} aria-label="Dismiss"><X size={16} /></button>
			</div>
		</div>
	{/if}

	<section class="card p-4 sm:p-6">
		<form
			class="flex gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				lookup();
			}}
		>
			<div class="flex-1">
				<label class="label" for="tag">Ear tag</label>
				<input
					bind:this={tagEl}
					bind:value={tagInput}
					oninput={() => {
						if (selected && normalizeTag(tagInput) !== selected.tagKey) selected = null;
					}}
					id="tag"
					class="input py-3 font-mono text-2xl tracking-wider uppercase"
					autocomplete="off"
					autocapitalize="characters"
					spellcheck="false"
					placeholder="Scan or type"
					data-testid="tag-input"
				/>
			</div>
			<div class="flex items-end gap-2">
				<TagScanner
					onscan={(v: string) => {
						tagInput = v;
						lookup();
					}}
				/>
				<button class="btn btn-primary btn-lg">Find</button>
			</div>
		</form>

		{#if !selected && matches.length > 0}
			<div class="mt-3 flex flex-wrap gap-2">
				{#each matches as m (m.id)}
					<button class="btn btn-secondary btn-sm font-mono" onclick={() => void choose(m)}>
						{m.earTag} · {m.exhibitorName}
					</button>
				{/each}
			</div>
		{:else if !selected && tagInput.trim().length >= 2 && snapshot}
			<p class="mt-3 text-sm text-barn-700">
				No animal with that tag. Check the tag, or ask the office to enter it.
			</p>
		{/if}

		{#if selected}
			{@const sp = speciesOf(selected)}
			<div class="mt-5 rounded-xl bg-stone-50 p-4 ring-1 ring-stone-200" data-testid="animal-card">
				<div class="flex flex-wrap items-start justify-between gap-2">
					<div>
						<p class="font-mono text-sm font-bold text-barn-800">{selected.earTag}</p>
						<p class="text-xl font-semibold">{selected.exhibitorName}</p>
						<p class="text-sm text-stone-600">
							#{selected.exhibitorNumber} · {selected.club ?? ''}
						</p>
					</div>
					<div class="text-right">
						<p class="font-semibold">{sp?.name}</p>
						<p class="text-sm text-stone-600">{className(selected.classId) ?? 'Class by weight'}</p>
						<div class="mt-1"><StatusBadge status={selected.status} /></div>
					</div>
				</div>
				{#if selected.weight}
					<p class="mt-2 text-xs text-stone-500">
						Last weighed {formatWeight(selected.weight)}. A new weight replaces it.
					</p>
				{/if}
				<p class="mt-2 text-xs text-stone-500">
					Limits: {classesOf(selected.speciesId)
						.filter((c) => c.minWeight !== null || c.maxWeight !== null)
						.map((c) => `${c.name} ${formatRange(c)}`)
						.join(' · ') || 'none'}
				</p>
			</div>

			<form
				class="mt-5"
				onsubmit={(e) => {
					e.preventDefault();
					record();
				}}
			>
				<label class="label" for="weight">Weight (lb)</label>
				<input
					bind:this={weightEl}
					bind:value={weightInput}
					oninput={() => (confirmOut = false)}
					id="weight"
					class="input py-4 text-center text-5xl font-bold tabular-nums"
					inputmode="decimal"
					autocomplete="off"
					placeholder="0"
					data-testid="weight-input"
				/>

				{#if verdict}
					<div
						class="mt-4 flex items-center gap-3 rounded-xl p-4 text-lg font-semibold {verdict.inLimits
							? 'bg-pasture-600 text-white'
							: 'animate-pulse bg-barn-700 text-white'}"
						role="status"
						data-testid="verdict"
					>
						{#if verdict.inLimits}<CircleCheck size={28} />{:else}<TriangleAlert size={28} />{/if}
						<div>
							<p class="text-xl">
								{verdict.inLimits ? `Made weight · ${verdict.className ?? 'OK'}` : 'OUT OF LIMITS'}
							</p>
							<p class="text-sm font-normal opacity-90">{verdict.message}</p>
						</div>
					</div>
				{/if}

				<div class="mt-4 flex gap-2">
					<button type="button" class="btn btn-secondary btn-lg" onclick={reset}>Cancel</button>
					<button
						class="btn btn-lg flex-1 {verdict && !verdict.inLimits
							? 'bg-barn-800 text-white hover:bg-barn-900'
							: 'btn-success'}"
						disabled={!verdict || (!verdict.inLimits && verdict.reason === 'invalid')}
						data-testid="record-weight"
					>
						{#if verdict && !verdict.inLimits}
							{confirmOut ? 'Tap again to record as out of limits' : 'Record (out of limits)'}
						{:else}
							Record weight
						{/if}
					</button>
				</div>
			</form>
		{/if}
	</section>

	{#if recent.length}
		<section class="mt-6">
			<h2 class="mb-2 text-sm font-semibold text-stone-600">This session</h2>
			<ul class="card divide-y divide-stone-100">
				{#each recent as r (r.opId)}
					<li class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
						<span class="min-w-0">
							<span class="font-mono font-semibold">{r.tag}</span> · {r.name}
							{#if r.note}<span class="block text-xs text-barn-700">{r.note}</span>{/if}
						</span>
						<span class="flex shrink-0 items-center gap-2">
							<span class="font-semibold tabular-nums {r.verdict.inLimits ? '' : 'text-barn-700'}">
								{formatWeight(r.weight)}
							</span>
							<span
								class="badge {r.state === 'saved'
									? 'bg-pasture-50 text-pasture-700 ring-pasture-100'
									: r.state === 'rejected'
										? 'bg-barn-50 text-barn-800 ring-barn-200'
										: 'bg-hay-50 text-hay-800 ring-hay-200'}"
							>
								{r.state === 'saved' ? 'Saved' : r.state === 'rejected' ? 'Rejected' : 'On device'}
							</span>
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if progress.length}
		<section class="mt-6 grid gap-3 sm:grid-cols-2">
			{#each progress as p (p.id)}
				<div class="card p-3">
					<div class="flex justify-between text-sm">
						<span class="font-semibold">{p.name}</span><span class="text-stone-500 tabular-nums">
							{p.done}/{p.total}
						</span>
					</div>
					<div class="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
						<div
							class="h-full bg-pasture-500"
							style="width: {p.total ? (p.done / p.total) * 100 : 0}%"
						></div>
					</div>
					{#if p.out}<p class="mt-1 text-xs font-semibold text-barn-700">
							{p.out} out of limits
						</p>{/if}
				</div>
			{/each}
		</section>
	{/if}

	<div class="mt-6 flex items-center gap-2 text-xs text-stone-500">
		<label for="station">Station name</label>
		<input
			id="station"
			class="input w-40 py-1 text-xs"
			bind:value={station}
			onchange={() => localStorage.setItem('fairbarn-station', station)}
		/>
		<span>· works without signal; weights upload when you reconnect.</span>
	</div>
</div>
