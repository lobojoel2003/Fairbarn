<script lang="ts">
	import { enhance } from '$app/forms';
	import Logo from '#lib/components/Logo.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Set up Fairbarn</title></svelte:head>

<main class="min-h-screen bg-gradient-to-b from-barn-50 to-stone-100 px-4 py-12">
	<div class="mx-auto max-w-xl">
		<div class="mb-8 flex items-center gap-3">
			<Logo size={44} />
			<div>
				<h1 class="font-display text-2xl font-semibold">Welcome to Fairbarn</h1>
				<p class="text-sm text-stone-600">Set up your fair and the first administrator account.</p>
			</div>
		</div>
		<form
			method="POST"
			class="card space-y-6 p-6"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			{#if form?.error}<p class="alert-error" role="alert">{form.error}</p>{/if}
			<fieldset class="space-y-4">
				<legend class="mb-2 text-sm font-semibold text-barn-800">Your fair</legend>
				<div>
					<label class="label" for="fairName">Fair name</label>
					<input
						class="input"
						id="fairName"
						name="fairName"
						required
						placeholder="Cedar County Fair"
						value={form?.fairName ?? ''}
					/>
				</div>
				<div class="grid grid-cols-2 gap-4">
					<div>
						<label class="label" for="year">Year</label>
						<input
							class="input"
							id="year"
							name="year"
							type="number"
							required
							value={form?.year ?? data.year}
						/>
					</div>
					<div>
						<label class="label" for="saleDate">Sale date</label>
						<input
							class="input"
							id="saleDate"
							name="saleDate"
							type="date"
							value={form?.saleDate ?? ''}
						/>
					</div>
				</div>
				<div>
					<label class="label" for="location">Location</label>
					<input
						class="input"
						id="location"
						name="location"
						placeholder="Fairgrounds, Town, State"
						value={form?.location ?? ''}
					/>
				</div>
				<label
					class="flex items-start gap-3 rounded-lg bg-stone-50 p-3 text-sm ring-1 ring-stone-200"
				>
					<input type="checkbox" name="defaults" class="mt-0.5 accent-barn-800" checked />
					<span>
						<span class="font-semibold">Start with common species and weight classes</span>
						<span class="block text-stone-500">
							Market steer, swine, lamb, goat, rabbit and broiler pens. You can change every limit
							later.
						</span>
					</span>
				</label>
			</fieldset>
			<fieldset class="space-y-4">
				<legend class="mb-2 text-sm font-semibold text-barn-800">Administrator</legend>
				<div>
					<label class="label" for="name">Your name</label>
					<input
						class="input"
						id="name"
						name="name"
						required
						autocomplete="name"
						value={form?.name ?? ''}
					/>
				</div>
				<div>
					<label class="label" for="email">Email</label>
					<input
						class="input"
						id="email"
						name="email"
						type="email"
						required
						autocomplete="username"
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
						required
						minlength="10"
						autocomplete="new-password"
					/>
					<p class="hint">At least 10 characters.</p>
				</div>
			</fieldset>
			<button class="btn btn-primary btn-lg w-full" disabled={busy}>
				{busy ? 'Setting up…' : 'Create fair and sign in'}
			</button>
		</form>
	</div>
</main>
