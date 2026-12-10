<script lang="ts">
	import { Search } from '@lucide/svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let q = $state('');
	const shown = $derived.by(() => {
		const s = q.trim().toLowerCase();
		if (!s) return data.lots;
		return data.lots.filter(
			(l) =>
				String(l.lotNumber) === s ||
				l.exhibitorName.toLowerCase().includes(s) ||
				(l.club ?? '').toLowerCase().includes(s)
		);
	});
</script>

<svelte:head><title>Add to a lot · {data.fair?.name ?? 'Fairbarn'}</title></svelte:head>

<div class="mx-auto max-w-2xl">
	<h1 class="font-display text-3xl font-semibold">Add to a lot</h1>
	<p class="mt-2 text-stone-600">
		An add-on is a gift on top of the sale price. It goes to the young person who raised the animal,
		and they will send you a thank-you note.
	</p>

	{#if !data.fair?.addonsOpen}
		<p class="alert-info mt-6">
			Online add-ons are closed for this year’s sale. Please contact the fair office.
		</p>
	{:else}
		<div class="relative mt-6">
			<Search size={18} class="absolute top-3.5 left-3.5 text-stone-400" />
			<input
				class="input py-3 pl-11 text-base"
				placeholder="Search by exhibitor name, club or lot number"
				bind:value={q}
				aria-label="Search lots"
			/>
		</div>

		<ul class="mt-4 space-y-2">
			{#each shown as l (l.lotId)}
				<li>
					<a
						href="/addon/{l.lotNumber}"
						class="card flex items-center gap-4 p-4 transition hover:ring-barn-300"
					>
						<span
							class="grid size-12 shrink-0 place-items-center rounded-xl bg-barn-50 text-lg font-bold text-barn-800"
						>
							{l.lotNumber}
						</span>
						<span class="min-w-0 flex-1">
							<span class="block font-semibold">{l.exhibitorName}</span>
							<span class="block text-sm text-stone-500">
								{l.species}{l.club ? ` · ${l.club}` : ''}
							</span>
						</span>
						<RibbonBadge placing={l.placing} champion={l.champion} />
					</a>
				</li>
			{:else}
				<li class="card p-6 text-center text-stone-500">
					{data.lots.length
						? 'No lots match your search.'
						: 'The sale order has not been posted yet.'}
				</li>
			{/each}
		</ul>
	{/if}
</div>
