<script lang="ts">
	import { enhance } from '$app/forms';
	import { Plus, Printer, Trash2 } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import FormMessage from '#lib/components/FormMessage.svelte';
	import { formatRange, speciesLimits } from '#lib/domain/weights.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const countFor = (classId: number) =>
		data.counts.filter((c) => c.classId === classId).reduce((a, c) => a + c.n, 0);
	const countSpecies = (speciesId: number) =>
		data.counts.filter((c) => c.speciesId === speciesId).reduce((a, c) => a + c.n, 0);
	const keep =
		() =>
		async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) =>
			update({ reset: false });
	const confirmDelete = (what: string) => (e: MouseEvent) => {
		if (!confirm(`Delete ${what}?`)) e.preventDefault();
	};
</script>

<svelte:head><title>Species & classes · Fairbarn</title></svelte:head>

<PageHeader
	title="Species & classes"
	subtitle="Weight limits decide which class an animal shows in and flag animals that miss weight at the scale."
>
	{#snippet actions()}
		<a href="/pdf/ring-sheets" target="_blank" class="btn btn-secondary">
			<Printer size={16} /> All ring sheets
		</a>
	{/snippet}
</PageHeader>

<FormMessage {form} />

<div class="space-y-6">
	{#each data.species as sp (sp.id)}
		{@const lim = speciesLimits(sp.classes)}
		<section class="card overflow-hidden">
			<form
				method="POST"
				action="?/updateSpecies"
				use:enhance={keep}
				class="flex flex-wrap items-end gap-3 border-b border-stone-200 bg-stone-50 p-4"
			>
				<input type="hidden" name="id" value={sp.id} />
				<div class="min-w-48 flex-1">
					<label class="label" for="sp-name-{sp.id}">Species</label>
					<input class="input font-semibold" id="sp-name-{sp.id}" name="name" value={sp.name} />
				</div>
				<div>
					<label class="label" for="sp-basis-{sp.id}">Sells</label>
					<select class="input" id="sp-basis-{sp.id}" name="priceBasis" value={sp.priceBasis}>
						<option value="per_lb">by the pound</option>
						<option value="per_head">per head / pen</option>
					</select>
				</div>
				<div class="w-24">
					<label class="label" for="sp-step-{sp.id}">Scale step</label>
					<input
						class="input"
						id="sp-step-{sp.id}"
						name="weightStep"
						inputmode="decimal"
						value={sp.weightStep}
					/>
				</div>
				<div class="w-20">
					<label class="label" for="sp-sort-{sp.id}">Order</label>
					<input
						class="input"
						id="sp-sort-{sp.id}"
						name="sortOrder"
						type="number"
						value={sp.sortOrder}
					/>
				</div>
				<button class="btn btn-secondary">Save</button>
				<a class="btn btn-ghost" href="/pdf/ring-sheets?species={sp.id}" target="_blank">
					<Printer size={15} /> Sheets
				</a>
				<button
					class="btn btn-ghost text-barn-700"
					formaction="?/deleteSpecies"
					onclick={confirmDelete(sp.name)}
					aria-label="Delete {sp.name}"
				>
					<Trash2 size={15} />
				</button>
				<p class="w-full text-xs text-stone-500">
					{countSpecies(sp.id)} animals entered · overall limits {lim.min ?? 'none'}–{lim.max ??
						'none'} lb
				</p>
			</form>
			<div class="table-wrap">
				<table class="data-table">
					<thead>
						<tr>
							<th>Class</th><th class="w-32">Min lb</th><th class="w-32">Max lb</th><th
								class="w-24"
							>
								Order
							</th><th class="num w-24">Head</th><th class="w-40"></th>
						</tr>
					</thead>
					<tbody>
						{#each sp.classes as c (c.id)}
							<tr>
								<td colspan="6" class="p-0">
									<form
										method="POST"
										action="?/updateClass"
										use:enhance={keep}
										class="grid grid-cols-[1fr_8rem_8rem_6rem_6rem_10rem] items-center"
									>
										<input type="hidden" name="id" value={c.id} />
										<div class="px-3 py-2">
											<input class="input" name="name" value={c.name} aria-label="Class name" />
										</div>
										<div class="px-3 py-2">
											<input
												class="input"
												name="minWeight"
												inputmode="decimal"
												value={c.minWeight ?? ''}
												aria-label="Minimum weight"
											/>
										</div>
										<div class="px-3 py-2">
											<input
												class="input"
												name="maxWeight"
												inputmode="decimal"
												value={c.maxWeight ?? ''}
												aria-label="Maximum weight"
											/>
										</div>
										<div class="px-3 py-2">
											<input
												class="input"
												name="sortOrder"
												type="number"
												value={c.sortOrder}
												aria-label="Order"
											/>
										</div>
										<div class="num px-3 py-2">{countFor(c.id)}</div>
										<div class="flex justify-end gap-1 px-3 py-2">
											<button class="btn btn-secondary btn-sm">Save</button>
											<button
												class="btn btn-ghost btn-sm text-barn-700"
												formaction="?/deleteClass"
												onclick={confirmDelete(c.name)}
												aria-label="Delete {c.name}"
											>
												<Trash2 size={14} />
											</button>
										</div>
									</form>
								</td>
							</tr>
						{/each}
						<tr>
							<td colspan="6" class="bg-stone-50/50 p-0">
								<form
									method="POST"
									action="?/addClass"
									use:enhance
									class="grid grid-cols-[1fr_8rem_8rem_6rem_6rem_10rem] items-center"
								>
									<input type="hidden" name="speciesId" value={sp.id} />
									<div class="px-3 py-2">
										<input
											class="input"
											name="name"
											placeholder="New class, e.g. Heavyweight"
											aria-label="New class name"
											required
										/>
									</div>
									<div class="px-3 py-2">
										<input
											class="input"
											name="minWeight"
											inputmode="decimal"
											placeholder="min"
											aria-label="Minimum weight"
										/>
									</div>
									<div class="px-3 py-2">
										<input
											class="input"
											name="maxWeight"
											inputmode="decimal"
											placeholder="max"
											aria-label="Maximum weight"
										/>
									</div>
									<div class="px-3 py-2">
										<input
											class="input"
											name="sortOrder"
											type="number"
											value={sp.classes.length + 1}
											aria-label="Order"
										/>
									</div>
									<div></div>
									<div class="flex justify-end px-3 py-2">
										<button class="btn btn-primary btn-sm"><Plus size={14} /> Add class</button>
									</div>
								</form>
							</td>
						</tr>
					</tbody>
				</table>
			</div>
			{#if sp.classes.length}
				<p class="px-4 py-2 text-xs text-stone-500">
					{sp.classes.map((c) => `${c.name}: ${formatRange(c)}`).join(' · ')}. Leave both limits
					empty for classes without weight rules (breeding, showmanship).
				</p>
			{/if}
		</section>
	{/each}

	<form
		method="POST"
		action="?/addSpecies"
		use:enhance
		class="card flex flex-wrap items-end gap-3 p-4"
	>
		<div class="min-w-48 flex-1">
			<label class="label" for="new-species">New species</label>
			<input class="input" id="new-species" name="name" placeholder="Market Turkey" required />
		</div>
		<div>
			<label class="label" for="new-basis">Sells</label>
			<select class="input" id="new-basis" name="priceBasis">
				<option value="per_lb">by the pound</option><option value="per_head">per head / pen</option>
			</select>
		</div>
		<div class="w-24">
			<label class="label" for="new-step">Scale step</label><input
				class="input"
				id="new-step"
				name="weightStep"
				value="1"
				inputmode="decimal"
			/>
		</div>
		<div class="w-20">
			<label class="label" for="new-sort">Order</label><input
				class="input"
				id="new-sort"
				name="sortOrder"
				type="number"
				value={data.species.length + 1}
			/>
		</div>
		<button class="btn btn-primary"><Plus size={16} /> Add species</button>
	</form>
</div>
