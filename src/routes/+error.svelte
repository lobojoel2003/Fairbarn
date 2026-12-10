<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
</script>

<svelte:head><title>{page.status} · Fairbarn</title></svelte:head>

<main class="grid min-h-screen place-items-center px-6">
	<div class="max-w-md text-center">
		<Logo size={56} class="mx-auto" />
		<p class="mt-6 text-sm font-semibold tracking-widest text-barn-700 uppercase">
			Error {page.status}
		</p>
		<h1 class="mt-2 font-display text-3xl font-semibold text-stone-900">
			{page.status === 404
				? 'That gate is closed'
				: page.status === 403
					? 'Staff only'
					: 'Something went wrong'}
		</h1>
		<p class="mt-3 text-stone-600">{page.error?.message}</p>
		<div class="mt-8 flex justify-center gap-3">
			<a href="/" class="btn btn-secondary">Home</a>
			<a href="/dashboard" class="btn btn-primary">Dashboard</a>
		</div>
	</div>
</main>
