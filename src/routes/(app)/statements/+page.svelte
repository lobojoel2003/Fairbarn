<script lang="ts">
	import { enhance } from '$app/forms';
	import { Download, FileText, Mail, Printer } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import { formatBps, formatCents } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const sum = (k: 'sale' | 'addons' | 'commission' | 'net') =>
		data.rows.reduce((a, r) => a + r.totals[k], 0);
	const issued = $derived(data.rows.filter((r) => r.checkNumber).length);
</script>

<svelte:head><title>Statements & checks · Fairbarn</title></svelte:head>

<PageHeader
	title="Statements & checks"
	subtitle="Sale price plus add-ons, less {formatBps(
		data.rates.sale
	)} commission on sales and {formatBps(data.rates.addons)} on add-ons. {issued} of {data.rows
		.length} checks written."
>
	{#snippet actions()}
		<a class="btn btn-secondary" href="/export/statements.csv"><Download size={16} /> CSV</a>
		<a class="btn btn-secondary" href="/pdf/letters" target="_blank">
			<Mail size={16} /> All thank-you letters
		</a>
		<a class="btn btn-primary" href="/pdf/statements" target="_blank">
			<Printer size={16} /> All statements
		</a>
	{/snippet}
</PageHeader>

<FormMessage {form} />

{#if data.rows.length === 0}
	<EmptyState title="No statements yet">
		Statements appear here as lots sell and add-ons are confirmed.
	</EmptyState>
{:else}
	<div class="card table-wrap">
		<table class="data-table">
			<thead>
				<tr>
					<th>Exhibitor</th><th>Lots</th><th class="num">Sale</th><th class="num">Add-ons</th><th
						class="num"
					>
						Commission
					</th><th class="num">Check</th><th class="w-44">Check #</th><th></th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as r (r.exhibitorId)}
					<tr>
						<td>
							<a class="link" href="/statements/{r.exhibitorId}">{r.name}</a><span
								class="block text-xs text-stone-500"
							>
								#{r.number}{r.club ? ` · ${r.club}` : ''}
							</span>
						</td>
						<td class="text-sm">{r.lots.join(', ')}</td>
						<td class="num">{formatCents(r.totals.sale)}</td>
						<td class="num">{formatCents(r.totals.addons)}</td>
						<td class="num text-stone-500">-{formatCents(r.totals.commission)}</td>
						<td class="num font-bold">{formatCents(r.totals.net)}</td>
						<td>
							<form
								method="POST"
								action="?/check"
								use:enhance={() =>
									async ({ update }) =>
										update({ reset: false })}
								class="flex gap-1"
							>
								<input type="hidden" name="exhibitorId" value={r.exhibitorId} />
								<input
									class="input py-1 text-xs"
									name="checkNumber"
									value={r.checkNumber ?? ''}
									placeholder="—"
									aria-label="Check number for {r.name}"
								/>
								<button class="btn btn-secondary btn-sm">Save</button>
							</form>
						</td>
						<td class="text-right whitespace-nowrap">
							<a
								class="btn btn-ghost btn-sm"
								href="/pdf/statements?exhibitor={r.exhibitorId}"
								target="_blank"
								aria-label="Statement PDF"
							>
								<FileText size={14} />
							</a>
							<a
								class="btn btn-ghost btn-sm"
								href="/pdf/letters?exhibitor={r.exhibitorId}"
								target="_blank"
								aria-label="Thank-you letters"
							>
								<Mail size={14} />
							</a>
						</td>
					</tr>
				{/each}
			</tbody>
			<tfoot>
				<tr class="bg-stone-50 font-bold">
					<td class="px-3 py-3" colspan="2">Totals</td>
					<td class="num px-3">{formatCents(sum('sale'))}</td>
					<td class="num px-3">{formatCents(sum('addons'))}</td>
					<td class="num px-3">-{formatCents(sum('commission'))}</td>
					<td class="num px-3">{formatCents(sum('net'))}</td>
					<td colspan="2"></td>
				</tr>
			</tfoot>
		</table>
	</div>
{/if}
