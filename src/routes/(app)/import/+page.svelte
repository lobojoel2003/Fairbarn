<script lang="ts">
	import { enhance } from '$app/forms';
	import { Download, Upload } from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let busy = $state(false);
	const done = () => {
		busy = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = false;
		};
	};
</script>

<svelte:head><title>Import entries · Fairbarn</title></svelte:head>

<PageHeader
	title="Import entries"
	subtitle="One row per animal. Exhibitors are matched by number or name; species are created if they do not exist yet."
>
	{#snippet actions()}
		<a class="btn btn-secondary" href="/export/entries-template.csv">
			<Download size={16} /> Template
		</a>
	{/snippet}
</PageHeader>

{#if form && 'error' in form && form.error}<p class="alert-error mb-4" role="alert">
		{form.error}
	</p>{/if}

{#if form && 'imported' in form && form.imported}
	<div class="alert-success mb-6">
		Imported {form.imported.animalsCreated} animals and {form.imported.exhibitorsCreated} new exhibitors.
		{#if form.imported.speciesCreated.length}New species: {form.imported.speciesCreated.join(', ')} —
			set their weight classes under <a class="link" href="/classes">Species & classes</a>.{/if}
		{#if form.imported.skippedTags.length}Skipped {form.imported.skippedTags.length} ear tags already
			entered.{/if}
		<a class="link ml-1" href="/exhibitors">View exhibitors →</a>
	</div>
{/if}

{#if form && 'preview' in form && form.preview}
	{@const p = form.preview}
	<section class="card mb-6 overflow-hidden">
		<div class="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 p-4">
			<p class="font-semibold">
				{p.total} animals ready{p.problems.length ? `, ${p.problems.length} rows need fixing` : ''}
			</p>
			<form method="POST" action="?/import" use:enhance={done}>
				<textarea name="csv" hidden>{form.csv}</textarea>
				<button class="btn btn-primary" disabled={busy || p.problems.length > 0}>
					<Upload size={16} /> Import {p.total} animals
				</button>
			</form>
		</div>
		{#if p.problems.length}
			<ul class="space-y-1 border-b border-barn-100 bg-barn-50 p-4 text-sm text-barn-800">
				{#each p.problems as pr (pr.line)}<li>Line {pr.line}: {pr.message}</li>{/each}
			</ul>
		{/if}
		<div class="table-wrap max-h-96">
			<table class="data-table">
				<thead>
					<tr>
						<th>Line</th><th>No.</th><th>Exhibitor</th><th>Club</th><th>Species</th><th>Tag</th><th>
							Class
						</th>
					</tr>
				</thead>
				<tbody>
					{#each p.rows as r (r.line)}
						<tr>
							<td class="text-stone-400">{r.line}</td>
							<td>{r.exhibitorNumber ?? 'auto'}</td>
							<td>{r.firstName} {r.lastName}</td>
							<td>{r.club ?? ''} <span class="text-xs text-stone-400">{r.clubType}</span></td>
							<td>{r.species}</td>
							<td class="font-mono">{r.earTag}</td>
							<td>{r.className ?? 'by weight'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
{/if}

<form
	method="POST"
	action="?/preview"
	enctype="multipart/form-data"
	use:enhance={done}
	class="card grid gap-5 p-5 md:grid-cols-2"
>
	<div>
		<label class="label" for="file">CSV file</label>
		<input
			class="input file:mr-3 file:rounded-md file:border-0 file:bg-barn-50 file:px-3 file:py-1 file:font-semibold file:text-barn-800"
			id="file"
			name="file"
			type="file"
			accept=".csv,text/csv"
		/>
		<p class="hint">Export from Excel, Google Sheets, FairEntry or your old database as CSV.</p>
	</div>
	<div>
		<label class="label" for="csv">…or paste rows</label>
		<textarea
			class="input font-mono text-xs"
			id="csv"
			name="csv"
			rows="5"
			placeholder="first_name,last_name,club,species,ear_tag&#10;Avery,Hughes,Prairie Hustlers 4-H,Market Swine,S-1042"
		></textarea>
	</div>
	<div class="md:col-span-2">
		<p class="mb-3 text-xs text-stone-500">
			Recognized columns: exhibitor_number, first_name, last_name, club, club_type, age, guardian,
			phone, email, address, city, state, zip, species, ear_tag, breed, class, description. Headers
			are case-insensitive.
		</p>
		<button class="btn btn-primary" disabled={busy}>Preview import</button>
	</div>
</form>
