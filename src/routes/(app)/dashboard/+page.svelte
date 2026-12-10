<script lang="ts">
	import {
		CircleCheck,
		Award,
		Gavel,
		Scale,
		Upload,
		Users,
		FileText,
		ListOrdered
	} from '@lucide/svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import StatCard from '#lib/components/StatCard.svelte';
	import { formatCents, formatCentsWhole } from '#lib/domain/money.ts';
	import { formatDate, formatDateTime } from '#lib/domain/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const s = $derived(data.stats);

	const steps = $derived([
		{
			label: 'Entries',
			done: s.animals > 0,
			detail: `${s.exhibitors} exhibitors · ${s.animals} animals`,
			href: '/exhibitors',
			icon: Users
		},
		{
			label: 'Weigh-in',
			done: s.animals > 0 && s.entered === 0,
			detail: `${s.weighed + s.outOfLimits} of ${s.animals - s.scratched} weighed`,
			href: '/scale',
			icon: Scale
		},
		{
			label: 'Placings',
			done: s.classesWithAnimals > 0 && s.classesPlaced >= s.classesWithAnimals,
			detail: `${s.classesPlaced} of ${s.classesWithAnimals} classes placed`,
			href: '/ring',
			icon: Award
		},
		{
			label: 'Sale order',
			done: s.lots > 0,
			detail: `${s.lots} lots`,
			href: '/sale-order',
			icon: ListOrdered
		},
		{
			label: 'Sale',
			done: s.lots > 0 && s.sold + s.noSale === s.lots,
			detail: `${s.sold} of ${s.lots} sold`,
			href: '/sale',
			icon: Gavel
		},
		{
			label: 'Statements',
			done: false,
			detail: 'Invoices, checks and letters',
			href: '/statements',
			icon: FileText
		}
	]);

	const describe = (a: (typeof data.activity)[number]) => {
		const d = (a.detail ?? {}) as Record<string, unknown>;
		const n = (key: string) => (typeof d[key] === 'number' ? d[key] : 0);
		switch (a.action) {
			case 'lot.sold':
				return `Lot ${n('lotNumber')} sold for ${formatCents(n('grossCents'))}`;
			case 'lot.resold':
				return `Lot ${n('lotNumber')} sale corrected to ${formatCents(n('grossCents'))}`;
			case 'lot.no_sale':
				return 'Lot marked no sale';
			case 'lot.reopened':
				return 'Lot reopened';
			case 'addon.confirmed':
				return `Add-on of ${formatCents(n('amountCents'))} confirmed`;
			case 'addon.void':
				return `Add-on of ${formatCents(n('amountCents'))} voided`;
			case 'sale_order.generate':
				return `Sale order built: ${n('lots')} new lots`;
			case 'payment.recorded':
				return `Payment of ${formatCents(n('amountCents'))} recorded`;
			case 'entries.import':
				return `Imported ${n('animals')} animals for ${n('exhibitors')} exhibitors`;
			default:
				return a.action.replace(/[._]/g, ' ');
		}
	};
</script>

<svelte:head><title>Dashboard · Fairbarn</title></svelte:head>

<PageHeader
	title={data.fair ? `${data.fair.name} ${data.fair.year}` : 'Dashboard'}
	subtitle={data.fair?.saleDate
		? `Youth auction ${formatDate(data.fair.saleDate)}`
		: 'Junior livestock show and youth auction'}
>
	{#snippet actions()}
		<a href="/import" class="btn btn-secondary"><Upload size={16} /> Import entries</a>
		<a href="/board" target="_blank" class="btn btn-primary">Open sale board</a>
	{/snippet}
</PageHeader>

{#if data.welcome}
	<div class="alert-info mb-6">
		<strong>Your fair is ready.</strong> Next: check the weight limits under
		<a class="link" href="/classes">Species & classes</a>, then add exhibitors or
		<a class="link" href="/import">import an entries spreadsheet</a>. Invite volunteers under
		<a class="link" href="/users">Users</a>.
	</div>
{/if}

<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
	<StatCard label="Exhibitors" value={s.exhibitors} detail="{s.animals} animals entered" />
	<StatCard
		label="Weighed in"
		value={s.weighed}
		detail={s.outOfLimits ? `${s.outOfLimits} out of limits` : `${s.entered} still to weigh`}
		tone={s.outOfLimits ? 'warn' : 'default'}
	/>
	<StatCard
		label="Lots sold"
		value="{s.sold} / {s.lots}"
		detail={s.noSale ? `${s.noSale} no sale` : null}
	/>
	<StatCard
		label="Sale total"
		value={formatCentsWhole(s.grossCents + s.addonCents)}
		detail="{formatCentsWhole(s.addonCents)} in add-ons"
		tone="brand"
	/>
</div>

<div class="mt-8 grid gap-6 lg:grid-cols-3">
	<section class="card p-5 lg:col-span-2">
		<h2 class="mb-4 font-display text-lg font-semibold">Fair week checklist</h2>
		<ol class="space-y-1">
			{#each steps as step, i (step.label)}
				<li>
					<a href={step.href} class="flex items-center gap-4 rounded-lg p-3 hover:bg-stone-50">
						<span
							class="grid size-9 shrink-0 place-items-center rounded-full {step.done
								? 'bg-pasture-600 text-white'
								: 'bg-stone-100 text-stone-500'}"
						>
							{#if step.done}<CircleCheck size={18} />{:else}<step.icon size={17} />{/if}
						</span>
						<span class="flex-1">
							<span class="block text-sm font-semibold">{i + 1}. {step.label}</span>
							<span class="block text-xs text-stone-500">{step.detail}</span>
						</span>
						<span class="text-stone-300">→</span>
					</a>
				</li>
			{/each}
		</ol>
	</section>

	<section class="card p-5">
		<h2 class="mb-4 font-display text-lg font-semibold">Money</h2>
		<dl class="space-y-3 text-sm">
			<div class="flex justify-between">
				<dt class="text-stone-500">Animals sold</dt>
				<dd class="font-semibold tabular-nums">{formatCents(s.grossCents)}</dd>
			</div>
			<div class="flex justify-between">
				<dt class="text-stone-500">Add-ons ({s.addonCount})</dt>
				<dd class="font-semibold tabular-nums">{formatCents(s.addonCents)}</dd>
			</div>
			<div class="flex justify-between border-t border-stone-100 pt-3">
				<dt class="text-stone-500">Collected</dt>
				<dd class="font-semibold text-pasture-700 tabular-nums">{formatCents(s.paidCents)}</dd>
			</div>
			<div class="flex justify-between">
				<dt class="text-stone-500">Outstanding</dt>
				<dd class="font-semibold text-barn-800 tabular-nums">
					{formatCents(Math.max(0, s.grossCents + s.addonCents - s.paidCents))}
				</dd>
			</div>
		</dl>
		{#if s.pendingAddons}
			<a href="/addons" class="alert-info mt-4 block">
				{s.pendingAddons} online add-on pledge{s.pendingAddons === 1 ? '' : 's'} waiting for review →
			</a>
		{/if}
	</section>
</div>

<section class="card mt-6 p-5">
	<h2 class="mb-3 font-display text-lg font-semibold">Recent activity</h2>
	{#if data.activity.length === 0}
		<p class="text-sm text-stone-500">
			Nothing yet. Sales, add-ons and payments will show up here.
		</p>
	{:else}
		<ul class="divide-y divide-stone-100 text-sm">
			{#each data.activity as a (a.id)}
				<li class="flex items-center justify-between gap-4 py-2">
					<span>{describe(a)}</span>
					<span class="shrink-0 text-xs text-stone-400">
						{a.user ?? 'Online'} · {formatDateTime(a.createdAt)}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</section>
