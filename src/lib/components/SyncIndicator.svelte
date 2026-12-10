<script lang="ts">
	import { CloudCheck, CloudOff, CloudUpload, LoaderCircle } from '@lucide/svelte';
	import { flush, syncState } from '#lib/client/offline.svelte.ts';
</script>

<button
	type="button"
	class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset {syncState.online
		? syncState.pending
			? 'bg-hay-50 text-hay-800 ring-hay-200'
			: 'bg-pasture-50 text-pasture-700 ring-pasture-100'
		: 'bg-stone-800 text-white ring-stone-900'}"
	onclick={() => flush()}
	title={syncState.lastError ?? 'Tap to sync now'}
	data-testid="sync-indicator"
>
	{#if syncState.syncing}
		<LoaderCircle size={14} class="animate-spin" /> Syncing…
	{:else if !syncState.online}
		<CloudOff size={14} /> Offline{syncState.pending
			? ` · ${syncState.pending} saved on this device`
			: ''}
	{:else if syncState.pending}
		<CloudUpload size={14} /> {syncState.pending} waiting to upload
	{:else}
		<CloudCheck size={14} /> All synced
	{/if}
</button>
