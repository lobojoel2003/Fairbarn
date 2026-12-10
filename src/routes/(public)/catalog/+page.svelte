<script lang="ts">
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import { formatBid } from '#lib/domain/format.ts';
	import { formatCents } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let q = $state('');
	const shown = $derived(
		data.lots.filter((l) => {
			const s = q.trim().toLowerCase();
			return (
				!s ||
				String(l.lotNumber) === s ||
				l.exhibitorName.toLowerCase().includes(s) ||
				(l.club ?? '').toLowerCase().includes(s) ||
				l.species.toLowerCase().includes(s)
			);
		})
	);
</script>

<svelte:head><title>Sale catalog · {data.fair?.name ?? 'Fairbarn'}</title></svelte:head>

<div class="mb-6 flex flex-wrap items-end justify-between gap-4">
	<div>
		<h1 class="font-display text-3xl font-semibold">Sale catalog</h1>
		<p class="text-sm text-stone-500">{data.lots.length} lots in selling order</p>
	</div>
	<input
		class="input max-w-xs"
		placeholder="Find an exhibitor or lot"
		bind:value={q}
		aria-label="Search the catalog"
	/>
</div>

{#if data.lots.length === 0}
	<p class="card p-8 text-center text-stone-500">
		The sale order has not been posted yet. Check back after the show.
	</p>
{:else}
	<div class="card table-wrap">
		<table class="data-table">
			<thead>
				<tr>
					<th>Lot</th><th>Exhibitor</th><th>Animal</th><th>Placing</th><th>
						Result
					</th>{#if data.fair?.addonsOpen}<th></th>{/if}
				</tr>
			</thead>
			<tbody>
				{#each shown as l (l.lotId)}
					<tr>
						<td class="text-lg font-bold tabular-nums">{l.lotNumber}</td>
						<td>
							<span class="font-semibold">{l.exhibitorName}</span><span
								class="block text-xs text-stone-500"
							>
								{l.club ?? ''}
							</span>
						</td>
						<td>
							{l.species}<span class="block text-xs text-stone-500">{l.className ?? ''}</span>
						</td>
						<td><RibbonBadge placing={l.placing} champion={l.champion} /></td>
						<td>
							{#if l.status === 'sold'}
								<span class="font-semibold text-pasture-700">{formatCents(l.grossCents)}</span>
								<span class="block text-xs text-stone-500">
									{formatBid(l.priceBasis, l.bidCents)} · {l.buyers.join(', ')}
								</span>
							{:else if l.status === 'no_sale'}
								<span class="text-stone-400">No sale</span>
							{:else}
								<span class="text-stone-400">Not yet sold</span>
							{/if}
						</td>
						{#if data.fair?.addonsOpen}
							<td class="text-right">
								<a class="btn btn-secondary btn-sm" href="/addon/{l.lotNumber}">Add on</a>
							</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
