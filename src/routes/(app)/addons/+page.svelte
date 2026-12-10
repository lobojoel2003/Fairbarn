<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check, X } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatDateTime } from '#lib/domain/format.ts';
	import { formatCents } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const pending = $derived(data.addons.filter((a) => a.status === 'pending'));
	const others = $derived(data.addons.filter((a) => a.status !== 'pending'));
	const confirmedTotal = $derived(
		data.addons.filter((a) => a.status === 'confirmed').reduce((s, a) => s + a.amountCents, 0)
	);
	let buyerId = $state('');
</script>

<svelte:head><title>Add-ons · Fairbarn</title></svelte:head>

<PageHeader
	title="Add-ons"
	subtitle="{formatCents(confirmedTotal)} confirmed{data.open
		? ' · online add-ons are open'
		: ' · online add-ons are closed'}"
/>

<FormMessage {form} />

{#if pending.length}
	<section class="card mb-6 overflow-hidden ring-hay-300">
		<div class="border-b border-hay-200 bg-hay-50 px-5 py-3">
			<h2 class="font-semibold text-hay-900">
				Online pledges waiting for review ({pending.length})
			</h2>
			<p class="text-xs text-hay-800">
				Card payments confirm themselves. Pledges count once you confirm them; the contributor is
				then invoiced.
			</p>
		</div>
		<ul class="divide-y divide-stone-100">
			{#each pending as a (a.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
					<div>
						<p class="font-semibold">
							{formatCents(a.amountCents)} to lot {a.lotNumber} · {a.exhibitor}
						</p>
						<p class="text-sm text-stone-500">
							from <a class="link" href="/buyers/{a.buyerId}">{a.contributor}</a>{a.email
								? ` · ${a.email}`
								: ''} · {formatDateTime(a.createdAt)}{a.stripe
								? ' · card checkout not completed'
								: ''}
						</p>
						{#if a.message}<p class="mt-1 text-sm text-stone-600 italic">“{a.message}”</p>{/if}
					</div>
					<form method="POST" use:enhance class="flex gap-2">
						<input type="hidden" name="id" value={a.id} />
						<button class="btn btn-secondary btn-sm" formaction="?/void">
							<X size={14} /> Void
						</button>
						<button class="btn btn-success btn-sm" formaction="?/confirm">
							<Check size={14} /> Confirm
						</button>
					</form>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<div class="grid gap-6 lg:grid-cols-3">
	<section class="card table-wrap lg:col-span-2">
		<table class="data-table">
			<thead>
				<tr>
					<th>Lot</th><th>Contributor</th><th class="num">Amount</th><th>Source</th><th>
						Status
					</th><th></th>
				</tr>
			</thead>
			<tbody>
				{#each others as a (a.id)}
					<tr>
						<td>
							<span class="font-bold">{a.lotNumber}</span><span
								class="block text-xs text-stone-500"
							>
								{a.exhibitor}
							</span>
						</td>
						<td><a class="hover:underline" href="/buyers/{a.buyerId}">{a.contributor}</a></td>
						<td class="num font-semibold">{formatCents(a.amountCents)}</td>
						<td class="text-xs text-stone-500">
							{a.source === 'online' ? (a.stripe ? 'Online card' : 'Online pledge') : 'Office'}
						</td>
						<td><StatusBadge status={a.status} /></td>
						<td class="text-right">
							{#if a.status === 'confirmed'}
								<form method="POST" action="?/void" use:enhance>
									<input type="hidden" name="id" value={a.id} />
									<button
										class="btn btn-ghost btn-sm"
										onclick={(e) => {
											if (!confirm('Void this add-on?')) e.preventDefault();
										}}
									>
										Void
									</button>
								</form>
							{/if}
						</td>
					</tr>
				{:else}
					<tr><td colspan="6" class="py-8 text-center text-stone-500">No add-ons yet.</td></tr>
				{/each}
			</tbody>
		</table>
	</section>

	<form method="POST" action="?/record" use:enhance class="card h-fit space-y-3 p-5">
		<h2 class="font-display text-lg font-semibold">Record an add-on</h2>
		<p class="text-xs text-stone-500">
			For add-ons handed in at the sale or the office. They count right away.
		</p>
		<div>
			<label class="label" for="lotId">Lot</label>
			<select class="input" id="lotId" name="lotId" required>
				<option value="">Choose…</option>
				{#each data.lots as l (l.id)}<option value={l.id}>
						{l.lotNumber} · {l.exhibitor}
					</option>{/each}
			</select>
		</div>
		<div>
			<label class="label" for="buyerId">Contributor</label>
			<select class="input" id="buyerId" name="buyerId" bind:value={buyerId}>
				<option value="">New contributor…</option>
				{#each data.buyers as b (b.id)}<option value={String(b.id)}>
						{b.bidderNumber ? `#${b.bidderNumber} ` : ''}{b.company ?? b.name}
					</option>{/each}
			</select>
		</div>
		{#if !buyerId}
			<div>
				<label class="label" for="name">Name</label><input class="input" id="name" name="name" />
			</div>
			<div>
				<label class="label" for="email">Email</label><input
					class="input"
					id="email"
					name="email"
					type="email"
				/>
			</div>
		{/if}
		<div>
			<label class="label" for="amount">Amount</label><input
				class="input"
				id="amount"
				name="amount"
				inputmode="decimal"
				placeholder="100"
				required
			/>
		</div>
		<button class="btn btn-primary w-full">Record add-on</button>
	</form>
</div>
