<script lang="ts">
	import { enhance } from '$app/forms';
	import { KeyRound, UserPlus } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import { ROLES, roleDescriptions, roleLabels } from '#lib/domain/permissions.ts';
	import { formatDateTime } from '#lib/domain/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let resetFor = $state<number | null>(null);
</script>

<svelte:head><title>Users · Fairbarn</title></svelte:head>

<PageHeader
	title="Users"
	subtitle="Give each volunteer their own account with only the screens they need."
/>
<FormMessage {form} />

<div class="grid gap-6 lg:grid-cols-3">
	<section class="card table-wrap lg:col-span-2">
		<table class="data-table">
			<thead><tr><th>Name</th><th>Role</th><th>Last sign-in</th><th></th></tr></thead>
			<tbody>
				{#each data.users as u (u.id)}
					<tr class={u.active ? '' : 'opacity-50'}>
						<td>
							<span class="font-semibold">{u.name}</span><span class="block text-xs text-stone-500">
								{u.email}
							</span>
						</td>
						<td colspan="2" class="p-0">
							<form
								method="POST"
								action="?/update"
								use:enhance={() =>
									async ({ update }) =>
										update({ reset: false })}
								class="flex items-center gap-2 px-3 py-2"
							>
								<input type="hidden" name="id" value={u.id} />
								<select
									class="input w-40 py-1"
									name="role"
									value={u.role}
									aria-label="Role for {u.name}"
								>
									{#each ROLES as r (r)}<option value={r}>{roleLabels[r]}</option>{/each}
								</select>
								<select
									class="input w-28 py-1"
									name="active"
									value={String(u.active)}
									aria-label="Status for {u.name}"
								>
									<option value="true">Active</option><option value="false">Disabled</option>
								</select>
								<button class="btn btn-secondary btn-sm">Save</button>
								<span class="ml-auto text-xs text-stone-400">
									{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'never'}
								</span>
							</form>
						</td>
						<td class="text-right">
							<button
								class="btn btn-ghost btn-sm"
								onclick={() => (resetFor = resetFor === u.id ? null : u.id)}
								aria-label="Reset password for {u.name}"
							>
								<KeyRound size={14} />
							</button>
						</td>
					</tr>
					{#if resetFor === u.id}
						<tr>
							<td colspan="4" class="bg-stone-50">
								<form method="POST" action="?/password" use:enhance class="flex items-center gap-2">
									<input type="hidden" name="id" value={u.id} />
									<input
										class="input max-w-xs"
										name="password"
										type="password"
										minlength="10"
										placeholder="New password (10+ characters)"
										autocomplete="new-password"
										required
									/>
									<button class="btn btn-primary btn-sm">Set password</button>
								</form>
							</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>
	</section>

	<form method="POST" action="?/create" use:enhance class="card h-fit space-y-3 p-5">
		<h2 class="flex items-center gap-2 font-display text-lg font-semibold">
			<UserPlus size={18} /> Add a user
		</h2>
		<div>
			<label class="label" for="name">Name</label><input
				class="input"
				id="name"
				name="name"
				required
			/>
		</div>
		<div>
			<label class="label" for="email">Email</label><input
				class="input"
				id="email"
				name="email"
				type="email"
				required
			/>
		</div>
		<div>
			<label class="label" for="role">Role</label>
			<select class="input" id="role" name="role">
				{#each ROLES as r (r)}<option value={r} selected={r === 'scale'}>
						{roleLabels[r]}
					</option>{/each}
			</select>
		</div>
		<ul class="space-y-0.5 text-xs text-stone-500">
			{#each ROLES as r (r)}<li><strong>{roleLabels[r]}:</strong> {roleDescriptions[r]}</li>{/each}
		</ul>
		<div>
			<label class="label" for="password">Temporary password</label><input
				class="input"
				id="password"
				name="password"
				type="password"
				minlength="10"
				required
				autocomplete="new-password"
			/>
		</div>
		<button class="btn btn-primary w-full">Create account</button>
	</form>
</div>
