<script lang="ts">
	import { enhance } from '$app/forms';
	import { ArrowDown, ArrowUp, ListOrdered, Printer } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatWeight } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let building = $state(false);
	const sold = $derived(data.lots.filter((l) => l.status !== 'pending').length);
</script>

<svelte:head><title>Sale order · Fairbarn</title></svelte:head>

<PageHeader
	title="Sale order"
	subtitle="Champions sell first, then each species by class and placing.{data.maxLots
		? ` Each exhibitor sells at most ${data.maxLots}.`
		: ''}"
>
	{#snippet actions()}
		<a href="/pdf/sale-order" target="_blank" class="btn btn-secondary">
			<Printer size={16} /> Print sale order
		</a>
		<form
			method="POST"
			action="?/generate"
			use:enhance={({ cancel }) => {
				if (
					data.lots.length &&
					!confirm(
						sold
							? 'Rebuild the order of lots that have not sold yet?'
							: 'Rebuild the sale order from current placings? Manual changes will be lost.'
					)
				) {
					cancel();
					return;
				}
				building = true;
				return async ({ update }) => {
					await update();
					building = false;
				};
			}}
		>
			<button class="btn btn-primary" disabled={building}>
				<ListOrdered size={16} />
				{data.lots.length ? 'Rebuild order' : 'Build sale order'}
			</button>
		</form>
	{/snippet}
</PageHeader>

<FormMessage {form} />
{#if form && 'excluded' in form && form.excluded?.length}
	<div class="alert-info -mt-2 mb-4">
		Not in the sale: {form.excluded.map((e) => `${e.count} ${e.reason.toLowerCase()}`).join(', ')}.
	</div>
{/if}

{#if data.lots.length === 0}
	<EmptyState title="No sale order yet">
		Build the order once weigh-ins and placings are in. You can rebuild it any time before the sale;
		sold lots keep their numbers.
	</EmptyState>
{:else}
	<div class="card table-wrap">
		<table class="data-table">
			<thead>
				<tr>
					<th class="w-16">Lot</th><th>Exhibitor</th><th>Species / class</th><th>Placing</th><th
						class="num"
					>
						Weight
					</th><th>Status</th><th class="w-28"></th>
				</tr>
			</thead>
			<tbody>
				{#each data.lots as lot (lot.id)}
					<tr>
						<td class="text-lg font-bold tabular-nums">{lot.lotNumber}</td>
						<td>
							{lot.exhibitor}<span class="block text-xs text-stone-500">{lot.club ?? ''}</span>
						</td>
						<td>
							{lot.species}<span class="block text-xs text-stone-500">
								{lot.className ?? ''} · {lot.earTag}
							</span>
						</td>
						<td><RibbonBadge placing={lot.placing} champion={lot.champion} /></td>
						<td class="num">{formatWeight(lot.weight)}</td>
						<td><StatusBadge status={lot.status} /></td>
						<td class="text-right">
							{#if lot.status === 'pending'}
								<form method="POST" action="?/move" use:enhance class="inline-flex">
									<input type="hidden" name="lotId" value={lot.id} />
									<button
										class="btn btn-ghost btn-sm px-1.5"
										name="dir"
										value="up"
										aria-label="Move lot {lot.lotNumber} up"
									>
										<ArrowUp size={15} />
									</button>
									<button
										class="btn btn-ghost btn-sm px-1.5"
										name="dir"
										value="down"
										aria-label="Move lot {lot.lotNumber} down"
									>
										<ArrowDown size={15} />
									</button>
								</form>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
