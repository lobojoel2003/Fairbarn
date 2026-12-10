import { describe, expect, it } from 'vitest';
import {
	applyBps,
	centsToInput,
	formatBps,
	formatCents,
	parseDollars,
	parsePercentToBps,
	splitEvenly,
	sumCents
} from './money';

describe('formatCents', () => {
	it('formats dollars with separators', () => {
		expect(formatCents(123456)).toBe('$1,234.56');
		expect(formatCents(0)).toBe('$0.00');
		expect(formatCents(-500)).toBe('-$5.00');
	});
	it('shows a dash for missing values', () => {
		expect(formatCents(null)).toBe('—');
		expect(formatCents(undefined)).toBe('—');
	});
});

describe('parseDollars', () => {
	it.each([
		['4.25', 425],
		['$1,234.5', 123450],
		['1200', 120000],
		['.5', 50],
		['0', 0],
		[' 12.07 ', 1207]
	])('parses %s', (input, cents) => {
		expect(parseDollars(input)).toBe(cents);
	});
	it.each(['', 'abc', '-3', '1.234', '1.2.3'])('rejects %j', (input) => {
		expect(parseDollars(input)).toBeNull();
	});
	it('accepts numbers', () => {
		expect(parseDollars(4.25)).toBe(425);
		expect(parseDollars(-1)).toBeNull();
	});
	it('round-trips through the input format', () => {
		expect(parseDollars(centsToInput(98765))).toBe(98765);
	});
});

describe('basis points', () => {
	it('applies a percentage with half-up rounding', () => {
		expect(applyBps(10000, 500)).toBe(500);
		expect(applyBps(12345, 500)).toBe(617); // 617.25
		expect(applyBps(12350, 500)).toBe(618); // 617.5 rounds up
		expect(applyBps(0, 500)).toBe(0);
	});
	it('formats and parses percentages', () => {
		expect(formatBps(500)).toBe('5%');
		expect(formatBps(750)).toBe('7.5%');
		expect(parsePercentToBps('7.5')).toBe(750);
		expect(parsePercentToBps('5%')).toBe(500);
		expect(parsePercentToBps('101')).toBeNull();
		expect(parsePercentToBps('x')).toBeNull();
	});
});

describe('splitEvenly', () => {
	it('always adds back to the total', () => {
		expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]);
		expect(splitEvenly(1001, 2)).toEqual([501, 500]);
		expect(sumCents(splitEvenly(987654, 7))).toBe(987654);
	});
	it('rejects bad part counts', () => {
		expect(() => splitEvenly(100, 0)).toThrow();
	});
});
