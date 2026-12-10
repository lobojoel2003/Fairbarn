import { describe, expect, it } from 'vitest';
import { buildSaleOrder, moveItem, type OrderContext, type SaleCandidate } from './sale-order';

const ctx = (maxLotsPerExhibitor = 0): OrderContext => ({
	// steers (10) sell before swine (20)
	speciesOrder: new Map([
		[10, 1],
		[20, 2]
	]),
	classOrder: new Map([
		[100, 1],
		[101, 2],
		[200, 1]
	]),
	maxLotsPerExhibitor
});

let nextId = 1;
const animal = (over: Partial<SaleCandidate>): SaleCandidate => ({
	animalId: nextId++,
	exhibitorId: nextId,
	speciesId: 20,
	classId: 200,
	earTag: `T${nextId}`,
	status: 'weighed',
	placing: null,
	champion: null,
	...over
});

describe('buildSaleOrder', () => {
	it('sells grand champions, then reserves, then everyone else by species, class and placing', () => {
		const swineGrand = animal({ speciesId: 20, classId: 200, placing: 1, champion: 'grand' });
		const steerGrand = animal({ speciesId: 10, classId: 101, placing: 1, champion: 'grand' });
		const steerReserve = animal({ speciesId: 10, classId: 100, placing: 1, champion: 'reserve' });
		const steerClass1Second = animal({ speciesId: 10, classId: 100, placing: 2 });
		const steerClass2Third = animal({ speciesId: 10, classId: 101, placing: 3 });
		const swineSecond = animal({ speciesId: 20, classId: 200, placing: 2 });
		const swineUnplaced = animal({ speciesId: 20, classId: 200, placing: null });

		const { ordered, excluded } = buildSaleOrder(
			[
				swineUnplaced,
				swineSecond,
				steerClass2Third,
				steerClass1Second,
				steerReserve,
				steerGrand,
				swineGrand
			],
			ctx()
		);
		expect(excluded).toEqual([]);
		expect(ordered.map((a) => a.animalId)).toEqual([
			steerGrand.animalId,
			swineGrand.animalId,
			steerReserve.animalId,
			steerClass1Second.animalId,
			steerClass2Third.animalId,
			swineSecond.animalId,
			swineUnplaced.animalId
		]);
	});

	it('leaves out animals that did not make the sale, with a reason', () => {
		const ok = animal({ placing: 1 });
		const notWeighed = animal({ status: 'entered' });
		const light = animal({ status: 'out_of_limits' });
		const scratched = animal({ status: 'scratched' });
		const dq = animal({ status: 'disqualified' });
		const { ordered, excluded } = buildSaleOrder([ok, notWeighed, light, scratched, dq], ctx());
		expect(ordered).toEqual([ok]);
		expect(excluded.map((e) => e.reason)).toEqual([
			'not_weighed',
			'out_of_limits',
			'scratched',
			'disqualified'
		]);
	});

	it('keeps each exhibitor’s best animals under a sale limit', () => {
		const exhibitorId = 999;
		const champSwine = animal({ exhibitorId, speciesId: 20, placing: 1, champion: 'reserve' });
		const thirdSteer = animal({ exhibitorId, speciesId: 10, classId: 100, placing: 3 });
		const other = animal({ exhibitorId: 1000, placing: 4 });
		const { ordered, excluded } = buildSaleOrder([thirdSteer, champSwine, other], ctx(1));
		expect(ordered.map((a) => a.animalId)).toEqual([champSwine.animalId, other.animalId]);
		expect(excluded).toEqual([{ candidate: thirdSteer, reason: 'sale_limit' }]);
	});

	it('counts lots an exhibitor already sold against the limit', () => {
		const a = animal({ exhibitorId: 501, placing: 1 });
		const b = animal({ exhibitorId: 501, placing: 2 });
		const c = animal({ exhibitorId: 502, placing: 3 });
		const { ordered, excluded } = buildSaleOrder([a, b, c], {
			...ctx(2),
			alreadySold: new Map([[501, 1]])
		});
		expect(ordered.map((x) => x.animalId)).toEqual([a.animalId, c.animalId]);
		expect(excluded.map((e) => e.candidate.animalId)).toEqual([b.animalId]);
	});

	it('breaks ties by ear tag in natural order', () => {
		const a = animal({ earTag: 'A10', placing: null });
		const b = animal({ earTag: 'A9', placing: null });
		expect(buildSaleOrder([a, b], ctx()).ordered.map((x) => x.earTag)).toEqual(['A9', 'A10']);
	});
});

describe('moveItem', () => {
	it('moves an item and clamps the target', () => {
		expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
		expect(moveItem(['a', 'b', 'c'], 2, -5)).toEqual(['c', 'a', 'b']);
		expect(moveItem(['a', 'b'], 7, 0)).toEqual(['a', 'b']);
	});
});
