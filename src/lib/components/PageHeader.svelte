<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, subtitle, actions }: { title: string; subtitle?: string | null; actions?: Snippet } =
		$props();
</script>

<div class="mb-6 flex flex-wrap items-end justify-between gap-4">
	<div class="min-w-0">
		<h1 class="font-display text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
			{title}
		</h1>
		{#if subtitle}
			<p class="mt-1 text-sm text-stone-500">{subtitle}</p>
		{/if}
	</div>
	{#if actions}
		<div class="no-print flex flex-wrap items-center gap-2">{@render actions()}</div>
	{/if}
</div>
