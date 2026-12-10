import { describe, expect, it } from 'vitest';
import {
	evaluateWeighIn,
	findClassForWeight,
	formatRange,
	formatWeight,
	roundToStep,
	speciesLimits,
	type WeightClass
} from './weights';

const swine: WeightClass[] = [
	{ id: 1, name: 'Light', minWeight: 230, maxWeight: 254, sortOrder: 1 },
	{ id: 2, name: 'Medium', minWeight: 255, maxWeight: 270, sortOrder: 2 },
	{ id: 3, name: 'Heavy', minWeight: 275, maxWeight: 290, sortOrder: 3 }
];

describe('class limits', () => {
	it('finds the class containing a weight, inclusive of bounds', () => {
		expect(findClassForWeight(swine, 230)?.id).toBe(1);
		expect(findClassForWeight(swine, 254)?.id).toBe(1);
		expect(findClassForWeight(swine, 255)?.id).toBe(2);
		expect(findClassForWeight(swine, 290)?.id).toBe(3);
		expect(findClassForWeight(swine, 272)).toBeNull();
	});
	it('computes overall species limits', () => {
		expect(speciesLimits(swine)).toEqual({ min: 230, max: 290 });
		expect(
			speciesLimits([{ id: 9, name: 'Open', minWeight: 100, maxWeight: null, sortOrder: 0 }])
		).toEqual({ min: 100, max: null });
	});
	it('describes ranges', () => {
		expect(formatRange(swine[0])).toBe('230–254 lb');
		expect(formatRange({ minWeight: 5, maxWeight: null })).toBe('5 lb and up');
		expect(formatRange({ minWeight: null, maxWeight: null })).toBe('no weight limit');
	});
});

describe('evaluateWeighIn', () => {
	it('assigns a class by weight', () => {
		const r = evaluateWeighIn({ weight: 262, assignedClassId: null, speciesClasses: swine });
		expect(r).toMatchObject({ inLimits: true, classId: 2, moved: false });
	});

	it('moves an animal that weighed into a different class', () => {
		const r = evaluateWeighIn({ weight: 280, assignedClassId: 1, speciesClasses: swine });
		expect(r).toMatchObject({ inLimits: true, classId: 3, moved: true });
		expect(r.message).toContain('Moved from Light to Heavy');
	});

	it('flags animals under the minimum with how far under', () => {
		const r = evaluateWeighIn({ weight: 228.4, assignedClassId: 1, speciesClasses: swine });
		expect(r.inLimits).toBe(false);
		if (!r.inLimits) {
			expect(r.reason).toBe('under');
			expect(r.message).toBe('Under the 230 lb minimum by 1.6 lb.');
			expect(r.classId).toBe(1);
		}
	});

	it('flags animals over the maximum', () => {
		const r = evaluateWeighIn({ weight: 301, assignedClassId: null, speciesClasses: swine });
		expect(r).toMatchObject({ inLimits: false, reason: 'over' });
		expect(r.message).toBe('Over the 290 lb maximum by 11 lb.');
	});

	it('flags weights that fall in a gap between classes', () => {
		const r = evaluateWeighIn({ weight: 272, assignedClassId: null, speciesClasses: swine });
		expect(r).toMatchObject({ inLimits: false, reason: 'gap' });
	});

	it('accepts any weight for a class without limits', () => {
		const classes = [
			...swine,
			{ id: 7, name: 'Breeding Gilt', minWeight: null, maxWeight: null, sortOrder: 9 }
		];
		const r = evaluateWeighIn({ weight: 400, assignedClassId: 7, speciesClasses: classes });
		expect(r).toMatchObject({ inLimits: true, classId: 7 });
	});

	it('accepts any weight when a species has no weight classes', () => {
		const r = evaluateWeighIn({ weight: 5.2, assignedClassId: null, speciesClasses: [] });
		expect(r.inLimits).toBe(true);
	});

	it('rejects zero, negative and non-numeric weights', () => {
		expect(
			evaluateWeighIn({ weight: 0, assignedClassId: null, speciesClasses: swine })
		).toMatchObject({
			inLimits: false,
			reason: 'invalid'
		});
		expect(
			evaluateWeighIn({ weight: Number.NaN, assignedClassId: null, speciesClasses: swine }).inLimits
		).toBe(false);
	});
});

describe('formatting and rounding', () => {
	it('formats weights', () => {
		expect(formatWeight(1285)).toBe('1,285 lb');
		expect(formatWeight(5.25)).toBe('5.3 lb');
		expect(formatWeight(null)).toBe('—');
	});
	it('rounds to the scale step', () => {
		expect(roundToStep(1285.4, 1)).toBe(1285);
		expect(roundToStep(5.26, 0.1)).toBe(5.3);
		expect(roundToStep(7.5, 0.5)).toBe(7.5);
		expect(roundToStep(12, 0)).toBe(12);
	});
});
