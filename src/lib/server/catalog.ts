import { loadLedger } from './books';

/** Public view of the sale: no addresses, phone numbers or emails. */
export async function publicCatalog(fairId: number) {
	const ledger = await loadLedger(fairId);
	return ledger.lots.map((l) => ({
		lotId: l.id,
		lotNumber: l.lotNumber,
		status: l.status,
		exhibitorName: `${l.exhibitor.firstName} ${l.exhibitor.lastName}`,
		club: l.exhibitor.club,
		species: l.species,
		className: l.className,
		placing: l.animal.placing,
		champion: l.animal.champion,
		weight: l.saleWeight ?? l.animal.weight,
		priceBasis: l.priceBasis,
		bidCents: l.status === 'sold' ? l.bidCents : null,
		grossCents: l.status === 'sold' ? l.grossCents : null,
		buyers: l.status === 'sold' ? l.buyers.map((b) => b.buyer.company || b.buyer.name) : [],
		addonCount: l.addons.length
	}));
}

export type CatalogLot = Awaited<ReturnType<typeof publicCatalog>>[number];
