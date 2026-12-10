/**
 * Weigh-in rules: which class an animal belongs in and whether it made weight.
 */

export interface WeightClass {
	id: number;
	name: string;
	minWeight: number | null;
	maxWeight: number | null;
	sortOrder: number;
}

export type WeighResult =
	| {
			inLimits: true;
			classId: number | null;
			className: string | null;
			moved: boolean;
			message: string;
	  }
	| {
			inLimits: false;
			classId: number | null;
			className: string | null;
			moved: false;
			reason: 'under' | 'over' | 'gap' | 'invalid';
			message: string;
	  };

export function hasLimits(c: Pick<WeightClass, 'minWeight' | 'maxWeight'>): boolean {
	return c.minWeight !== null || c.maxWeight !== null;
}

export function fitsClass(
	c: Pick<WeightClass, 'minWeight' | 'maxWeight'>,
	weight: number
): boolean {
	if (c.minWeight !== null && weight < c.minWeight) return false;
	if (c.maxWeight !== null && weight > c.maxWeight) return false;
	return true;
}

/** Overall min/max across a species' weight classes; null means unbounded on that side. */
export function speciesLimits(classes: readonly WeightClass[]): {
	min: number | null;
	max: number | null;
} {
	const limited = classes.filter(hasLimits);
	if (limited.length === 0) return { min: null, max: null };
	const mins = limited.map((c) => c.minWeight);
	const maxes = limited.map((c) => c.maxWeight);
	return {
		min: mins.includes(null) ? null : Math.min(...(mins as number[])),
		max: maxes.includes(null) ? null : Math.max(...(maxes as number[]))
	};
}

const bySort = (a: WeightClass, b: WeightClass) => a.sortOrder - b.sortOrder || a.id - b.id;

/** Lowest-sorted weight class whose limits contain the weight. */
export function findClassForWeight(
	classes: readonly WeightClass[],
	weight: number
): WeightClass | null {
	return [...classes].sort(bySort).find((c) => hasLimits(c) && fitsClass(c, weight)) ?? null;
}

export function formatWeight(weight: number | null | undefined, unit = 'lb'): string {
	if (weight === null || weight === undefined || Number.isNaN(weight)) return '—';
	const rounded = Math.round(weight * 10) / 10;
	return `${rounded.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${unit}`;
}

export function formatRange(c: Pick<WeightClass, 'minWeight' | 'maxWeight'>): string {
	if (c.minWeight !== null && c.maxWeight !== null) return `${c.minWeight}–${c.maxWeight} lb`;
	if (c.minWeight !== null) return `${c.minWeight} lb and up`;
	if (c.maxWeight !== null) return `up to ${c.maxWeight} lb`;
	return 'no weight limit';
}

/** Round a scale reading to the species' resolution (1 lb, 0.1 lb...). */
export function roundToStep(weight: number, step: number): number {
	if (!(step > 0)) return weight;
	const decimals = Math.max(0, Math.ceil(-Math.log10(step)));
	return Number((Math.round(weight / step) * step).toFixed(decimals));
}

/**
 * Decide the outcome of a weigh-in.
 *
 * - A class without limits (breeding, showmanship) always accepts the animal.
 * - Otherwise the animal goes to the first weight class that fits; it may move from the
 *   class it was entered in.
 * - If no class fits it is out of limits, with a reason the scale volunteer can read aloud.
 */
export function evaluateWeighIn(input: {
	weight: number;
	assignedClassId: number | null;
	speciesClasses: readonly WeightClass[];
}): WeighResult {
	const { weight, assignedClassId, speciesClasses } = input;
	const assigned = speciesClasses.find((c) => c.id === assignedClassId) ?? null;

	if (!Number.isFinite(weight) || weight <= 0) {
		return {
			inLimits: false,
			classId: assigned?.id ?? null,
			className: assigned?.name ?? null,
			moved: false,
			reason: 'invalid',
			message: 'Enter a weight greater than zero.'
		};
	}

	if (assigned && !hasLimits(assigned)) {
		return {
			inLimits: true,
			classId: assigned.id,
			className: assigned.name,
			moved: false,
			message: `${assigned.name} has no weight limit.`
		};
	}

	const limited = speciesClasses.filter(hasLimits);
	if (limited.length === 0) {
		return {
			inLimits: true,
			classId: assigned?.id ?? null,
			className: assigned?.name ?? null,
			moved: false,
			message: 'No weight limits for this species.'
		};
	}

	const fit = findClassForWeight(limited, weight);
	if (fit) {
		const moved = assigned !== null && assigned.id !== fit.id;
		return {
			inLimits: true,
			classId: fit.id,
			className: fit.name,
			moved,
			message: moved
				? `Made weight. Moved from ${assigned.name} to ${fit.name} (${formatRange(fit)}).`
				: `Made weight for ${fit.name} (${formatRange(fit)}).`
		};
	}

	const { min, max } = speciesLimits(limited);
	let reason: 'under' | 'over' | 'gap' = 'gap';
	let message = `${formatWeight(weight)} falls between weight classes.`;
	if (min !== null && weight < min) {
		reason = 'under';
		message = `Under the ${formatWeight(min)} minimum by ${formatWeight(min - weight)}.`;
	} else if (max !== null && weight > max) {
		reason = 'over';
		message = `Over the ${formatWeight(max)} maximum by ${formatWeight(weight - max)}.`;
	}
	return {
		inLimits: false,
		classId: assigned?.id ?? null,
		className: assigned?.name ?? null,
		moved: false,
		reason,
		message
	};
}
