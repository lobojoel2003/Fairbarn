<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import {
		DEFAULT_LETTER_TEMPLATE,
		LETTER_PLACEHOLDERS,
		renderLetter
	} from '#lib/domain/letters.ts';
	import { formatBps } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const s = $derived(data.settings);
	let template = $derived(data.settings.letterTemplate ?? DEFAULT_LETTER_TEMPLATE);
	const preview = $derived(
		renderLetter(template, {
			buyer_name: 'Dale Prescott',
			buyer_company: 'Prescott Feed & Seed',
			buyer_display: 'Prescott Feed & Seed',
			exhibitor_name: 'Avery Hughes',
			exhibitor_first_name: 'Avery',
			club: 'Prairie Hustlers 4-H',
			species: 'Market Swine',
			lot_number: '27',
			fair_name: s.name,
			year: String(s.year),
			support: 'purchasing my market swine'
		})
	);
	const keep =
		() =>
		async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) =>
			update({ reset: false });
</script>

<svelte:head><title>Fair settings · Fairbarn</title></svelte:head>

<PageHeader title="Fair settings" subtitle="{s.name} {s.year}" />
<FormMessage {form} />

<form method="POST" action="?/save" use:enhance={keep} class="space-y-6">
	<section class="card grid gap-4 p-5 sm:grid-cols-6">
		<h2 class="font-display text-lg font-semibold sm:col-span-6">The fair</h2>
		<div class="sm:col-span-3">
			<label class="label" for="name">Fair name</label><input
				class="input"
				id="name"
				name="name"
				value={s.name}
				required
			/>
		</div>
		<div class="sm:col-span-1">
			<label class="label" for="year">Year</label><input
				class="input"
				id="year"
				name="year"
				type="number"
				value={s.year}
				required
			/>
		</div>
		<div class="sm:col-span-2">
			<label class="label" for="saleDate">Sale date</label><input
				class="input"
				id="saleDate"
				name="saleDate"
				type="date"
				value={s.saleDate ?? ''}
			/>
		</div>
		<div class="sm:col-span-6">
			<label class="label" for="location">Location</label><input
				class="input"
				id="location"
				name="location"
				value={s.location ?? ''}
			/>
		</div>
	</section>

	<section class="card grid gap-4 p-5 sm:grid-cols-6">
		<h2 class="font-display text-lg font-semibold sm:col-span-6">Sale rules & money</h2>
		<div class="sm:col-span-2">
			<label class="label" for="commission">Commission on sales (%)</label>
			<input
				class="input"
				id="commission"
				name="commission"
				inputmode="decimal"
				value={formatBps(s.commissionBps).replace('%', '')}
			/>
		</div>
		<div class="sm:col-span-2">
			<label class="label" for="addonCommission">Commission on add-ons (%)</label>
			<input
				class="input"
				id="addonCommission"
				name="addonCommission"
				inputmode="decimal"
				value={formatBps(s.addonCommissionBps).replace('%', '')}
			/>
		</div>
		<div class="sm:col-span-2">
			<label class="label" for="maxLots">Animals each exhibitor may sell</label>
			<input
				class="input"
				id="maxLots"
				name="maxLotsPerExhibitor"
				type="number"
				min="0"
				value={s.maxLotsPerExhibitor}
			/>
			<p class="hint">0 means no limit.</p>
		</div>
		<label
			class="flex items-start gap-3 rounded-lg bg-stone-50 p-3 text-sm ring-1 ring-stone-200 sm:col-span-6"
		>
			<input
				type="checkbox"
				name="addonsOpen"
				class="mt-0.5 accent-barn-800"
				checked={s.addonsOpen}
			/>
			<span>
				<span class="font-semibold">Accept online add-ons</span>
				<span class="block text-stone-500">
					{data.stripe
						? 'Card payments are on (Stripe is configured).'
						: 'Pledges only. Set STRIPE_SECRET_KEY to take card payments.'}
				</span>
			</span>
		</label>
		<div class="sm:col-span-3">
			<label class="label" for="paymentInstructions">Payment instructions on invoices</label>
			<textarea
				class="input"
				id="paymentInstructions"
				name="paymentInstructions"
				rows="3"
				placeholder="Make checks payable to Cedar County Junior Livestock Sale, PO Box 12…"
				>{s.paymentInstructions ?? ''}</textarea
			>
		</div>
		<div class="sm:col-span-3">
			<label class="label" for="statementNote">Note on exhibitor statements</label>
			<textarea
				class="input"
				id="statementNote"
				name="statementNote"
				rows="3"
				placeholder="Checks are mailed within 30 days of the sale…"
				>{s.statementNote ?? ''}</textarea
			>
		</div>
	</section>

	<section class="card grid gap-4 p-5 lg:grid-cols-2">
		<div>
			<h2 class="mb-3 font-display text-lg font-semibold">Thank-you letter template</h2>
			<textarea
				class="input font-mono text-xs"
				name="letterTemplate"
				rows="14"
				value={template}
				oninput={(e) => (template = e.currentTarget.value)}></textarea>
			<details class="mt-2 text-xs text-stone-600">
				<summary class="cursor-pointer font-semibold">Placeholders</summary>
				<ul class="mt-2 space-y-0.5">
					{#each Object.entries(LETTER_PLACEHOLDERS) as [key, label] (key)}<li>
							<code class="text-barn-800">{`{{${key}}}`}</code>
							{label}
						</li>{/each}
				</ul>
			</details>
		</div>
		<div>
			<p class="label mt-9">Preview</p>
			<div
				class="rounded-lg bg-stone-50 p-5 font-display text-sm leading-relaxed whitespace-pre-line text-stone-800 ring-1 ring-stone-200"
			>
				{preview}
			</div>
		</div>
	</section>

	<div class="flex justify-end"><button class="btn btn-primary btn-lg">Save settings</button></div>
</form>

<section class="card mt-10 p-5">
	<h2 class="font-display text-lg font-semibold">Fair years</h2>
	<p class="mb-4 text-sm text-stone-500">
		Start next year’s fair with this year’s species and weight classes. Past years stay available.
	</p>
	<ul class="mb-4 divide-y divide-stone-100 text-sm">
		{#each data.fairs as f (f.id)}
			<li class="flex items-center justify-between py-2">
				<span>{f.name} {f.year}</span>
				{#if f.isActive}
					<span class="badge bg-pasture-50 text-pasture-700 ring-pasture-100">Active</span>
				{:else}
					<form method="POST" action="?/activate" use:enhance>
						<input type="hidden" name="id" value={f.id} /><button class="btn btn-ghost btn-sm">
							Switch to this year
						</button>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
	<form
		method="POST"
		action="?/newYear"
		use:enhance
		class="flex items-end gap-2"
		onsubmit={(e) => {
			if (!confirm('Start a new fair year? It becomes the active fair.')) e.preventDefault();
		}}
	>
		<div>
			<label class="label" for="newYear">New year</label><input
				class="input w-28"
				id="newYear"
				name="year"
				type="number"
				value={s.year + 1}
			/>
		</div>
		<button class="btn btn-secondary">Start new fair year</button>
	</form>
</section>
