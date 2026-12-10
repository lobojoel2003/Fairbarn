<script lang="ts">
	import { enhance } from '$app/forms';
	import Logo from '#lib/components/Logo.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Sign in · Fairbarn</title></svelte:head>

<main
	class="flex min-h-screen items-center justify-center bg-gradient-to-b from-barn-50 to-stone-100 px-4 py-12"
>
	<div class="w-full max-w-sm">
		<a href="/" class="mb-8 flex flex-col items-center gap-3 text-center">
			<Logo size={56} />
			<span class="font-display text-2xl font-semibold text-stone-900">Fairbarn</span>
			{#if data.fair}<span class="-mt-2 text-sm text-stone-500">
					{data.fair.name}
					{data.fair.year}
				</span>{/if}
		</a>
		<form
			method="POST"
			class="card space-y-4 p-6"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			<h1 class="text-lg font-semibold">Staff sign in</h1>
			{#if form?.error}<p class="alert-error" role="alert">{form.error}</p>{/if}
			<input type="hidden" name="next" value={data.next ?? ''} />
			<div>
				<label class="label" for="email">Email</label>
				<input
					class="input"
					id="email"
					name="email"
					type="email"
					autocomplete="username"
					required
					value={form?.email ?? ''}
				/>
			</div>
			<div>
				<label class="label" for="password">Password</label>
				<input
					class="input"
					id="password"
					name="password"
					type="password"
					autocomplete="current-password"
					required
				/>
			</div>
			<button class="btn btn-primary w-full" disabled={busy}>
				{busy ? 'Signing in…' : 'Sign in'}
			</button>
		</form>
		<p class="mt-6 text-center text-xs text-stone-500">
			Buyers and families: <a class="link" href="/addon">add to a lot</a> or watch the
			<a class="link" href="/board">sale board</a>.
		</p>
	</div>
</main>
