<script lang="ts">
	import { enhance } from '$app/forms';
	import { Download, Plus, Printer } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatCents } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let q = $state('');
	let only = $state<'all' | 'owing'>('all');
	let adding = $state(false);
	const shown = $derived(
		data.buyers.filter((b) => {
			if (only === 'owing' && !(b.totals && b.totals.balanceCents > 0)) return false;
			const s = q.trim().toLowerCase();
			return (
				!s ||
				String(b.bidderNumber ?? '') === s ||
				b.name.toLowerCase().includes(s) ||
				(b.company ?? '').toLowerCase().includes(s)
			);
		})
	);
	const outstanding = $derived(
		data.buyers.reduce((a, b) => a + Math.max(0, b.totals?.balanceCents ?? 0), 0)
	);
</script>

<svelte:head><title>Buyers & invoices · Fairbarn</title></svelte:head>

<PageHeader
	title="Buyers & invoices"
	subtitle="{data.buyers.length} buyers and add-on contributors · {formatCents(
		outstanding
	)} outstanding"
>
	{#snippet actions()}
		<a class="btn btn-secondary" href="/pdf/invoices" target="_blank">
			<Printer size={16} /> All invoices
		</a>
		<a class="btn btn-secondary" href="/export/invoices.csv"><Download size={16} /> CSV</a>
		<button class="btn btn-primary" onclick={() => (adding = !adding)}>
			<Plus size={16} /> Add buyer
		</button>
	{/snippet}
</PageHeader>

{#if adding || form?.error}
	<form method="POST" action="?/create" use:enhance class="card mb-6 grid gap-3 p-5 sm:grid-cols-6">
		{#if form?.error}<p class="alert-error sm:col-span-6">{form.error}</p>{/if}
		<div class="sm:col-span-1">
			<label class="label" for="bidderNumber">Bidder #</label><input
				class="input"
				id="bidderNumber"
				name="bidderNumber"
				type="number"
				value={data.nextBidder}
			/>
		</div>
		<div class="sm:col-span-2">
			<label class="label" for="name">Name</label><input
				class="input"
				id="name"
				name="name"
				required
			/>
		</div>
		<div class="sm:col-span-3">
			<label class="label" for="company">Business</label><input
				class="input"
				id="company"
				name="company"
			/>
		</div>
		<div class="sm:col-span-3">
			<label class="label" for="email">Email</label><input
				class="input"
				id="email"
				name="email"
				type="email"
			/>
		</div>
		<div class="sm:col-span-3">
			<label class="label" for="phone">Phone</label><input
				class="input"
				id="phone"
				name="phone"
				type="tel"
			/>
		</div>
		<div class="flex justify-end gap-2 sm:col-span-6">
			<button type="button" class="btn btn-ghost" onclick={() => (adding = false)}>
				Cancel
			</button><button class="btn btn-primary">Create buyer</button>
		</div>
	</form>
{/if}

<div class="mb-4 flex flex-wrap gap-2">
	<input
		class="input max-w-sm"
		placeholder="Bidder #, name or business"
		bind:value={q}
		aria-label="Search buyers"
	/>
	<div class="inline-flex rounded-lg bg-stone-200/60 p-0.5 text-sm font-semibold">
		<button
			class="rounded-md px-3 py-1.5 {only === 'all' ? 'bg-white shadow' : 'text-stone-600'}"
			onclick={() => (only = 'all')}
		>
			All
		</button>
		<button
			class="rounded-md px-3 py-1.5 {only === 'owing' ? 'bg-white shadow' : 'text-stone-600'}"
			onclick={() => (only = 'owing')}
		>
			Balance due
		</button>
	</div>
</div>

{#if data.buyers.length === 0}
	<EmptyState title="No buyers yet">
		Register bidders before the sale, or let the sale clerk add them as they buy.
	</EmptyState>
{:else}
	<div class="card table-wrap">
		<table class="data-table">
			<thead>
				<tr>
					<th class="w-20">Bidder</th><th>Buyer</th><th class="num">Lots</th><th class="num">
						Invoice
					</th><th class="num">Paid</th><th class="num">Balance</th><th>Status</th>
				</tr>
			</thead>
			<tbody>
				{#each shown as b (b.id)}
					<tr>
						<td class="font-mono text-stone-500">{b.bidderNumber ?? '—'}</td>
						<td>
							<a class="link" href="/buyers/{b.id}">{b.company ?? b.name}</a>{#if b.company}<span
									class="block text-xs text-stone-500"
								>
									{b.name}
								</span>{/if}
						</td>
						<td class="num">
							{b.lots}{b.addons ? ` + ${b.addons} add-on${b.addons === 1 ? '' : 's'}` : ''}
						</td>
						<td class="num">{formatCents(b.totals?.totalCents ?? 0)}</td>
						<td class="num">{formatCents(b.totals?.paidCents ?? 0)}</td>
						<td class="num font-semibold">{formatCents(b.totals?.balanceCents ?? 0)}</td>
						<td><StatusBadge status={b.totals?.status ?? 'empty'} /></td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
