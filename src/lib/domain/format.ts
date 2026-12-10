import { formatCents } from './money';
import type { PriceBasis } from './settlement';

/** 1 -> "1st", 22 -> "22nd", 13 -> "13th" */
export function ordinal(n: number): string {
	const mod100 = n % 100;
	if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
	switch (n % 10) {
		case 1:
			return `${n}st`;
		case 2:
			return `${n}nd`;
		case 3:
			return `${n}rd`;
		default:
			return `${n}th`;
	}
}

export type Ribbon = 'blue' | 'red' | 'white' | 'pink' | 'green' | 'none';

/** American placing ribbons. */
export function ribbonFor(placing: number | null | undefined): Ribbon {
	switch (placing) {
		case 1:
			return 'blue';
		case 2:
			return 'red';
		case 3:
			return 'white';
		case 4:
			return 'pink';
		case 5:
			return 'green';
		default:
			return 'none';
	}
}

export function championLabel(champion: 'grand' | 'reserve' | null | undefined): string | null {
	if (champion === 'grand') return 'Grand Champion';
	if (champion === 'reserve') return 'Reserve Champion';
	return null;
}

/** "$4.25/lb" or "$2,500.00" */
export function formatBid(basis: PriceBasis, cents: number | null | undefined): string {
	if (cents === null || cents === undefined) return '—';
	return basis === 'per_lb' ? `${formatCents(cents)}/lb` : formatCents(cents);
}

export function fullName(p: { firstName: string; lastName: string }): string {
	return `${p.firstName} ${p.lastName}`.trim();
}

export function buyerDisplay(b: { name: string; company: string | null }): string {
	return b.company ? `${b.company} (${b.name})` : b.name;
}

/** Ear tags are compared upper-cased with spaces and dashes removed, so "us-840 12" == "US84012". */
export function normalizeTag(tag: string): string {
	return tag.toUpperCase().replace(/[\s-]+/g, '');
}

export function formatDate(value: Date | string | null | undefined): string {
	if (!value) return '—';
	const d =
		typeof value === 'string' ? new Date(value.length === 10 ? `${value}T12:00:00` : value) : value;
	return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatDateTime(value: Date | string | null | undefined): string {
	if (!value) return '—';
	const d = typeof value === 'string' ? new Date(value) : value;
	return d.toLocaleString('en-US', {
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit'
	});
}
