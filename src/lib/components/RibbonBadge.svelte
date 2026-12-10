<script lang="ts">
	import { ordinal, ribbonFor } from '#lib/domain/format.ts';

	let {
		placing,
		champion = null
	}: { placing: number | null; champion?: 'grand' | 'reserve' | null } = $props();

	const styles = {
		blue: 'bg-blue-600 text-white ring-blue-700',
		red: 'bg-red-600 text-white ring-red-700',
		white: 'bg-white text-stone-700 ring-stone-300',
		pink: 'bg-pink-300 text-pink-950 ring-pink-400',
		green: 'bg-green-600 text-white ring-green-700',
		none: 'bg-stone-100 text-stone-600 ring-stone-200'
	};
</script>

{#if champion === 'grand'}
	<span class="badge bg-purple-700 text-white ring-purple-800">★ Grand Champion</span>
{:else if champion === 'reserve'}
	<span class="badge bg-purple-100 text-purple-800 ring-purple-300">☆ Reserve Champion</span>
{:else if placing}
	<span class="badge {styles[ribbonFor(placing)]}">{ordinal(placing)}</span>
{:else}
	<span class="text-xs text-stone-400">—</span>
{/if}
