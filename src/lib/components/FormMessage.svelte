<script lang="ts">
	let { form }: { form: { message?: string; error?: string } | null | undefined } = $props();
</script>

{#if form?.error}
	<p class="alert-error mb-4" role="alert">{form.error}</p>
{:else if form?.message}
	<p class="alert-success mb-4" role="status">{form.message}</p>
{/if}
