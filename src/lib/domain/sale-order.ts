/**
 * Building the youth auction sale order.
 *
 * Grand champions sell first, then reserve champions (each in species order), then every
 * other eligible animal by species, class and placing. When the fair limits how many
 * animals one exhibitor may sell, each exhibitor keeps their best-ranked animals.
 */

export type AnimalStatus = 'entered' | 'weighed' | 'out_of_limits' | 'scratched' | 'disqualified';

export interface SaleCandidate {
	animalId: number;
	exhibitorId: number;
	speciesId: number;
	classId: number | null;
	earTag: string;
	status: AnimalStatus;
	placing: number | null;
	champion: 'grand' | 'reserve' | null;
}

export interface OrderContext {
	speciesOrder: ReadonlyMap<number, number>;
	classOrder: ReadonlyMap<number, number>;
	/** 0 means no limit. */
	maxLotsPerExhibitor: number;
	/** Lots each exhibitor has already sold; they count against the limit. */
	alreadySold?: ReadonlyMap<number, number>;
}

export type ExclusionReason =
	'not_weighed' | 'out_of_limits' | 'scratched' | 'disqualified' | 'sale_limit';

export interface SaleOrderResult {
	ordered: SaleCandidate[];
	excluded: { candidate: SaleCandidate; reason: ExclusionReason }[];
}

export const exclusionLabels: Record<ExclusionReason, string> = {
	not_weighed: 'Not weighed in',
	out_of_limits: 'Out of weight limits',
	scratched: 'Scratched',
	disqualified: 'Disqualified',
	sale_limit: 'Over the per-exhibitor sale limit'
};

function eligibility(c: SaleCandidate): ExclusionReason | null {
	switch (c.status) {
		case 'weighed':
			return null;
		case 'entered':
			return 'not_weighed';
		case 'out_of_limits':
			return 'out_of_limits';
		case 'scratched':
			return 'scratched';
		case 'disqualified':
			return 'disqualified';
	}
}

const championRank = (c: SaleCandidate) =>
	c.champion === 'grand' ? 0 : c.champion === 'reserve' ? 1 : 2;

const order = (map: ReadonlyMap<number, number>, id: number | null) =>
	id === null ? Number.MAX_SAFE_INTEGER : (map.get(id) ?? Number.MAX_SAFE_INTEGER - 1);

const placingRank = (c: SaleCandidate) => c.placing ?? Number.MAX_SAFE_INTEGER;

/** Comparator for sale position. */
export function compareForSale(ctx: OrderContext) {
	return (a: SaleCandidate, b: SaleCandidate): number =>
		championRank(a) - championRank(b) ||
		order(ctx.speciesOrder, a.speciesId) - order(ctx.speciesOrder, b.speciesId) ||
		order(ctx.classOrder, a.classId) - order(ctx.classOrder, b.classId) ||
		placingRank(a) - placingRank(b) ||
		a.earTag.localeCompare(b.earTag, 'en', { numeric: true }) ||
		a.animalId - b.animalId;
}

/**
 * Which of an exhibitor's animals is "better" when only some may sell: champions first,
 * then best placing, then species order.
 */
function compareForKeep(ctx: OrderContext) {
	return (a: SaleCandidate, b: SaleCandidate): number =>
		championRank(a) - championRank(b) ||
		placingRank(a) - placingRank(b) ||
		order(ctx.speciesOrder, a.speciesId) - order(ctx.speciesOrder, b.speciesId) ||
		a.animalId - b.animalId;
}

export function buildSaleOrder(
	candidates: readonly SaleCandidate[],
	ctx: OrderContext
): SaleOrderResult {
	const excluded: SaleOrderResult['excluded'] = [];
	const eligible: SaleCandidate[] = [];

	for (const c of candidates) {
		const reason = eligibility(c);
		if (reason) excluded.push({ candidate: c, reason });
		else eligible.push(c);
	}

	let selling = eligible;
	if (ctx.maxLotsPerExhibitor > 0) {
		const byExhibitor = new Map<number, SaleCandidate[]>();
		for (const c of eligible) {
			const list = byExhibitor.get(c.exhibitorId) ?? [];
			list.push(c);
			byExhibitor.set(c.exhibitorId, list);
		}
		selling = [];
		const keep = compareForKeep(ctx);
		for (const [exhibitorId, list] of byExhibitor) {
			list.sort(keep);
			const allowed = Math.max(
				0,
				ctx.maxLotsPerExhibitor - (ctx.alreadySold?.get(exhibitorId) ?? 0)
			);
			selling.push(...list.slice(0, allowed));
			for (const extra of list.slice(allowed)) {
				excluded.push({ candidate: extra, reason: 'sale_limit' });
			}
		}
	}

	return { ordered: [...selling].sort(compareForSale(ctx)), excluded };
}

/**
 * Move one lot up or down in an ordered list of ids, returning a new array.
 */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
	const copy = [...items];
	if (from < 0 || from >= copy.length) return copy;
	const target = Math.max(0, Math.min(copy.length - 1, to));
	const [item] = copy.splice(from, 1);
	copy.splice(target, 0, item);
	return copy;
}
