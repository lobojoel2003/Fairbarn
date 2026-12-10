/**
 * Thank-you letter templates. Placeholders look like {{buyer_name}}.
 */

export const LETTER_PLACEHOLDERS = {
	buyer_name: 'Buyer or contributor name',
	buyer_company: 'Buyer business (blank if none)',
	buyer_display: 'Business if there is one, otherwise the buyer name',
	exhibitor_name: 'Exhibitor full name',
	exhibitor_first_name: 'Exhibitor first name',
	club: '4-H club or FFA chapter',
	species: 'Species, e.g. Market Swine',
	lot_number: 'Lot number',
	fair_name: 'Fair name',
	year: 'Fair year',
	support: 'What they did, e.g. "purchasing my market steer" or "your add-on to my market steer"'
} as const;

export type LetterVariables = Record<keyof typeof LETTER_PLACEHOLDERS, string>;

export const DEFAULT_LETTER_TEMPLATE = `Dear {{buyer_display}},

Thank you for {{support}} (Lot {{lot_number}}) at the {{year}} {{fair_name}} Junior Livestock Sale.

Raising my animal this year taught me responsibility, patience and hard work, from early morning feedings to getting ready for the show ring. Your support means a great deal to me and to {{club}}, and it will help me continue in 4-H and FFA and save for my future.

I hope to see you at next year's sale.`;

/** Fill a template. Unknown placeholders are left visible so mistakes are easy to spot. */
export function renderLetter(template: string, vars: Partial<LetterVariables>): string {
	return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (match, key: string) => {
		if (key in LETTER_PLACEHOLDERS) return vars[key as keyof LetterVariables] ?? '';
		return match;
	});
}

/** Placeholders used in a template that Fairbarn does not know about. */
export function unknownPlaceholders(template: string): string[] {
	const unknown = new Set<string>();
	for (const m of template.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)) {
		if (!(m[1] in LETTER_PLACEHOLDERS)) unknown.add(m[1]);
	}
	return [...unknown];
}
