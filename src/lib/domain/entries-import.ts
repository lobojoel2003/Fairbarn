/**
 * Turn an entries spreadsheet (one row per animal) into validated records.
 */
import { parseCsvObjects } from './csv';
import { normalizeTag } from './format';

export interface EntryRow {
	line: number;
	exhibitorNumber: number | null;
	firstName: string;
	lastName: string;
	club: string | null;
	clubType: '4-H' | 'FFA' | 'Other';
	age: number | null;
	guardian: string | null;
	phone: string | null;
	email: string | null;
	address: string | null;
	city: string | null;
	state: string | null;
	zip: string | null;
	species: string;
	earTag: string;
	breed: string | null;
	className: string | null;
	description: string | null;
}

export interface ImportProblem {
	line: number;
	message: string;
}

/** Accepted column names for each field (after header normalization). */
const aliases: Record<string, string[]> = {
	exhibitorNumber: ['exhibitor_number', 'exhibitor_no', 'exhibitor', 'exh_no', 'number'],
	firstName: ['first_name', 'first', 'firstname'],
	lastName: ['last_name', 'last', 'lastname', 'surname'],
	club: ['club', 'chapter', 'club_chapter', 'club_name'],
	clubType: ['club_type', 'organization', 'org', 'program'],
	age: ['age'],
	guardian: ['guardian', 'parent', 'parent_guardian'],
	phone: ['phone', 'phone_number'],
	email: ['email', 'email_address'],
	address: ['address', 'street', 'address_1'],
	city: ['city', 'town'],
	state: ['state', 'st'],
	zip: ['zip', 'zip_code', 'postal_code'],
	species: ['species', 'department', 'animal_type'],
	earTag: ['ear_tag', 'tag', 'tag_number', 'eartag'],
	breed: ['breed'],
	className: ['class', 'class_name', 'division'],
	description: ['description', 'notes', 'markings']
};

export const TEMPLATE_HEADERS = [
	'exhibitor_number',
	'first_name',
	'last_name',
	'club',
	'club_type',
	'age',
	'guardian',
	'phone',
	'email',
	'address',
	'city',
	'state',
	'zip',
	'species',
	'ear_tag',
	'breed',
	'class',
	'description'
];

function pick(row: Record<string, string>, field: keyof typeof aliases): string {
	for (const key of aliases[field]) {
		const v = row[key];
		if (v !== undefined && v.trim() !== '') return v.trim();
	}
	return '';
}

const nullable = (s: string) => (s === '' ? null : s);

function clubTypeOf(raw: string, club: string): EntryRow['clubType'] {
	const s = (raw || club).toLowerCase();
	if (/\bffa\b/.test(s)) return 'FFA';
	if (raw === '' || /4-?h/.test(s)) return '4-H';
	return 'Other';
}

export function parseEntriesCsv(text: string): { rows: EntryRow[]; problems: ImportProblem[] } {
	const { rows: raw } = parseCsvObjects(text);
	const rows: EntryRow[] = [];
	const problems: ImportProblem[] = [];
	const seenTags = new Map<string, number>();

	raw.forEach((r, idx) => {
		const line = idx + 2; // header is line 1
		const firstName = pick(r, 'firstName');
		const lastName = pick(r, 'lastName');
		const species = pick(r, 'species');
		const earTag = normalizeTag(pick(r, 'earTag'));
		const numRaw = pick(r, 'exhibitorNumber');
		const ageRaw = pick(r, 'age');
		const club = pick(r, 'club');
		const missing = [
			!firstName && 'first name',
			!lastName && 'last name',
			!species && 'species',
			!earTag && 'ear tag'
		].filter(Boolean);

		if (missing.length) {
			problems.push({ line, message: `Missing ${missing.join(', ')}.` });
			return;
		}
		if (numRaw && !/^\d+$/.test(numRaw)) {
			problems.push({ line, message: `Exhibitor number "${numRaw}" is not a whole number.` });
			return;
		}
		if (ageRaw && !/^\d{1,2}$/.test(ageRaw)) {
			problems.push({ line, message: `Age "${ageRaw}" is not a number.` });
			return;
		}
		const dup = seenTags.get(earTag);
		if (dup) {
			problems.push({ line, message: `Ear tag ${earTag} is also on line ${dup}.` });
			return;
		}
		seenTags.set(earTag, line);

		rows.push({
			line,
			exhibitorNumber: numRaw ? Number(numRaw) : null,
			firstName,
			lastName,
			club: nullable(club),
			clubType: clubTypeOf(pick(r, 'clubType'), club),
			age: ageRaw ? Number(ageRaw) : null,
			guardian: nullable(pick(r, 'guardian')),
			phone: nullable(pick(r, 'phone')),
			email: nullable(pick(r, 'email')),
			address: nullable(pick(r, 'address')),
			city: nullable(pick(r, 'city')),
			state: nullable(pick(r, 'state')),
			zip: nullable(pick(r, 'zip')),
			species,
			earTag,
			breed: nullable(pick(r, 'breed')),
			className: nullable(pick(r, 'className')),
			description: nullable(pick(r, 'description'))
		});
	});

	return { rows, problems };
}

/** Key used to match spreadsheet exhibitors to existing ones when no number is given. */
export function exhibitorKey(firstName: string, lastName: string): string {
	return `${firstName.trim().toLowerCase()}|${lastName.trim().toLowerCase()}`;
}
