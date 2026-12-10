<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatBid, formatDateTime } from '#lib/domain/format.ts';
	import { formatCents } from '#lib/domain/money.ts';
	import { formatRange, formatWeight } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const a = $derived(data.animal);
	let speciesId = $derived(data.animal.speciesId);
	const classesFor = $derived(data.species.find((s) => s.id === speciesId)?.classes ?? []);
</script>

<svelte:head><title>Tag {a.earTag} · Fairbarn</title></svelte:head>

<PageHeader
	title="Tag {a.earTag}"
	subtitle="{data.speciesName} · shown by {data.exhibitor.firstName} {data.exhibitor.lastName}"
>
	{#snippet actions()}
		<a class="btn btn-secondary" href="/exhibitors/{data.exhibitor.id}">← Exhibitor</a>
	{/snippet}
</PageHeader>

<FormMessage {form} />

<div class="grid gap-6 lg:grid-cols-3">
	<section class="card p-5 lg:col-span-2">
		<div class="mb-5 flex flex-wrap items-center gap-3">
			<StatusBadge status={a.status} />
			<RibbonBadge placing={a.placing} champion={a.champion} />
			{#if data.lot}
				<span class="badge bg-stone-100 text-stone-700 ring-stone-200">
					Lot {data.lot.lotNumber}
				</span>
				{#if data.lot.status === 'sold'}
					<span class="text-sm text-stone-600">
						Sold {formatBid(data.lot.priceBasis, data.lot.bidCents)} · {formatCents(
							data.lot.grossCents
						)}
					</span>
				{/if}
			{/if}
		</div>
		<form
			method="POST"
			action="?/update"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
			class="grid gap-3 sm:grid-cols-6"
		>
			<div class="sm:col-span-2">
				<label class="label" for="earTag">Ear tag</label><input
					class="input font-mono uppercase"
					id="earTag"
					name="earTag"
					value={a.earTag}
					required
				/>
			</div>
			<div class="sm:col-span-2">
				<label class="label" for="speciesId">Species</label>
				<select
					class="input"
					id="speciesId"
					name="speciesId"
					value={speciesId}
					onchange={(e) => (speciesId = Number(e.currentTarget.value))}
				>
					{#each data.species as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			</div>
			<div class="sm:col-span-2">
				<label class="label" for="classId">Class</label>
				<select class="input" id="classId" name="classId" value={a.classId ?? ''}>
					<option value="">None yet</option>
					{#each classesFor as c (c.id)}<option value={c.id}>
							{c.name} ({formatRange(c)})
						</option>{/each}
				</select>
			</div>
			<div class="sm:col-span-2">
				<label class="label" for="breed">Breed</label><input
					class="input"
					id="breed"
					name="breed"
					value={a.breed ?? ''}
				/>
			</div>
			<div class="sm:col-span-3">
				<label class="label" for="description">Markings</label><input
					class="input"
					id="description"
					name="description"
					value={a.description ?? ''}
				/>
			</div>
			<div class="sm:col-span-1">
				<label class="label" for="placing">Placing</label><input
					class="input"
					id="placing"
					name="placing"
					type="number"
					min="1"
					value={a.placing ?? ''}
				/>
			</div>
			<div class="sm:col-span-6">
				<label class="label" for="notes">Office notes</label><textarea
					class="input"
					id="notes"
					name="notes"
					rows="2">{a.notes ?? ''}</textarea
				>
			</div>
			<div class="flex justify-end sm:col-span-6">
				<button class="btn btn-primary">Save</button>
			</div>
		</form>
	</section>

	<section class="card p-5">
		<h2 class="mb-3 font-display text-lg font-semibold">Weigh-ins</h2>
		<form method="POST" action="?/weigh" use:enhance class="mb-4 flex gap-2">
			<input
				class="input"
				name="weight"
				inputmode="decimal"
				placeholder="Weight (lb)"
				aria-label="Weight in pounds"
				required
			/>
			<button class="btn btn-secondary">Record</button>
		</form>
		{#if data.history.length === 0}
			<p class="text-sm text-stone-500">Not weighed yet.</p>
		{:else}
			<ul class="divide-y divide-stone-100 text-sm">
				{#each data.history as h (h.w.id)}
					<li class="py-2">
						<div class="flex justify-between">
							<span class="font-semibold tabular-nums">{formatWeight(h.w.weight)}</span>
							<span class={h.w.inLimits ? 'text-pasture-700' : 'font-semibold text-barn-700'}>
								{h.w.inLimits ? (h.className ?? 'OK') : 'Out of limits'}
							</span>
						</div>
						<div class="text-xs text-stone-500">
							{formatDateTime(h.w.recordedAt)} · {h.by ?? 'unknown'}{h.w.device
								? ` · ${h.w.device}`
								: ''}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
