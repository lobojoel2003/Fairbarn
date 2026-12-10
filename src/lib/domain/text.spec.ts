import { describe, expect, it } from 'vitest';
import { csvCell, parseCsv, parseCsvObjects, toCsv } from './csv';
import { parseEntriesCsv } from './entries-import';
import { DEFAULT_LETTER_TEMPLATE, renderLetter, unknownPlaceholders } from './letters';
import { can, homeFor } from './permissions';
import { formatBid, normalizeTag, ordinal, ribbonFor } from './format';

describe('csv', () => {
	it('parses quotes, commas, newlines, CRLF and a BOM', () => {
		const text = '﻿name,notes\r\n"Doe, Jane","said ""hi""\nthen left"\r\nBob,\r\n';
		expect(parseCsv(text)).toEqual([
			['name', 'notes'],
			['Doe, Jane', 'said "hi"\nthen left'],
			['Bob', '']
		]);
	});
	it('normalizes headers into keys', () => {
		const { headers, rows } = parseCsvObjects('Ear Tag,First Name\n 123 ,Ann\n');
		expect(headers).toEqual(['ear_tag', 'first_name']);
		expect(rows).toEqual([{ ear_tag: '123', first_name: 'Ann' }]);
	});
	it('writes escaped CSV and neutralizes formulas', () => {
		expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
		expect(csvCell(-5)).toBe('-5');
		expect(toCsv([['a,b', 1, null]])).toBe('"a,b",1,\r\n');
	});
});

describe('entries import', () => {
	it('reads rows, normalizes tags and detects FFA chapters', () => {
		const csv = [
			'Exhibitor Number,First Name,Last Name,Club,Species,Ear Tag,Age',
			'12,Ava,Martin,Lincoln FFA,Market Swine,us-840 77,16',
			',Ben,Ortiz,Happy Hoofs 4-H,Market Lamb,L-22,'
		].join('\n');
		const { rows, problems } = parseEntriesCsv(csv);
		expect(problems).toEqual([]);
		expect(rows[0]).toMatchObject({
			exhibitorNumber: 12,
			earTag: 'US84077',
			clubType: 'FFA',
			age: 16
		});
		expect(rows[1]).toMatchObject({
			exhibitorNumber: null,
			earTag: 'L22',
			clubType: '4-H',
			age: null
		});
	});
	it('reports missing fields, bad numbers and duplicate tags by line', () => {
		const csv = [
			'first_name,last_name,species,ear_tag,exhibitor_number',
			'Ann,,Market Goat,G1,',
			'Cy,Lee,Market Goat,G2,abc',
			'Di,Ng,Market Goat,G3,',
			'Ed,Ng,Market Goat,g-3,'
		].join('\n');
		const { rows, problems } = parseEntriesCsv(csv);
		expect(rows.map((r) => r.earTag)).toEqual(['G3']);
		expect(problems).toEqual([
			{ line: 2, message: 'Missing last name.' },
			{ line: 3, message: 'Exhibitor number "abc" is not a whole number.' },
			{ line: 5, message: 'Ear tag G3 is also on line 4.' }
		]);
	});
});

describe('letters', () => {
	it('fills known placeholders and leaves unknown ones visible', () => {
		const out = renderLetter('Dear {{ buyer_name }}, lot {{lot_number}} {{oops}}', {
			buyer_name: 'Prairie Feed',
			lot_number: '7'
		});
		expect(out).toBe('Dear Prairie Feed, lot 7 {{oops}}');
		expect(unknownPlaceholders('{{oops}} {{buyer_name}} {{oops}}')).toEqual(['oops']);
	});
	it('ships a default template with only known placeholders', () => {
		expect(unknownPlaceholders(DEFAULT_LETTER_TEMPLATE)).toEqual([]);
	});
});

describe('permissions', () => {
	it('grants areas by role', () => {
		expect(can('admin', 'admin')).toBe(true);
		expect(can('office', 'admin')).toBe(false);
		expect(can('office', 'money')).toBe(true);
		expect(can('scale', 'scale')).toBe(true);
		expect(can('scale', 'ring')).toBe(false);
		expect(can(null, 'scale')).toBe(false);
		expect(homeFor('ring')).toBe('/ring');
		expect(homeFor('office')).toBe('/dashboard');
	});
});

describe('formatting', () => {
	it('formats ordinals, ribbons, bids and tags', () => {
		expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map(ordinal)).toEqual([
			'1st',
			'2nd',
			'3rd',
			'4th',
			'11th',
			'12th',
			'13th',
			'21st',
			'22nd',
			'103rd'
		]);
		expect(ribbonFor(1)).toBe('blue');
		expect(ribbonFor(9)).toBe('none');
		expect(formatBid('per_lb', 425)).toBe('$4.25/lb');
		expect(formatBid('per_head', 250000)).toBe('$2,500.00');
		expect(normalizeTag(' us-840 0012 ')).toBe('US8400012');
	});
});
