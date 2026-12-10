<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, children, actions }: { title: string; children?: Snippet; actions?: Snippet } =
		$props();
</script>

<div class="card flex flex-col items-center px-6 py-12 text-center">
	<div class="mb-3 text-4xl" aria-hidden="true">🌾</div>
	<h2 class="font-display text-lg font-semibold text-stone-800">{title}</h2>
	{#if children}<div class="mt-1 max-w-md text-sm text-stone-500">{@render children()}</div>{/if}
	{#if actions}<div class="mt-5 flex flex-wrap justify-center gap-2">{@render actions()}</div>{/if}
</div>
