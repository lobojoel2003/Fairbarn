<script lang="ts">
	import { page } from '$app/state';
	import {
		Award,
		ChartColumn,
		ClipboardList,
		FileText,
		Gavel,
		HandCoins,
		LayoutDashboard,
		ListOrdered,
		LogOut,
		Menu,
		Monitor,
		Receipt,
		Scale,
		Settings,
		Shield,
		Tag,
		Upload,
		Users,
		X
	} from '@lucide/svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { can, roleLabels, type Area } from '#lib/domain/permissions.ts';
	import { syncState } from '#lib/client/offline.svelte.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	let open = $state(false);

	type Item = { href: string; label: string; icon: typeof Scale; area: Area; badge?: number };
	const sections: { title: string; items: Item[] }[] = $derived([
		{
			title: 'Show',
			items: [
				{ href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, area: 'entries' },
				{ href: '/exhibitors', label: 'Exhibitors', icon: Users, area: 'entries' },
				{ href: '/animals', label: 'Animals', icon: Tag, area: 'entries' },
				{ href: '/classes', label: 'Species & classes', icon: ClipboardList, area: 'entries' },
				{ href: '/import', label: 'Import entries', icon: Upload, area: 'entries' }
			]
		},
		{
			title: 'Fair week',
			items: [
				{ href: '/scale', label: 'Weigh-in station', icon: Scale, area: 'scale' },
				{ href: '/ring', label: 'Ring clerk', icon: Award, area: 'ring' },
				{ href: '/sale-order', label: 'Sale order', icon: ListOrdered, area: 'money' },
				{ href: '/sale', label: 'Sale clerk', icon: Gavel, area: 'sale' }
			]
		},
		{
			title: 'Books',
			items: [
				{ href: '/buyers', label: 'Buyers & invoices', icon: Receipt, area: 'money' },
				{
					href: '/addons',
					label: 'Add-ons',
					icon: HandCoins,
					area: 'money',
					badge: data.pendingAddons
				},
				{ href: '/statements', label: 'Statements & checks', icon: FileText, area: 'money' },
				{ href: '/reports', label: 'Reports', icon: ChartColumn, area: 'money' }
			]
		},
		{
			title: 'Admin',
			items: [
				{ href: '/settings', label: 'Fair settings', icon: Settings, area: 'admin' },
				{ href: '/users', label: 'Users', icon: Shield, area: 'admin' }
			]
		}
	]);

	const visible = $derived(
		sections
			.map((s) => ({ ...s, items: s.items.filter((i) => can(data.user.role, i.area)) }))
			.filter((s) => s.items.length)
	);

	const active = (href: string) =>
		page.url.pathname === href || page.url.pathname.startsWith(href + '/');

	function confirmLogout(e: SubmitEvent) {
		if (
			syncState.pending > 0 &&
			!confirm(
				`${syncState.pending} record(s) on this device have not uploaded yet. Sign out anyway? They stay saved on this device.`
			)
		) {
			e.preventDefault();
			return;
		}
		// Drop cached pages so the next person on this device starts clean.
		if ('caches' in window) void caches.delete('fairbarn-pages');
	}

	$effect(() => {
		void page.url.pathname;
		open = false;
	});
</script>

{#snippet nav()}
	<nav class="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-3">
		{#each visible as section (section.title)}
			<div>
				<p class="px-3 pb-1 text-[11px] font-semibold tracking-widest text-barn-200/70 uppercase">
					{section.title}
				</p>
				<ul class="space-y-0.5">
					{#each section.items as item (item.href)}
						<li>
							<a
								href={item.href}
								class="flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium transition {active(
									item.href
								)
									? 'bg-white/15 text-white'
									: 'text-barn-100 hover:bg-white/10 hover:text-white'}"
								aria-current={active(item.href) ? 'page' : undefined}
							>
								<item.icon size={17} />
								<span class="flex-1">{item.label}</span>
								{#if item.badge}
									<span class="rounded-full bg-hay-400 px-1.5 text-xs font-bold text-barn-950">
										{item.badge}
									</span>
								{/if}
							</a>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
		<div>
			<p class="px-3 pb-1 text-[11px] font-semibold tracking-widest text-barn-200/70 uppercase">
				Public
			</p>
			<a
				href="/board"
				target="_blank"
				class="flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium text-barn-100 hover:bg-white/10 hover:text-white"
			>
				<Monitor size={17} /> Sale board ↗
			</a>
			<a
				href="/addon"
				target="_blank"
				class="flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium text-barn-100 hover:bg-white/10 hover:text-white"
			>
				<HandCoins size={17} /> Add-on page ↗
			</a>
		</div>
	</nav>
	<div class="border-t border-white/10 p-3">
		<div class="mb-2 px-3">
			<p class="truncate text-sm font-semibold text-white">{data.user.name}</p>
			<p class="text-xs text-barn-200">{roleLabels[data.user.role]}</p>
		</div>
		<form method="POST" action="/logout" onsubmit={confirmLogout}>
			<button
				class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-barn-100 hover:bg-white/10 hover:text-white"
			>
				<LogOut size={17} /> Sign out
			</button>
		</form>
		<p
			class="mt-2 px-3 text-[11px] text-barn-200/60"
			title="Build {data.build.number} · {data.build.sha}"
		>
			Fairbarn v{data.build.version} · build {data.build.number}
		</p>
	</div>
{/snippet}

<div class="min-h-screen lg:pl-64">
	<aside class="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-barn-900 lg:flex">
		<a href="/dashboard" class="flex items-center gap-3 px-6 py-4">
			<span class="rounded-lg bg-barn-50 p-1"><Logo size={30} /></span>
			<span>
				<span class="block font-display text-lg leading-tight font-semibold text-white">
					Fairbarn
				</span>
				<span class="block text-xs text-barn-200">{data.fair?.name} {data.fair?.year}</span>
			</span>
		</a>
		{@render nav()}
	</aside>

	<header
		class="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden"
	>
		<button class="btn btn-ghost -ml-2 px-2" onclick={() => (open = true)} aria-label="Open menu">
			<Menu size={22} />
		</button>
		<Logo size={26} />
		<span class="font-display font-semibold">{data.fair?.name ?? 'Fairbarn'}</span>
	</header>

	{#if open}
		<div class="fixed inset-0 z-40 lg:hidden">
			<button
				class="absolute inset-0 bg-black/40"
				aria-label="Close menu"
				onclick={() => (open = false)}
			></button>
			<aside class="absolute inset-y-0 left-0 flex w-72 flex-col bg-barn-900 shadow-xl">
				<div class="flex items-center justify-between px-5 py-4">
					<span class="font-display text-lg font-semibold text-white">Fairbarn</span>
					<button class="text-barn-100" onclick={() => (open = false)} aria-label="Close menu">
						<X size={22} />
					</button>
				</div>
				{@render nav()}
			</aside>
		</div>
	{/if}

	<main class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
		{@render children()}
	</main>
</div>
