/** Data shapes shared between server and browser. */

export interface BoardLot {
	lotId: number;
	lotNumber: number;
	status: 'pending' | 'sold' | 'no_sale';
	exhibitorName: string;
	club: string | null;
	clubType: string;
	species: string;
	className: string | null;
	breed: string | null;
	earTag: string;
	weight: number | null;
	placing: number | null;
	champion: 'grand' | 'reserve' | null;
	priceBasis: 'per_lb' | 'per_head';
	bidCents: number | null;
	grossCents: number | null;
	buyers: string[];
	addonCount: number;
	addonCents: number;
}

export interface BoardSnapshot {
	fair: { name: string; year: number };
	message: string | null;
	addonsOpen: boolean;
	current: (BoardLot & { currentBidCents: number | null; estimateCents: number | null }) | null;
	upNext: BoardLot[];
	recent: BoardLot[];
	totals: { lots: number; sold: number; grossCents: number; addonCents: number };
	updatedAt: string;
}

export interface SnapshotAnimal {
	id: number;
	earTag: string;
	tagKey: string;
	breed: string | null;
	speciesId: number;
	classId: number | null;
	status: 'entered' | 'weighed' | 'out_of_limits' | 'scratched' | 'disqualified';
	weight: number | null;
	weighedAt: string | null;
	placing: number | null;
	champion: 'grand' | 'reserve' | null;
	exhibitorNumber: number;
	exhibitorName: string;
	club: string | null;
}

/** Everything the scale and ring screens need to keep working with no signal. */
export interface ShowSnapshot {
	fairId: number;
	generatedAt: string;
	species: { id: number; name: string; weightStep: number; sortOrder: number }[];
	classes: {
		id: number;
		speciesId: number;
		name: string;
		minWeight: number | null;
		maxWeight: number | null;
		sortOrder: number;
	}[];
	animals: SnapshotAnimal[];
}
