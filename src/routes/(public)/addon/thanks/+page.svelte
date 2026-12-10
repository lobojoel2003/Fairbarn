<script lang="ts">
	import { CircleCheck } from '@lucide/svelte';
	import { formatCents } from '#lib/domain/money.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Thank you · {data.fair?.name ?? 'Fairbarn'}</title></svelte:head>

<div class="card mx-auto max-w-lg p-8 text-center">
	<CircleCheck size={56} class="mx-auto text-pasture-600" />
	<h1 class="mt-4 font-display text-3xl font-semibold">Thank you!</h1>
	{#if data.kind === 'paid'}
		<p class="mt-3 text-stone-600">
			Your {data.amountCents ? formatCents(data.amountCents) : ''} add-on{data.lot
				? ` to lot ${data.lot}`
				: ''} is paid. A receipt is on its way to your email.
		</p>
	{:else if data.kind === 'processing'}
		<p class="mt-3 text-stone-600">
			Your card payment is being confirmed. You will get a receipt by email as soon as it clears.
		</p>
	{:else}
		<p class="mt-3 text-stone-600">
			We received your {data.amountCents ? formatCents(data.amountCents) : ''} pledge{data.lot
				? ` for lot ${data.lot}`
				: ''}. The fair office will confirm it and send you an invoice after the sale.
		</p>
	{/if}
	<p class="mt-3 text-sm text-stone-500">
		The exhibitor will receive your name so they can send you a thank-you note.
	</p>
	<div class="mt-8 flex justify-center gap-3">
		<a href="/addon" class="btn btn-secondary">Add to another lot</a>
		<a href="/board" class="btn btn-primary">Watch the sale</a>
	</div>
</div>
