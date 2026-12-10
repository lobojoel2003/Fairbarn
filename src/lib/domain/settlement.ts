/**
 * Settling the books: lot prices, exhibitor statements and buyer invoices.
 */
import { applyBps, splitEvenly, sumCents } from './money';

export type PriceBasis = 'per_lb' | 'per_head';

/**
 * Gross sale price of a lot in cents. Per-pound bids are multiplied by the sale weight and
 * rounded to the cent; per-head bids are the price of the whole animal.
 */
export function lotGrossCents(basis: PriceBasis, bidCents: number, weight: number | null): number {
	if (!Number.isInteger(bidCents) || bidCents < 0) throw new Error('bid must be whole cents');
	if (basis === 'per_head') return bidCents;
	if (weight === null || !(weight > 0)) throw new Error('a per-pound sale needs a weight');
	return Math.round(bidCents * weight);
}

/** Divide a lot's gross price among its buyers; the first buyer absorbs any odd cent. */
export function buyerShares(grossCents: number, buyerIds: readonly number[]) {
	const unique = [...new Set(buyerIds)];
	if (unique.length === 0) throw new Error('a sold lot needs at least one buyer');
	const parts = splitEvenly(grossCents, unique.length);
	return unique.map((buyerId, i) => ({ buyerId, shareCents: parts[i] }));
}

export interface StatementLotInput {
	lotNumber: number;
	saleCents: number;
	addonCents: readonly number[];
}

export interface StatementLine {
	lotNumber: number;
	saleCents: number;
	addonsCents: number;
	grossCents: number;
	commissionSaleCents: number;
	commissionAddonsCents: number;
	commissionCents: number;
	netCents: number;
}

export interface StatementTotals {
	lines: StatementLine[];
	saleCents: number;
	addonsCents: number;
	grossCents: number;
	commissionCents: number;
	netCents: number;
}

/**
 * Exhibitor statement: sale price plus add-ons, less commission, equals the check.
 * Commission is figured per lot so each line on the statement adds up on its own.
 */
export function computeStatement(
	lots: readonly StatementLotInput[],
	rates: { commissionBps: number; addonCommissionBps: number }
): StatementTotals {
	const lines: StatementLine[] = lots.map((lot) => {
		const addonsCents = sumCents(lot.addonCents);
		const commissionSaleCents = applyBps(lot.saleCents, rates.commissionBps);
		const commissionAddonsCents = applyBps(addonsCents, rates.addonCommissionBps);
		const commissionCents = commissionSaleCents + commissionAddonsCents;
		const grossCents = lot.saleCents + addonsCents;
		return {
			lotNumber: lot.lotNumber,
			saleCents: lot.saleCents,
			addonsCents,
			grossCents,
			commissionSaleCents,
			commissionAddonsCents,
			commissionCents,
			netCents: grossCents - commissionCents
		};
	});
	return {
		lines,
		saleCents: sumCents(lines.map((l) => l.saleCents)),
		addonsCents: sumCents(lines.map((l) => l.addonsCents)),
		grossCents: sumCents(lines.map((l) => l.grossCents)),
		commissionCents: sumCents(lines.map((l) => l.commissionCents)),
		netCents: sumCents(lines.map((l) => l.netCents))
	};
}

export interface InvoiceTotals {
	purchasesCents: number;
	addonsCents: number;
	totalCents: number;
	paidCents: number;
	balanceCents: number;
	status: 'paid' | 'partial' | 'unpaid' | 'credit' | 'empty';
}

/** Buyer invoice: their share of lots bought plus add-ons they gave, less payments received. */
export function computeInvoice(input: {
	purchaseShares: readonly number[];
	addons: readonly number[];
	payments: readonly number[];
}): InvoiceTotals {
	const purchasesCents = sumCents(input.purchaseShares);
	const addonsCents = sumCents(input.addons);
	const totalCents = purchasesCents + addonsCents;
	const paidCents = sumCents(input.payments);
	const balanceCents = totalCents - paidCents;
	let status: InvoiceTotals['status'];
	if (totalCents === 0 && paidCents === 0) status = 'empty';
	else if (balanceCents < 0) status = 'credit';
	else if (balanceCents === 0) status = 'paid';
	else if (paidCents > 0) status = 'partial';
	else status = 'unpaid';
	return { purchasesCents, addonsCents, totalCents, paidCents, balanceCents, status };
}

/** Invoice number that stays stable for a buyer within a fair year: 2026-0042. */
export function invoiceNumber(year: number, buyerId: number): string {
	return `${year}-${String(buyerId).padStart(4, '0')}`;
}
