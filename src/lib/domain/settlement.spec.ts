import { describe, expect, it } from 'vitest';
import {
	buyerShares,
	computeInvoice,
	computeStatement,
	invoiceNumber,
	lotGrossCents
} from './settlement';

describe('lotGrossCents', () => {
	it('multiplies a per-pound bid by the sale weight', () => {
		// $4.25/lb x 1,285 lb = $5,461.25
		expect(lotGrossCents('per_lb', 425, 1285)).toBe(546125);
	});
	it('rounds fractional cents from fractional weights', () => {
		// $12.00/lb x 5.25 lb = $63.00 ; $3.33/lb x 2.5 = $8.325 -> $8.33
		expect(lotGrossCents('per_lb', 1200, 5.25)).toBe(6300);
		expect(lotGrossCents('per_lb', 333, 2.5)).toBe(833);
	});
	it('uses the bid as-is per head', () => {
		expect(lotGrossCents('per_head', 250000, null)).toBe(250000);
	});
	it('refuses per-pound sales without a weight and non-integer bids', () => {
		expect(() => lotGrossCents('per_lb', 425, null)).toThrow();
		expect(() => lotGrossCents('per_lb', 4.25, 100)).toThrow();
	});
});

describe('buyerShares', () => {
	it('splits among buyer groups without losing a cent', () => {
		expect(buyerShares(100001, [7, 8, 9])).toEqual([
			{ buyerId: 7, shareCents: 33334 },
			{ buyerId: 8, shareCents: 33334 },
			{ buyerId: 9, shareCents: 33333 }
		]);
	});
	it('ignores a buyer listed twice and requires one buyer', () => {
		expect(buyerShares(500, [4, 4])).toEqual([{ buyerId: 4, shareCents: 500 }]);
		expect(() => buyerShares(500, [])).toThrow();
	});
});

describe('computeStatement', () => {
	it('nets sale and add-ons less commission per lot', () => {
		const s = computeStatement(
			[
				{ lotNumber: 3, saleCents: 546125, addonCents: [5000, 10000] },
				{ lotNumber: 41, saleCents: 90000, addonCents: [] }
			],
			{ commissionBps: 500, addonCommissionBps: 300 }
		);
		expect(s.lines[0]).toEqual({
			lotNumber: 3,
			saleCents: 546125,
			addonsCents: 15000,
			grossCents: 561125,
			commissionSaleCents: 27306, // 5% of 5,461.25 = 273.0625
			commissionAddonsCents: 450, // 3% of 150
			commissionCents: 27756,
			netCents: 533369
		});
		expect(s.netCents).toBe(533369 + 85500);
		expect(s.grossCents - s.commissionCents).toBe(s.netCents);
	});
	it('handles a zero commission fair', () => {
		const s = computeStatement([{ lotNumber: 1, saleCents: 1000, addonCents: [250] }], {
			commissionBps: 0,
			addonCommissionBps: 0
		});
		expect(s.netCents).toBe(1250);
	});
});

describe('computeInvoice', () => {
	it('totals purchases and add-ons less payments', () => {
		expect(
			computeInvoice({ purchaseShares: [546125], addons: [5000], payments: [100000] })
		).toEqual({
			purchasesCents: 546125,
			addonsCents: 5000,
			totalCents: 551125,
			paidCents: 100000,
			balanceCents: 451125,
			status: 'partial'
		});
	});
	it('reports paid, unpaid, credit and empty invoices', () => {
		expect(computeInvoice({ purchaseShares: [100], addons: [], payments: [100] }).status).toBe(
			'paid'
		);
		expect(computeInvoice({ purchaseShares: [100], addons: [], payments: [] }).status).toBe(
			'unpaid'
		);
		expect(computeInvoice({ purchaseShares: [100], addons: [], payments: [150] }).status).toBe(
			'credit'
		);
		expect(computeInvoice({ purchaseShares: [], addons: [], payments: [] }).status).toBe('empty');
	});
	it('numbers invoices by year and buyer', () => {
		expect(invoiceNumber(2026, 42)).toBe('2026-0042');
	});
});
