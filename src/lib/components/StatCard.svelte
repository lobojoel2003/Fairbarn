<script lang="ts">
	let {
		label,
		value,
		detail,
		tone = 'default'
	}: {
		label: string;
		value: string | number;
		detail?: string | null;
		tone?: 'default' | 'good' | 'warn' | 'brand';
	} = $props();

	const tones = {
		default: 'text-stone-900',
		good: 'text-pasture-700',
		warn: 'text-hay-700',
		brand: 'text-barn-800'
	};
</script>

<div class="card p-4">
	<div class="text-xs font-semibold tracking-wide text-stone-500 uppercase">{label}</div>
	<div class="mt-1 text-2xl font-bold tabular-nums {tones[tone]}">{value}</div>
	{#if detail}<div class="mt-0.5 text-xs text-stone-500">{detail}</div>{/if}
</div>
