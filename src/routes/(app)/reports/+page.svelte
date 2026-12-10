<script lang="ts">
	import { Download, Printer } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import StatCard from '#lib/components/StatCard.svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import { formatCents, formatCentsWhole } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const totals = $derived(
		data.species.reduce(
			(a, s) => ({
				lots: a.lots + s.lots,
				sold: a.sold + s.sold,
				gross: a.gross + s.gross,
				addons: a.addons + s.addons
			}),
			{ lots: 0, sold: 0, gross: 0, addons: 0 }
		)
	);
	const maxGross = $derived(Math.max(1, ...data.species.map((s) => s.gross + s.addons)));
</script>

<svelte:head><title>Reports · Fairbarn</title></svelte:head>

<PageHeader
	title="Reports"
	subtitle="Sale results by species, top lots and buyers, and collections."
>
	{#snippet actions()}
		<a class="btn btn-secondary" href="/export/sales.csv">
			<Download size={16} /> Sale results CSV
		</a>
		<a class="btn btn-secondary" href="/pdf/sale-order" target="_blank">
			<Printer size={16} /> Sale order with results
		</a>
	{/snippet}
</PageHeader>

<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
	<StatCard label="Lots sold" value="{totals.sold} / {totals.lots}" />
	<StatCard
		label="Animal sales"
		value={formatCentsWhole(totals.gross)}
		detail={totals.sold ? `avg ${formatCentsWhole(totals.gross / totals.sold)} per lot` : null}
	/>
	<StatCard label="Add-ons" value={formatCentsWhole(totals.addons)} />
	<StatCard
		label="Collected"
		value={formatCentsWhole(data.collection.paid)}
		detail="{data.collection.unpaidInvoices} invoices still open"
		tone="good"
	/>
</div>

<section class="card mt-6 overflow-hidden">
	<h2 class="px-5 pt-5 font-display text-lg font-semibold">By species</h2>
	<div class="table-wrap">
		<table class="data-table mt-3">
			<thead>
				<tr>
					<th>Species</th><th class="num">Sold</th><th class="num">Sales</th><th class="num">
						Add-ons
					</th><th class="num">Avg $/lb</th><th class="num">High sale</th><th class="w-1/4"></th>
				</tr>
			</thead>
			<tbody>
				{#each data.species as s (s.species)}
					<tr>
						<td class="font-semibold">{s.species}</td>
						<td class="num">{s.sold}/{s.lots}</td>
						<td class="num">{formatCents(s.gross)}</td>
						<td class="num">{formatCents(s.addons)}</td>
						<td class="num">{s.lbs ? `${formatCents(Math.round(s.perLbGross / s.lbs))}` : '—'}</td>
						<td class="num">{s.high ? formatCents(s.high) : '—'}</td>
						<td>
							<div
								class="flex h-3 overflow-hidden rounded-full bg-stone-100"
								title="Sales and add-ons"
							>
								<div class="bg-barn-700" style="width: {(s.gross / maxGross) * 100}%"></div>
								<div class="bg-hay-400" style="width: {(s.addons / maxGross) * 100}%"></div>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="px-5 py-3 text-xs text-stone-500">
		<span class="inline-block size-2 rounded-full bg-barn-700"></span> sales
		<span class="ml-3 inline-block size-2 rounded-full bg-hay-400"></span> add-ons
	</p>
</section>

<div class="mt-6 grid gap-6 lg:grid-cols-2">
	<section class="card p-5">
		<h2 class="mb-3 font-display text-lg font-semibold">Top lots</h2>
		<ol class="divide-y divide-stone-100 text-sm">
			{#each data.top as t (t.lotNumber)}
				<li class="flex items-center justify-between gap-3 py-2">
					<span class="min-w-0">
						<span class="font-semibold">#{t.lotNumber} {t.exhibitor}</span>
						<span class="block truncate text-xs text-stone-500">{t.species} · {t.buyers}</span>
					</span>
					<span class="flex shrink-0 items-center gap-2">
						<RibbonBadge placing={t.placing} champion={t.champion} /><span
							class="font-bold tabular-nums"
						>
							{formatCents(t.grossCents)}
						</span>
					</span>
				</li>
			{:else}
				<li class="py-4 text-stone-500">No sales yet.</li>
			{/each}
		</ol>
	</section>
	<section class="card p-5">
		<h2 class="mb-3 font-display text-lg font-semibold">Top buyers</h2>
		<ol class="divide-y divide-stone-100 text-sm">
			{#each data.topBuyers as b (b.id)}
				<li class="flex items-center justify-between gap-3 py-2">
					<a class="link" href="/buyers/{b.id}">{b.name}</a>
					<span class="text-stone-500">
						{b.lots} lots{b.addons ? ` · ${b.addons} add-ons` : ''} ·
						<span class="font-bold text-stone-900 tabular-nums">{formatCents(b.total)}</span>
					</span>
				</li>
			{:else}
				<li class="py-4 text-stone-500">No buyers yet.</li>
			{/each}
		</ol>
	</section>
</div>
