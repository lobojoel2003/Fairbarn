<script lang="ts">
	import { Mail, Printer } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import { formatBid } from '#lib/domain/format.ts';
	import { formatBps, formatCents } from '#lib/domain/money.ts';
	import { formatWeight } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const st = $derived(data.statement);
	const ex = $derived(st.exhibitor);
</script>

<svelte:head><title>Statement · {ex.firstName} {ex.lastName} · Fairbarn</title></svelte:head>

<PageHeader
	title="{ex.firstName} {ex.lastName}"
	subtitle="Exhibitor statement · #{ex.number}{ex.club ? ` · ${ex.club}` : ''}"
>
	{#snippet actions()}
		<a class="btn btn-secondary" href="/pdf/letters?exhibitor={ex.id}" target="_blank">
			<Mail size={16} /> Thank-you letters
		</a>
		<a class="btn btn-primary" href="/pdf/statements?exhibitor={ex.id}" target="_blank">
			<Printer size={16} /> Print statement
		</a>
	{/snippet}
</PageHeader>

<div class="grid gap-6 lg:grid-cols-[1fr_22rem]">
	<div class="space-y-4">
		{#each st.lots as lot (lot.lotNumber)}
			<section class="card overflow-hidden">
				<div
					class="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50 px-5 py-3"
				>
					<div>
						<p class="font-semibold">Lot {lot.lotNumber} · {lot.species}</p>
						<p class="text-xs text-stone-500">
							Tag {lot.earTag}{lot.className ? ` · ${lot.className}` : ''}{lot.saleWeight
								? ` · ${formatWeight(lot.saleWeight)}`
								: ''}
							{#if lot.status === 'sold'}
								· sold {formatBid(lot.priceBasis, lot.bidCents)} to {lot.buyers.join(', ')}{/if}
						</p>
					</div>
					<RibbonBadge placing={lot.placing} champion={lot.champion} />
				</div>
				<table class="data-table">
					<tbody>
						<tr><td>Sale price</td><td class="num">{formatCents(lot.line.saleCents)}</td></tr>
						{#each lot.addons as a, i (i)}
							<tr>
								<td>
									Add-on from {a.name}{#if a.message}<span
											class="block text-xs text-stone-500 italic"
										>
											“{a.message}”
										</span>{/if}
								</td><td class="num">{formatCents(a.amountCents)}</td>
							</tr>
						{/each}
						{#if lot.line.commissionSaleCents}<tr class="text-stone-500">
								<td>Commission on sale ({formatBps(data.rates.sale)})</td><td class="num">
									-{formatCents(lot.line.commissionSaleCents)}
								</td>
							</tr>{/if}
						{#if lot.line.commissionAddonsCents}<tr class="text-stone-500">
								<td>Commission on add-ons ({formatBps(data.rates.addons)})</td><td class="num">
									-{formatCents(lot.line.commissionAddonsCents)}
								</td>
							</tr>{/if}
						<tr class="font-semibold">
							<td>Net for this lot</td><td class="num">{formatCents(lot.line.netCents)}</td>
						</tr>
					</tbody>
				</table>
			</section>
		{/each}
	</div>

	<aside class="space-y-4">
		<section class="card p-5">
			<dl class="space-y-2 text-sm">
				<div class="flex justify-between">
					<dt>Sale price</dt>
					<dd class="tabular-nums">{formatCents(st.totals.saleCents)}</dd>
				</div>
				<div class="flex justify-between">
					<dt>Add-ons</dt>
					<dd class="tabular-nums">{formatCents(st.totals.addonsCents)}</dd>
				</div>
				<div class="flex justify-between text-stone-500">
					<dt>Commission</dt>
					<dd class="tabular-nums">-{formatCents(st.totals.commissionCents)}</dd>
				</div>
				<div class="flex items-baseline justify-between border-t border-stone-200 pt-3">
					<dt class="font-semibold">Check</dt>
					<dd class="text-2xl font-bold text-barn-800 tabular-nums" data-testid="net-check">
						{formatCents(st.totals.netCents)}
					</dd>
				</div>
			</dl>
			{#if ex.checkNumber}<p class="mt-3 text-xs text-stone-500">
					Check #{ex.checkNumber} written.
				</p>{/if}
			{#if data.note}<p class="mt-3 text-xs text-stone-500">{data.note}</p>{/if}
		</section>
		<section class="card p-5">
			<h2 class="mb-2 text-sm font-semibold">Thank-you letters ({data.letters.length})</h2>
			<ul class="space-y-1 text-sm text-stone-600">
				{#each data.letters as l, i (i)}<li>
						Lot {l.lotNumber} · {l.to}
						<span class="text-xs text-stone-400">({l.kind === 'buyer' ? 'buyer' : 'add-on'})</span>
					</li>{/each}
			</ul>
			{#if data.letters[0]}
				<details class="mt-3 text-sm">
					<summary class="cursor-pointer font-medium text-barn-800">
						Preview the first letter
					</summary>
					<p class="mt-2 font-display whitespace-pre-line text-stone-700">{data.letters[0].body}</p>
				</details>
			{/if}
		</section>
	</aside>
</div>
