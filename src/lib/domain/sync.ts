/**
 * Operations recorded offline on the scale and ring-clerk screens and replayed to the server.
 * Every op carries a client-generated UUID so a retried upload is applied only once.
 */

export interface WeighOp {
	kind: 'weigh';
	opId: string;
	/** Client clock, ISO 8601. */
	at: string;
	animalId: number;
	weight: number;
	device?: string;
}

export interface PlaceOp {
	kind: 'place';
	opId: string;
	at: string;
	classId: number;
	/** Animal ids from first place down. Animals in the class but not listed are unplaced. */
	order: number[];
}

export interface ChampionOp {
	kind: 'champion';
	opId: string;
	at: string;
	speciesId: number;
	grandAnimalId: number | null;
	reserveAnimalId: number | null;
}

export type SyncOp = WeighOp | PlaceOp | ChampionOp;

export interface SyncOpResult {
	opId: string;
	ok: boolean;
	/** Applied now, already applied earlier, or skipped because newer data exists. */
	outcome?: 'applied' | 'duplicate' | 'stale';
	error?: string;
	/** True when the failure was temporary and the device should send the op again. */
	retry?: boolean;
	/** Weigh-ins echo the server's verdict so the screen can correct itself. */
	weigh?: { inLimits: boolean; classId: number | null; message: string };
}

export const SYNC_BATCH_LIMIT = 200;
