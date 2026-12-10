<script lang="ts">
	import { enhance } from '$app/forms';
	import { CreditCard, HandCoins } from '@lucide/svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import { formatCents, parseDollars } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const presets = [25, 50, 100, 250];
	let amount = $state('50');
	let method = $state<'card' | 'pledge'>('pledge');
	let busy = $state(false);

	$effect.pre(() => {
		if (form?.amount) amount = form.amount;
		if (data.card && !form) method = 'card';
	});
	const cents = $derived(parseDollars(amount));
</script>

<svelte:head>
	<title>Add to lot {data.lot.lotNumber} · {data.fair?.name ?? 'Fairbarn'}</title>
</svelte:head>

<div class="mx-auto max-w-xl">
	<a href="/addon" class="text-sm text-stone-500 hover:underline">← All lots</a>
	<div class="card mt-3 flex items-center gap-4 p-5">
		<span
			class="grid size-14 shrink-0 place-items-center rounded-xl bg-barn-800 text-xl font-bold text-white"
		>
			{data.lot.lotNumber}
		</span>
		<div class="min-w-0 flex-1">
			<h1 class="font-display text-2xl font-semibold">{data.lot.exhibitorName}</h1>
			<p class="text-sm text-stone-500">
				{data.lot.species}{data.lot.club ? ` · ${data.lot.club}` : ''}
			</p>
			{#if data.lot.placing || data.lot.champion}
				<div class="mt-2">
					<RibbonBadge placing={data.lot.placing} champion={data.lot.champion} />
				</div>
			{/if}
		</div>
	</div>

	{#if data.canceled}<p class="alert-info mt-4">
			Card payment was canceled. Nothing was charged; you can try again below.
		</p>{/if}

	{#if !data.fair?.addonsOpen}
		<p class="alert-info mt-6">Online add-ons are closed. Please contact the fair office.</p>
	{:else}
		<form
			method="POST"
			class="card mt-6 space-y-5 p-5"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			{#if form?.error}<p class="alert-error" role="alert">{form.error}</p>{/if}

			<fieldset>
				<legend class="label">Amount</legend>
				<div class="grid grid-cols-4 gap-2">
					{#each presets as p (p)}
						<button
							type="button"
							class="btn {Number(amount) === p ? 'btn-primary' : 'btn-secondary'}"
							onclick={() => (amount = String(p))}
						>
							${p}
						</button>
					{/each}
				</div>
				<div class="relative mt-2">
					<span class="absolute top-1/2 left-3 -translate-y-1/2 text-stone-400">$</span>
					<input
						class="input pl-7 text-lg font-semibold"
						name="amount"
						inputmode="decimal"
						bind:value={amount}
						aria-label="Other amount"
						required
					/>
				</div>
			</fieldset>

			<div class="grid gap-3 sm:grid-cols-2">
				<div class="sm:col-span-2">
					<label class="label" for="name">
						Your name (as it should appear on the thank-you letter)
					</label><input
						class="input"
						id="name"
						name="name"
						autocomplete="name"
						required
						value={form?.name ?? ''}
					/>
				</div>
				<div>
					<label class="label" for="email">Email</label><input
						class="input"
						id="email"
						name="email"
						type="email"
						autocomplete="email"
						required
						value={form?.email ?? ''}
					/>
				</div>
				<div>
					<label class="label" for="phone">Phone (optional)</label><input
						class="input"
						id="phone"
						name="phone"
						type="tel"
						autocomplete="tel"
						value={form?.phone ?? ''}
					/>
				</div>
				<div class="sm:col-span-2">
					<label class="label" for="address">
						Mailing address for the thank-you note (optional)
					</label><input
						class="input"
						id="address"
						name="address"
						autocomplete="street-address"
						value={form?.address ?? ''}
					/>
				</div>
				<div>
					<label class="label" for="city">City</label><input
						class="input"
						id="city"
						name="city"
						autocomplete="address-level2"
						value={form?.city ?? ''}
					/>
				</div>
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label class="label" for="state">State</label><input
							class="input"
							id="state"
							name="state"
							autocomplete="address-level1"
							value={form?.state ?? ''}
						/>
					</div>
					<div>
						<label class="label" for="zip">ZIP</label><input
							class="input"
							id="zip"
							name="zip"
							autocomplete="postal-code"
							value={form?.zip ?? ''}
						/>
					</div>
				</div>
				<div class="sm:col-span-2">
					<label class="label" for="message">
						Note to {data.lot.exhibitorName.split(' ')[0]} (optional)
					</label><textarea class="input" id="message" name="message" rows="2" maxlength="300"
						>{form?.message ?? ''}</textarea
					>
				</div>
			</div>
			<div class="hidden" aria-hidden="true">
				<label>Website <input name="website" tabindex="-1" autocomplete="off" /></label>
			</div>

			<fieldset>
				<legend class="label">How would you like to pay?</legend>
				<div class="grid gap-2 sm:grid-cols-2">
					{#if data.card}
						<label
							class="flex cursor-pointer items-start gap-3 rounded-lg p-3 ring-1 {method === 'card'
								? 'bg-barn-50 ring-barn-300'
								: 'ring-stone-200'}"
						>
							<input
								type="radio"
								name="method"
								value="card"
								bind:group={method}
								class="mt-1 accent-barn-800"
							/>
							<span>
								<span class="flex items-center gap-1.5 font-semibold">
									<CreditCard size={16} /> Pay now by card
								</span><span class="block text-xs text-stone-500">Secure checkout by Stripe</span>
							</span>
						</label>
					{/if}
					<label
						class="flex cursor-pointer items-start gap-3 rounded-lg p-3 ring-1 {method === 'pledge'
							? 'bg-barn-50 ring-barn-300'
							: 'ring-stone-200'}"
					>
						<input
							type="radio"
							name="method"
							value="pledge"
							bind:group={method}
							class="mt-1 accent-barn-800"
						/>
						<span>
							<span class="flex items-center gap-1.5 font-semibold">
								<HandCoins size={16} /> Pledge, pay by invoice
							</span><span class="block text-xs text-stone-500">
								The fair office will send you an invoice
							</span>
						</span>
					</label>
				</div>
				{#if method === 'pledge' && data.paymentInstructions}<p class="hint">
						{data.paymentInstructions}
					</p>{/if}
			</fieldset>

			<button class="btn btn-primary btn-lg w-full" disabled={busy || !cents}>
				{busy
					? 'One moment…'
					: method === 'card'
						? `Continue to pay ${cents ? formatCents(cents) : ''}`
						: `Pledge ${cents ? formatCents(cents) : ''}`}
			</button>
			<p class="text-center text-xs text-stone-500">
				The fair keeps a small commission on add-ons to run the sale; the rest goes to the
				exhibitor.
			</p>
		</form>
	{/if}
</div>
