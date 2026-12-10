import { requireUser } from '#lib/server/auth.ts';
import { invoicesFrom, loadLedger } from '#lib/server/books.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const ledger = await loadLedger(fair.id);
	const sold = ledger.lots.filter((l) => l.status === 'sold');

	const bySpecies = new Map<
		string,
		{
			species: string;
			lots: number;
			sold: number;
			gross: number;
			addons: number;
			lbs: number;
			perLbGross: number;
			high: number;
		}
	>();
	for (const l of ledger.lots) {
		const s = bySpecies.get(l.species) ?? {
			species: l.species,
			lots: 0,
			sold: 0,
			gross: 0,
			addons: 0,
			lbs: 0,
			perLbGross: 0,
			high: 0
		};
		s.lots++;
		s.addons += l.addons.reduce((a, x) => a + x.amountCents, 0);
		if (l.status === 'sold') {
			s.sold++;
			s.gross += l.grossCents ?? 0;
			s.high = Math.max(s.high, l.grossCents ?? 0);
			if (l.priceBasis === 'per_lb' && l.saleWeight) {
				s.lbs += l.saleWeight;
				s.perLbGross += l.grossCents ?? 0;
			}
		}
		bySpecies.set(l.species, s);
	}

	const top = [...sold]
		.sort((a, b) => (b.grossCents ?? 0) - (a.grossCents ?? 0))
		.slice(0, 10)
		.map((l) => ({
			lotNumber: l.lotNumber,
			exhibitor: `${l.exhibitor.firstName} ${l.exhibitor.lastName}`,
			species: l.species,
			champion: l.animal.champion,
			placing: l.animal.placing,
			grossCents: l.grossCents ?? 0,
			buyers: l.buyers.map((b) => b.buyer.company || b.buyer.name).join(', ')
		}));

	const invoices = invoicesFrom(ledger);
	const topBuyers = [...invoices]
		.sort((a, b) => b.totals.totalCents - a.totals.totalCents)
		.slice(0, 10)
		.map((i) => ({
			id: i.buyer.id,
			name: i.buyer.company || i.buyer.name,
			lots: i.purchases.length,
			addons: i.addons.length,
			total: i.totals.totalCents
		}));

	return {
		species: [...bySpecies.values()],
		top,
		topBuyers,
		collection: {
			invoiced: invoices.reduce((a, i) => a + i.totals.totalCents, 0),
			paid: invoices.reduce((a, i) => a + i.totals.paidCents, 0),
			unpaidInvoices: invoices.filter((i) => i.totals.balanceCents > 0).length
		}
	};
};
