<script lang="ts">
	import { enhance } from '$app/forms';
	import { FileText, Mail, Plus, Trash2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import RibbonBadge from '#lib/components/RibbonBadge.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { formatBid } from '#lib/domain/format.ts';
	import { formatCents } from '#lib/domain/money.ts';
	import { formatWeight } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ex = $derived(data.exhibitor);
	let speciesId = $state<number | null>(null);
	const classesFor = $derived(data.species.find((s) => s.id === speciesId)?.classes ?? []);
	const hasSale = $derived(data.animals.some((a) => a.lot && a.lot.status === 'sold'));
</script>

<svelte:head><title>{ex.firstName} {ex.lastName} · Fairbarn</title></svelte:head>

<PageHeader
	title="{ex.firstName} {ex.lastName}"
	subtitle="Exhibitor #{ex.number} · {ex.club ?? ex.clubType}"
>
	{#snippet actions()}
		{#if hasSale}
			<a class="btn btn-secondary" href="/statements/{ex.id}"><FileText size={16} /> Statement</a>
			<a class="btn btn-secondary" href="/pdf/letters?exhibitor={ex.id}" target="_blank">
				<Mail size={16} /> Thank-you letters
			</a>
		{/if}
	{/snippet}
</PageHeader>

<FormMessage {form} />
{#if data.isNew && !form}
	<p class="alert-info mb-4">Exhibitor created. Add their animals below.</p>
{/if}

<div class="grid gap-6 lg:grid-cols-5">
	<section class="card p-5 lg:col-span-3">
		<div class="mb-4 flex items-center justify-between">
			<h2 class="font-display text-lg font-semibold">Animals</h2>
		</div>
		{#if data.animals.length === 0}
			<p class="mb-4 text-sm text-stone-500">No animals entered yet.</p>
		{:else}
			<div class="table-wrap -mx-5 mb-5">
				<table class="data-table">
					<thead>
						<tr>
							<th>Tag</th><th>Species / class</th><th class="num">Weight</th><th>Placing</th><th>
								Status
							</th><th></th>
						</tr>
					</thead>
					<tbody>
						{#each data.animals as row (row.animal.id)}
							<tr>
								<td class="font-mono font-semibold">
									<a class="link" href="/animals/{row.animal.id}">{row.animal.earTag}</a>
								</td>
								<td>
									{row.species}<span class="block text-xs text-stone-500">
										{row.className ?? 'No class yet'}{row.animal.breed
											? ` · ${row.animal.breed}`
											: ''}
									</span>
								</td>
								<td class="num">{formatWeight(row.animal.weight)}</td>
								<td><RibbonBadge placing={row.animal.placing} champion={row.animal.champion} /></td>
								<td>
									<StatusBadge status={row.animal.status} />
									{#if row.lot}
										<span class="mt-1 block text-xs text-stone-500">
											Lot {row.lot.lotNumber}{row.lot.status === 'sold'
												? ` · ${formatBid(row.lot.priceBasis, row.lot.bidCents)} = ${formatCents(row.lot.grossCents)}`
												: ''}
										</span>
									{/if}
								</td>
								<td class="text-right">
									<form method="POST" action="?/status" use:enhance class="inline-flex gap-1">
										<input type="hidden" name="animalId" value={row.animal.id} />
										{#if row.animal.status === 'scratched' || row.animal.status === 'disqualified'}
											<button class="btn btn-ghost btn-sm" name="status" value="reinstate">
												Reinstate
											</button>
										{:else}
											<button class="btn btn-ghost btn-sm" name="status" value="scratched">
												Scratch
											</button>
										{/if}
									</form>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}

		<form
			method="POST"
			action="?/addAnimal"
			use:enhance
			class="grid gap-3 rounded-lg bg-stone-50 p-4 ring-1 ring-stone-200 sm:grid-cols-6"
		>
			<p class="text-sm font-semibold sm:col-span-6">Add an animal</p>
			<div class="sm:col-span-2">
				<label class="label" for="speciesId">Species</label>
				<select class="input" id="speciesId" name="speciesId" required bind:value={speciesId}>
					<option value={null} disabled>Choose…</option>
					{#each data.species as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			</div>
			<div class="sm:col-span-2">
				<label class="label" for="earTag">Ear tag</label>
				<input
					class="input font-mono uppercase"
					id="earTag"
					name="earTag"
					required
					autocapitalize="characters"
				/>
			</div>
			<div class="sm:col-span-2">
				<label class="label" for="classId">Class</label>
				<select class="input" id="classId" name="classId">
					<option value="">By weight at weigh-in</option>
					{#each classesFor as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
				</select>
			</div>
			<div class="sm:col-span-2">
				<label class="label" for="breed">Breed</label>
				<input class="input" id="breed" name="breed" />
			</div>
			<div class="sm:col-span-3">
				<label class="label" for="description">Markings / notes</label>
				<input class="input" id="description" name="description" />
			</div>
			<div class="flex items-end sm:col-span-1">
				<button class="btn btn-primary w-full"><Plus size={16} /> Add</button>
			</div>
		</form>
	</section>

	<section class="card p-5 lg:col-span-2">
		<h2 class="mb-4 font-display text-lg font-semibold">Details</h2>
		<form
			method="POST"
			action="?/update"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
			class="grid grid-cols-6 gap-3"
		>
			<div class="col-span-2">
				<label class="label" for="number">No.</label><input
					class="input"
					id="number"
					name="number"
					type="number"
					value={ex.number}
					required
				/>
			</div>
			<div class="col-span-2">
				<label class="label" for="firstName">First</label><input
					class="input"
					id="firstName"
					name="firstName"
					value={ex.firstName}
					required
				/>
			</div>
			<div class="col-span-2">
				<label class="label" for="lastName">Last</label><input
					class="input"
					id="lastName"
					name="lastName"
					value={ex.lastName}
					required
				/>
			</div>
			<div class="col-span-4">
				<label class="label" for="club">Club or chapter</label><input
					class="input"
					id="club"
					name="club"
					value={ex.club ?? ''}
				/>
			</div>
			<div class="col-span-2">
				<label class="label" for="clubType">Program</label>
				<select class="input" id="clubType" name="clubType" value={ex.clubType}>
					<option>4-H</option><option>FFA</option><option>Other</option>
				</select>
			</div>
			<div class="col-span-2">
				<label class="label" for="age">Age</label><input
					class="input"
					id="age"
					name="age"
					type="number"
					value={ex.age ?? ''}
				/>
			</div>
			<div class="col-span-4">
				<label class="label" for="guardian">Parent / guardian</label><input
					class="input"
					id="guardian"
					name="guardian"
					value={ex.guardian ?? ''}
				/>
			</div>
			<div class="col-span-3">
				<label class="label" for="phone">Phone</label><input
					class="input"
					id="phone"
					name="phone"
					type="tel"
					value={ex.phone ?? ''}
				/>
			</div>
			<div class="col-span-3">
				<label class="label" for="email">Email</label><input
					class="input"
					id="email"
					name="email"
					type="email"
					value={ex.email ?? ''}
				/>
			</div>
			<div class="col-span-6">
				<label class="label" for="address">Mailing address</label><input
					class="input"
					id="address"
					name="address"
					value={ex.address ?? ''}
				/>
			</div>
			<div class="col-span-3">
				<label class="label" for="city">City</label><input
					class="input"
					id="city"
					name="city"
					value={ex.city ?? ''}
				/>
			</div>
			<div class="col-span-1">
				<label class="label" for="state">State</label><input
					class="input"
					id="state"
					name="state"
					value={ex.state ?? ''}
				/>
			</div>
			<div class="col-span-2">
				<label class="label" for="zip">ZIP</label><input
					class="input"
					id="zip"
					name="zip"
					value={ex.zip ?? ''}
				/>
			</div>
			<div class="col-span-6 flex justify-between pt-2">
				<button
					type="submit"
					formaction="?/delete"
					class="btn btn-danger"
					onclick={(e) => {
						if (!confirm('Delete this exhibitor and all their animals?')) e.preventDefault();
					}}
				>
					<Trash2 size={15} /> Delete
				</button>
				<button class="btn btn-primary">Save</button>
			</div>
		</form>
	</section>
</div>
