/**
 * Money is always carried as integer cents. Floating point never touches a total.
 */

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const usdWhole = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
	maximumFractionDigits: 0
});

/** 123456 -> "$1,234.56" */
export function formatCents(cents: number | null | undefined): string {
	if (cents === null || cents === undefined || Number.isNaN(cents)) return '—';
	return usd.format(cents / 100);
}

/** 123456 -> "$1,235" (for big board numbers). */
export function formatCentsWhole(cents: number | null | undefined): string {
	if (cents === null || cents === undefined || Number.isNaN(cents)) return '—';
	return usdWhole.format(cents / 100);
}

/**
 * Parse user input such as "$1,234.5", "4.25" or "1200" into cents.
 * Returns null for empty or invalid input. Rejects negatives and more than two decimals.
 */
export function parseDollars(input: string | number | null | undefined): number | null {
	if (input === null || input === undefined) return null;
	if (typeof input === 'number') {
		if (!Number.isFinite(input) || input < 0) return null;
		return Math.round(input * 100);
	}
	const cleaned = input.replace(/[$,\s]/g, '');
	if (cleaned === '') return null;
	if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(cleaned)) return null;
	const [whole, frac = ''] = cleaned.split('.');
	return Number(whole || '0') * 100 + Number((frac + '00').slice(0, 2));
}

/** Format cents as a plain decimal for form inputs: 425 -> "4.25". */
export function centsToInput(cents: number | null | undefined): string {
	if (cents === null || cents === undefined) return '';
	return (cents / 100).toFixed(2);
}

/**
 * Apply a rate in basis points (1 bp = 0.01%) to an amount, rounding half away from zero.
 * applyBps(10000, 500) === 500  (5% of $100.00)
 */
export function applyBps(cents: number, bps: number): number {
	const raw = (cents * bps) / 10000;
	return Math.sign(raw) * Math.round(Math.abs(raw));
}

/** "5%" / "7.5%" for display. */
export function formatBps(bps: number): string {
	const pct = bps / 100;
	return `${Number.isInteger(pct) ? pct : pct.toFixed(2).replace(/0+$/, '')}%`;
}

/** Parse "5", "5%" or "7.25" into basis points. */
export function parsePercentToBps(input: string): number | null {
	const cleaned = input.replace(/[%\s]/g, '');
	if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
	const bps = Math.round(Number(cleaned) * 100);
	return bps <= 10000 ? bps : null;
}

/**
 * Split an amount across n parties so the parts always add back to the total.
 * Leftover cents go to the first parties: splitEvenly(1000, 3) -> [334, 333, 333].
 */
export function splitEvenly(totalCents: number, parts: number): number[] {
	if (!Number.isInteger(parts) || parts < 1) throw new Error('parts must be a positive integer');
	const base = Math.floor(totalCents / parts);
	const remainder = totalCents - base * parts;
	return Array.from({ length: parts }, (_, i) => base + (i < remainder ? 1 : 0));
}

export function sumCents(values: Iterable<number | null | undefined>): number {
	let total = 0;
	for (const v of values) total += v ?? 0;
	return total;
}
