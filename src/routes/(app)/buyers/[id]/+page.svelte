<script lang="ts">
	import { enhance } from '$app/forms';
	import { Mail, Printer, Trash2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatBid, formatDate } from '#lib/domain/format.ts';
	import { centsToInput, formatCents } from '#lib/domain/money.ts';
	import { formatWeight } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const b = $derived(data.buyer);
	const mailto = $derived(
		b.email
			? `mailto:${b.email}?subject=${encodeURIComponent(`${data.fair?.name ?? ''} ${data.fair?.year ?? ''} sale invoice ${data.number}`)}&body=${encodeURIComponent(
					`Hello ${b.name},\n\nThank you for supporting our youth livestock sale. Your invoice ${data.number} comes to ${formatCents(data.totals?.totalCents ?? 0)}; the balance due is ${formatCents(data.totals?.balanceCents ?? 0)}.\n\n`
				)}`
			: null
	);
	const methodLabel: Record<string, string> = {
		cash: 'Cash',
		check: 'Check',
		card: 'Card',
		stripe: 'Online card',
		other: 'Other'
	};
</script>

<svelte:head><title>{b.company ?? b.name} · Fairbarn</title></svelte:head>

<PageHeader
	title={b.company ?? b.name}
	subtitle="{b.bidderNumber
		? `Bidder #${b.bidderNumber}`
		: 'Add-on contributor'} · Invoice {data.number}"
>
	{#snippet actions()}
		{#if mailto}<a class="btn btn-secondary" href={mailto}><Mail size={16} /> Email</a>{/if}
		<a class="btn btn-primary" href="/pdf/invoices?buyer={b.id}" target="_blank">
			<Printer size={16} /> Invoice PDF
		</a>
	{/snippet}
</PageHeader>

<FormMessage {form} />

<div class="grid gap-6 lg:grid-cols-3">
	<div class="space-y-6 lg:col-span-2">
		<section class="card p-5">
			<div class="mb-4 flex items-center justify-between">
				<h2 class="font-display text-lg font-semibold">Invoice</h2>
				<StatusBadge status={data.totals?.status ?? 'empty'} />
			</div>
			{#if data.purchases.length}
				<h3 class="label">Animals purchased</h3>
				<table class="data-table mb-4">
					<tbody>
						{#each data.purchases as p (p.lotNumber)}
							<tr>
								<td class="w-14 font-bold">#{p.lotNumber}</td>
								<td>
									{p.exhibitor}<span class="block text-xs text-stone-500">
										{p.species}{p.coBuyers.length ? ` · shared with ${p.coBuyers.join(', ')}` : ''}
									</span>
								</td>
								<td class="text-sm text-stone-500">
									{formatBid(p.priceBasis, p.bidCents)}{p.priceBasis === 'per_lb'
										? ` × ${formatWeight(p.weight)}`
										: ''}
								</td>
								<td class="num font-semibold">{formatCents(p.shareCents)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
			{#if data.addons.length}
				<h3 class="label">Add-ons</h3>
				<table class="data-table mb-4">
					<tbody>
						{#each data.addons as a, i (i)}
							<tr>
								<td class="w-14 font-bold">#{a.lotNumber}</td><td>
									{a.exhibitor}<span class="block text-xs text-stone-500">{a.species}</span>
								</td><td class="num font-semibold">{formatCents(a.amountCents)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			{/if}
			{#if !data.purchases.length && !data.addons.length}<p class="text-sm text-stone-500">
					Nothing purchased yet.
				</p>{/if}
			{#if data.totals}
				<dl class="ml-auto max-w-xs space-y-1 text-sm">
					<div class="flex justify-between">
						<dt>Total</dt>
						<dd class="tabular-nums">{formatCents(data.totals.totalCents)}</dd>
					</div>
					<div class="flex justify-between text-stone-500">
						<dt>Paid</dt>
						<dd class="tabular-nums">-{formatCents(data.totals.paidCents)}</dd>
					</div>
					<div class="flex justify-between border-t border-stone-200 pt-1 text-base font-bold">
						<dt>Balance due</dt>
						<dd class="text-barn-800 tabular-nums">{formatCents(data.totals.balanceCents)}</dd>
					</div>
				</dl>
			{/if}
		</section>

		<section class="card p-5">
			<h2 class="mb-4 font-display text-lg font-semibold">Payments</h2>
			{#if data.payments.length}
				<ul class="mb-4 divide-y divide-stone-100 text-sm">
					{#each data.payments as p (p.id)}
						<li class="flex items-center justify-between gap-3 py-2">
							<span>
								{formatDate(p.receivedAt)} · {methodLabel[p.method]}{p.reference
									? ` ${p.reference}`
									: ''}
							</span>
							<span class="flex items-center gap-2">
								<span class="font-semibold tabular-nums">{formatCents(p.amountCents)}</span>
								<form method="POST" action="?/deletePayment" use:enhance>
									<input type="hidden" name="paymentId" value={p.id} />
									<button
										class="btn btn-ghost btn-sm text-barn-700"
										aria-label="Remove payment"
										onclick={(e) => {
											if (!confirm('Remove this payment?')) e.preventDefault();
										}}
									>
										<Trash2 size={14} />
									</button>
								</form>
							</span>
						</li>
					{/each}
				</ul>
			{/if}
			<form method="POST" action="?/pay" use:enhance class="grid gap-3 sm:grid-cols-4">
				<div>
					<label class="label" for="amount">Amount</label><input
						class="input"
						id="amount"
						name="amount"
						inputmode="decimal"
						value={data.totals && data.totals.balanceCents > 0
							? centsToInput(data.totals.balanceCents)
							: ''}
						required
					/>
				</div>
				<div>
					<label class="label" for="method">Method</label>
					<select class="input" id="method" name="method">
						<option value="check">Check</option><option value="cash">Cash</option><option
							value="card"
						>
							Card
						</option><option value="other">Other</option>
					</select>
				</div>
				<div>
					<label class="label" for="reference">Check # / note</label><input
						class="input"
						id="reference"
						name="reference"
					/>
				</div>
				<div class="flex items-end">
					<button class="btn btn-success w-full">Record payment</button>
				</div>
			</form>
		</section>
	</div>

	<section class="card p-5">
		<h2 class="mb-4 font-display text-lg font-semibold">Contact</h2>
		<form
			method="POST"
			action="?/update"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
			class="grid grid-cols-6 gap-3"
		>
			<div class="col-span-2">
				<label class="label" for="bidder">Bidder #</label><input
					class="input"
					id="bidder"
					name="bidderNumber"
					type="number"
					value={b.bidderNumber ?? ''}
				/>
			</div>
			<div class="col-span-4">
				<label class="label" for="name">Name</label><input
					class="input"
					id="name"
					name="name"
					value={b.name}
					required
				/>
			</div>
			<div class="col-span-6">
				<label class="label" for="company">Business</label><input
					class="input"
					id="company"
					name="company"
					value={b.company ?? ''}
				/>
			</div>
			<div class="col-span-6">
				<label class="label" for="address">Address</label><input
					class="input"
					id="address"
					name="address"
					value={b.address ?? ''}
				/>
			</div>
			<div class="col-span-3">
				<label class="label" for="city">City</label><input
					class="input"
					id="city"
					name="city"
					value={b.city ?? ''}
				/>
			</div>
			<div class="col-span-1">
				<label class="label" for="state">State</label><input
					class="input"
					id="state"
					name="state"
					value={b.state ?? ''}
				/>
			</div>
			<div class="col-span-2">
				<label class="label" for="zip">ZIP</label><input
					class="input"
					id="zip"
					name="zip"
					value={b.zip ?? ''}
				/>
			</div>
			<div class="col-span-6">
				<label class="label" for="phone">Phone</label><input
					class="input"
					id="phone"
					name="phone"
					type="tel"
					value={b.phone ?? ''}
				/>
			</div>
			<div class="col-span-6">
				<label class="label" for="email">Email</label><input
					class="input"
					id="email"
					name="email"
					type="email"
					value={b.email ?? ''}
				/>
			</div>
			<div class="col-span-6">
				<label class="label" for="notes">Notes</label><textarea
					class="input"
					id="notes"
					name="notes"
					rows="2">{b.notes ?? ''}</textarea
				>
			</div>
			<div class="col-span-6 flex justify-between">
				<button
					class="btn btn-danger"
					formaction="?/delete"
					onclick={(e) => {
						if (!confirm('Delete this buyer?')) e.preventDefault();
					}}
				>
					<Trash2 size={15} /> Delete
				</button>
				<button class="btn btn-primary">Save</button>
			</div>
		</form>
	</section>
</div>
