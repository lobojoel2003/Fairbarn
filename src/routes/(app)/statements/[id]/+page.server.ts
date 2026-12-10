import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth.ts';
import { lettersFrom, loadLedger, statementsFrom } from '#lib/server/books.ts';
import { requireFair } from '#lib/server/fair.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	requireUser(event, 'money');
	const fair = await requireFair();
	const ledger = await loadLedger(fair.id, { exhibitorId: Number(event.params.id) });
	const [statement] = statementsFrom(ledger);
	if (!statement) error(404, 'This exhibitor has no sold lots or add-ons yet.');
	return {
		rates: { sale: fair.commissionBps, addons: fair.addonCommissionBps },
		note: fair.statementNote,
		statement: {
			exhibitor: statement.exhibitor,
			totals: statement.totals,
			lots: statement.lots.map((l) => ({
				lotNumber: l.lotNumber,
				status: l.status,
				species: l.species,
				className: l.className,
				earTag: l.animal.earTag,
				placing: l.animal.placing,
				champion: l.animal.champion,
				priceBasis: l.priceBasis,
				bidCents: l.bidCents,
				saleWeight: l.saleWeight,
				buyers: l.buyers.map((b) => b.buyer.company || b.buyer.name),
				addons: l.addons.map((a) => ({
					name: a.buyer.company || a.buyer.name,
					amountCents: a.amountCents,
					message: a.message
				})),
				line: l.line
			}))
		},
		letters: lettersFrom(ledger).map((x) => ({
			to: x.recipient.company || x.recipient.name,
			kind: x.kind,
			body: x.body,
			lotNumber: x.lotNumber
		}))
	};
};
