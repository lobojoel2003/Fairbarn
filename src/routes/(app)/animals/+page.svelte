<script lang="ts">
	import { Search } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatWeight } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Animals · Fairbarn</title></svelte:head>

<PageHeader title="Animals" subtitle="{data.animals.length} shown" />

<form method="GET" class="mb-4 flex flex-wrap gap-2" data-sveltekit-keepfocus>
	<div class="relative min-w-60 flex-1">
		<Search size={16} class="absolute top-2.5 left-3 text-stone-400" />
		<input class="input pl-9" name="q" placeholder="Ear tag or exhibitor" value={data.filter.q} />
	</div>
	<select
		class="input w-auto"
		name="species"
		value={data.filter.species ?? ''}
		onchange={(e) => e.currentTarget.form?.requestSubmit()}
	>
		<option value="">All species</option>
		{#each data.species as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
	</select>
	<select
		class="input w-auto"
		name="status"
		value={data.filter.status ?? ''}
		onchange={(e) => e.currentTarget.form?.requestSubmit()}
	>
		<option value="">Any status</option>
		<option value="entered">Not weighed</option>
		<option value="weighed">Made weight</option>
		<option value="out_of_limits">Out of limits</option>
		<option value="scratched">Scratched</option>
		<option value="disqualified">Disqualified</option>
	</select>
	<button class="btn btn-secondary">Filter</button>
</form>

{#if data.animals.length === 0}
	<EmptyState title="No animals match">
		Try a different filter, or add animals from an exhibitor’s page.
	</EmptyState>
{:else}
	<div class="card table-wrap">
		<table class="data-table">
			<thead>
				<tr>
					<th>Tag</th><th>Exhibitor</th><th>Species / class</th><th class="num">Weight</th><th>
						Placing
					</th><th>Status</th><th class="num">Lot</th>
				</tr>
			</thead>
			<tbody>
				{#each data.animals as a (a.id)}
					<tr>
						<td class="font-mono font-semibold">
							<a class="link" href="/animals/{a.id}">{a.earTag}</a>
						</td>
						<td>
							<a class="hover:underline" href="/exhibitors/{a.exhibitorId}">{a.exhibitorName}</a>
						</td>
						<td>
							{a.species}<span class="block text-xs text-stone-500">{a.className ?? '—'}</span>
						</td>
						<td class="num">{formatWeight(a.weight)}</td>
						<td><RibbonBadge placing={a.placing} champion={a.champion} /></td>
						<td><StatusBadge status={a.status} /></td>
						<td class="num">{a.lotNumber ?? ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
