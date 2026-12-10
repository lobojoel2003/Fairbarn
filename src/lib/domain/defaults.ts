/** Starter species and weight classes offered at first-run setup. Fairs edit these freely. */
export const DEFAULT_SPECIES: {
	name: string;
	priceBasis: 'per_lb' | 'per_head';
	weightStep: number;
	classes: { name: string; minWeight: number | null; maxWeight: number | null }[];
}[] = [
	{
		name: 'Market Steer',
		priceBasis: 'per_lb',
		weightStep: 1,
		classes: [
			{ name: 'Light', minWeight: 1050, maxWeight: 1199 },
			{ name: 'Medium', minWeight: 1200, maxWeight: 1299 },
			{ name: 'Heavy', minWeight: 1300, maxWeight: 1450 }
		]
	},
	{
		name: 'Market Swine',
		priceBasis: 'per_lb',
		weightStep: 1,
		classes: [
			{ name: 'Light', minWeight: 230, maxWeight: 254 },
			{ name: 'Medium', minWeight: 255, maxWeight: 270 },
			{ name: 'Heavy', minWeight: 271, maxWeight: 290 }
		]
	},
	{
		name: 'Market Lamb',
		priceBasis: 'per_lb',
		weightStep: 1,
		classes: [
			{ name: 'Light', minWeight: 105, maxWeight: 124 },
			{ name: 'Medium', minWeight: 125, maxWeight: 139 },
			{ name: 'Heavy', minWeight: 140, maxWeight: 160 }
		]
	},
	{
		name: 'Market Goat',
		priceBasis: 'per_lb',
		weightStep: 1,
		classes: [
			{ name: 'Light', minWeight: 60, maxWeight: 74 },
			{ name: 'Medium', minWeight: 75, maxWeight: 89 },
			{ name: 'Heavy', minWeight: 90, maxWeight: 115 }
		]
	},
	{
		name: 'Meat Rabbit Pen',
		priceBasis: 'per_head',
		weightStep: 0.1,
		classes: [{ name: 'Pen of Three', minWeight: 10.5, maxWeight: 16.5 }]
	},
	{
		name: 'Broiler Pen',
		priceBasis: 'per_head',
		weightStep: 0.1,
		classes: [{ name: 'Pen of Three', minWeight: 12, maxWeight: 24 }]
	}
];
