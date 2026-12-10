<script lang="ts">
	import { enhance } from '$app/forms';
	import { Plus, Search, Printer } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let adding = $state(false);
</script>

<svelte:head><title>Exhibitors · Fairbarn</title></svelte:head>

<PageHeader
	title="Exhibitors"
	subtitle="{data.exhibitors.length} 4-H and FFA members{data.q ? ` matching “${data.q}”` : ''}"
>
	{#snippet actions()}
		<a href="/pdf/ring-sheets" target="_blank" class="btn btn-secondary">
			<Printer size={16} /> Ring sheets
		</a>
		<button class="btn btn-primary" onclick={() => (adding = !adding)}>
			<Plus size={16} /> Add exhibitor
		</button>
	{/snippet}
</PageHeader>

{#if adding || form?.error}
	<form method="POST" action="?/create" use:enhance class="card mb-6 grid gap-4 p-5 sm:grid-cols-6">
		{#if form?.error}<p class="alert-error sm:col-span-6">{form.error}</p>{/if}
		<div class="sm:col-span-1">
			<label class="label" for="number">Number</label>
			<input
				class="input"
				id="number"
				name="number"
				type="number"
				min="1"
				required
				value={form?.values?.number ?? data.nextNumber}
			/>
		</div>
		<div class="sm:col-span-2">
			<label class="label" for="firstName">First name</label>
			<input
				class="input"
				id="firstName"
				name="firstName"
				required
				value={form?.values?.firstName ?? ''}
			/>
		</div>
		<div class="sm:col-span-3">
			<label class="label" for="lastName">Last name</label>
			<input
				class="input"
				id="lastName"
				name="lastName"
				required
				value={form?.values?.lastName ?? ''}
			/>
		</div>
		<div class="sm:col-span-4">
			<label class="label" for="club">Club or chapter</label>
			<input
				class="input"
				id="club"
				name="club"
				placeholder="Prairie Hustlers 4-H"
				value={form?.values?.club ?? ''}
			/>
		</div>
		<div class="sm:col-span-2">
			<label class="label" for="clubType">Program</label>
			<select class="input" id="clubType" name="clubType" value={form?.values?.clubType ?? '4-H'}>
				<option>4-H</option><option>FFA</option><option>Other</option>
			</select>
		</div>
		<div class="flex justify-end gap-2 sm:col-span-6">
			<button type="button" class="btn btn-ghost" onclick={() => (adding = false)}>Cancel</button>
			<button class="btn btn-primary">Create and add animals</button>
		</div>
	</form>
{/if}

<form method="GET" class="mb-4 flex max-w-md gap-2" data-sveltekit-keepfocus>
	<div class="relative flex-1">
		<Search size={16} class="absolute top-2.5 left-3 text-stone-400" />
		<input
			class="input pl-9"
			name="q"
			placeholder="Search name, club, number or ear tag"
			value={data.q}
		/>
	</div>
	<button class="btn btn-secondary">Search</button>
</form>

{#if data.exhibitors.length === 0}
	<EmptyState title={data.q ? 'No exhibitors match' : 'No exhibitors yet'}>
		Add exhibitors one at a time, or import your entry spreadsheet.
		{#snippet actions()}<a href="/import" class="btn btn-primary">Import entries</a>{/snippet}
	</EmptyState>
{:else}
	<div class="card table-wrap">
		<table class="data-table">
			<thead>
				<tr>
					<th class="w-16">No.</th><th>Name</th><th>Club</th><th class="num">Animals</th><th
						class="num"
					>
						Made weight
					</th><th class="num">Sold</th>
				</tr>
			</thead>
			<tbody>
				{#each data.exhibitors as e (e.id)}
					<tr>
						<td class="font-mono text-stone-500">{e.number}</td>
						<td>
							<a class="link" href="/exhibitors/{e.id}">
								{e.lastName}, {e.firstName}
							</a>{#if e.age}<span class="ml-1 text-xs text-stone-400">age {e.age}</span>{/if}
						</td>
						<td>{e.club ?? ''} <span class="text-xs text-stone-400">{e.clubType}</span></td>
						<td class="num">{e.animals}</td>
						<td class="num">{e.weighed}</td>
						<td class="num">{e.sold}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
