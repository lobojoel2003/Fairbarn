<script lang="ts">
	import Logo from '#lib/components/Logo.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<div class="flex min-h-screen flex-col">
	<header class="border-b border-stone-200 bg-white">
		<div class="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
			<a href="/" class="flex min-w-0 items-center gap-2.5">
				<Logo size={30} class="shrink-0" />
				<span class="min-w-0 leading-tight">
					<span class="block truncate font-display font-semibold">
						{data.fair?.name ?? 'Fairbarn'}
					</span>
					{#if data.fair}<span class="block truncate text-xs text-stone-500">
							{data.fair.year} Junior Livestock Sale
						</span>{/if}
				</span>
			</a>
			<nav class="flex shrink-0 items-center gap-1 text-sm">
				<a class="btn btn-ghost hidden sm:inline-flex" href="/catalog">Sale catalog</a>
				<a class="btn btn-ghost hidden sm:inline-flex" href="/board">Live board</a>
				{#if data.fair?.addonsOpen}<a class="btn btn-primary" href="/addon">Add to a lot</a>{/if}
			</nav>
		</div>
	</header>
	<main class="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
		{@render children()}
	</main>
	<footer class="border-t border-stone-200 bg-white py-6 text-center text-xs text-stone-500">
		Powered by <a class="link" href="https://github.com/lobojoel2003/Fairbarn">Fairbarn</a> ·
		open-source software for county fairs ·
		<a class="link" href="/catalog">Sale catalog</a> ·
		<a class="link" href="/board">Live board</a> ·
		<a class="link" href="/login">Staff sign in</a>
	</footer>
</div>
