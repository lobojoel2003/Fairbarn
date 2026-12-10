<script lang="ts">
	import { HandCoins, Monitor, BookOpen } from '@lucide/svelte';
	import { formatDate } from '#lib/domain/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title
		>{data.fair ? `${data.fair.name} ${data.fair.year} Junior Livestock Sale` : 'Fairbarn'}</title
	>
</svelte:head>

<section
	class="rounded-3xl bg-gradient-to-br from-barn-800 to-barn-950 px-6 py-14 text-center text-white sm:px-12"
>
	<p class="text-sm font-semibold tracking-[0.3em] text-hay-300 uppercase">
		{data.fair?.year} Junior Livestock Sale
	</p>
	<h1 class="mt-3 font-display text-4xl font-semibold sm:text-5xl">
		{data.fair?.name ?? 'Fairbarn'}
	</h1>
	{#if data.fair?.saleDate}<p class="mt-3 text-barn-100">
			Sale day: {formatDate(data.fair.saleDate)}
		</p>{/if}
	<p class="mx-auto mt-6 max-w-xl text-barn-100">
		Every animal in the sale was raised by a local 4-H or FFA member. Your bid or add-on goes
		straight to their education and their next project.
	</p>
	<div class="mt-8 flex flex-wrap justify-center gap-3">
		{#if data.fair?.addonsOpen}<a
				href="/addon"
				class="btn btn-lg bg-hay-400 text-stone-950 hover:bg-hay-300"
			>
				<HandCoins size={20} /> Add to a lot
			</a>{/if}
		<a
			href="/board"
			class="btn btn-lg bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20"
		>
			<Monitor size={20} /> Watch the sale live
		</a>
		<a
			href="/catalog"
			class="btn btn-lg bg-white/10 text-white ring-1 ring-white/30 hover:bg-white/20"
		>
			<BookOpen size={20} /> Sale catalog
		</a>
	</div>
</section>

<section class="mt-10 grid gap-4 sm:grid-cols-3">
	<div class="card p-5">
		<h2 class="font-semibold">What is an add-on?</h2>
		<p class="mt-1 text-sm text-stone-600">
			Anyone can add money to a young person’s sale price, even if they did not buy the animal.
			Every dollar goes to the exhibitor, less the fair’s commission.
		</p>
	</div>
	<div class="card p-5">
		<h2 class="font-semibold">Can’t make it to the fair?</h2>
		<p class="mt-1 text-sm text-stone-600">
			Follow the live sale board from home and add to a grandchild’s lot from your phone.
		</p>
	</div>
	<div class="card p-5">
		<h2 class="font-semibold">Buying an animal?</h2>
		<p class="mt-1 text-sm text-stone-600">
			Pick up a bidder card at the sale barn. The fair office mails your invoice after the sale.
		</p>
	</div>
</section>
