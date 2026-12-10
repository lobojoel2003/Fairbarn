/**
 * Settling up: everything statements, invoices and letters need, derived from one ledger load
 * so every document agrees with every other.
 */
import { and, asc, eq, inArray } from 'drizzle-orm';
import { buyerDisplay, fullName } from '#lib/domain/format.ts';
import { DEFAULT_LETTER_TEMPLATE, renderLetter } from '#lib/domain/letters.ts';
import { formatCents } from '#lib/domain/money.ts';
import {
	computeInvoice,
	computeStatement,
	invoiceNumber,
	type InvoiceTotals,
	type StatementLine,
	type StatementTotals
} from '#lib/domain/settlement.ts';
import { db } from './db';
import {
	addons,
	animals,
	buyers,
	classes,
	exhibitors,
	fairs,
	lotBuyers,
	lots,
	payments,
	species,
	type Buyer,
	type Exhibitor,
	type Fair,
	type Payment
} from './db/schema';

export interface LedgerLot {
	id: number;
	lotNumber: number;
	status: 'pending' | 'sold' | 'no_sale';
	priceBasis: 'per_lb' | 'per_head';
	bidCents: number | null;
	grossCents: number | null;
	saleWeight: number | null;
	soldAt: Date | null;
	animal: {
		id: number;
		earTag: string;
		breed: string | null;
		weight: number | null;
		placing: number | null;
		champion: 'grand' | 'reserve' | null;
	};
	exhibitor: Exhibitor;
	species: string;
	className: string | null;
	buyers: { buyer: Buyer; shareCents: number }[];
	addons: {
		id: number;
		buyer: Buyer;
		amountCents: number;
		source: 'office' | 'online';
		message: string | null;
	}[];
}

export interface Ledger {
	fair: Fair;
	lots: LedgerLot[];
	buyers: Map<number, Buyer>;
	payments: Payment[];
}

export async function loadLedger(
	fairId: number,
	filter: { exhibitorId?: number } = {}
): Promise<Ledger> {
	const [fair] = await db.select().from(fairs).where(eq(fairs.id, fairId));
	if (!fair) throw new Error('Fair not found');

	const lotRows = await db
		.select({
			lot: lots,
			animal: animals,
			exhibitor: exhibitors,
			species: species.name,
			className: classes.name
		})
		.from(lots)
		.innerJoin(animals, eq(animals.id, lots.animalId))
		.innerJoin(exhibitors, eq(exhibitors.id, animals.exhibitorId))
		.innerJoin(species, eq(species.id, animals.speciesId))
		.leftJoin(classes, eq(classes.id, animals.classId))
		.where(
			filter.exhibitorId
				? and(eq(lots.fairId, fairId), eq(exhibitors.id, filter.exhibitorId))
				: eq(lots.fairId, fairId)
		)
		.orderBy(asc(lots.lotNumber));

	const lotIds = lotRows.map((r) => r.lot.id);
	const [buyerRows, lbRows, addonRows, paymentRows] = await Promise.all([
		db.select().from(buyers).where(eq(buyers.fairId, fairId)),
		lotIds.length
			? db
					.select()
					.from(lotBuyers)
					.where(inArray(lotBuyers.lotId, lotIds))
					.orderBy(asc(lotBuyers.id))
			: Promise.resolve([]),
		lotIds.length
			? db
					.select()
					.from(addons)
					.where(and(inArray(addons.lotId, lotIds), eq(addons.status, 'confirmed')))
					.orderBy(asc(addons.id))
			: Promise.resolve([]),
		db.select().from(payments).where(eq(payments.fairId, fairId)).orderBy(asc(payments.receivedAt))
	]);
	const buyerMap = new Map(buyerRows.map((b) => [b.id, b]));

	return {
		fair,
		buyers: buyerMap,
		payments: paymentRows,
		lots: lotRows.map((r) => ({
			id: r.lot.id,
			lotNumber: r.lot.lotNumber,
			status: r.lot.status,
			priceBasis: r.lot.priceBasis,
			bidCents: r.lot.bidCents,
			grossCents: r.lot.grossCents,
			saleWeight: r.lot.saleWeight,
			soldAt: r.lot.soldAt,
			animal: {
				id: r.animal.id,
				earTag: r.animal.earTag,
				breed: r.animal.breed,
				weight: r.animal.weight,
				placing: r.animal.placing,
				champion: r.animal.champion
			},
			exhibitor: r.exhibitor,
			species: r.species,
			className: r.className,
			buyers: lbRows
				.filter((lb) => lb.lotId === r.lot.id)
				.map((lb) => ({ buyer: buyerMap.get(lb.buyerId)!, shareCents: lb.shareCents })),
			addons: addonRows
				.filter((a) => a.lotId === r.lot.id)
				.map((a) => ({
					id: a.id,
					buyer: buyerMap.get(a.buyerId)!,
					amountCents: a.amountCents,
					source: a.source,
					message: a.message
				}))
		}))
	};
}

/* ------------------------------------------------------------------ statements */

export interface ExhibitorStatement {
	exhibitor: Exhibitor;
	lots: (LedgerLot & { line: StatementLine })[];
	totals: StatementTotals;
}

/** Statements for every exhibitor who sold an animal or received add-ons. */
export function statementsFrom(ledger: Ledger): ExhibitorStatement[] {
	const byExhibitor = new Map<number, LedgerLot[]>();
	for (const lot of ledger.lots) {
		if (lot.status !== 'sold' && lot.addons.length === 0) continue;
		const list = byExhibitor.get(lot.exhibitor.id) ?? [];
		list.push(lot);
		byExhibitor.set(lot.exhibitor.id, list);
	}
	const rates = {
		commissionBps: ledger.fair.commissionBps,
		addonCommissionBps: ledger.fair.addonCommissionBps
	};
	return [...byExhibitor.values()]
		.map((lotsOf) => {
			const totals = computeStatement(
				lotsOf.map((l) => ({
					lotNumber: l.lotNumber,
					saleCents: l.status === 'sold' ? (l.grossCents ?? 0) : 0,
					addonCents: l.addons.map((a) => a.amountCents)
				})),
				rates
			);
			return {
				exhibitor: lotsOf[0].exhibitor,
				lots: lotsOf.map((l, i) => ({ ...l, line: totals.lines[i] })),
				totals
			};
		})
		.sort(
			(a, b) =>
				a.exhibitor.lastName.localeCompare(b.exhibitor.lastName) ||
				a.exhibitor.firstName.localeCompare(b.exhibitor.firstName)
		);
}

/* ------------------------------------------------------------------ invoices */

export interface BuyerInvoice {
	number: string;
	buyer: Buyer;
	purchases: { lot: LedgerLot; shareCents: number; coBuyers: string[] }[];
	addons: { lot: LedgerLot; amountCents: number }[];
	payments: Payment[];
	totals: InvoiceTotals;
}

export function invoicesFrom(ledger: Ledger): BuyerInvoice[] {
	const invoices = new Map<number, BuyerInvoice>();
	const get = (buyer: Buyer) => {
		let inv = invoices.get(buyer.id);
		if (!inv) {
			inv = {
				number: invoiceNumber(ledger.fair.year, buyer.id),
				buyer,
				purchases: [],
				addons: [],
				payments: [],
				totals: computeInvoice({ purchaseShares: [], addons: [], payments: [] })
			};
			invoices.set(buyer.id, inv);
		}
		return inv;
	};
	for (const lot of ledger.lots) {
		if (lot.status === 'sold') {
			for (const lb of lot.buyers) {
				get(lb.buyer).purchases.push({
					lot,
					shareCents: lb.shareCents,
					coBuyers: lot.buyers
						.filter((o) => o.buyer.id !== lb.buyer.id)
						.map((o) => buyerDisplay(o.buyer))
				});
			}
		}
		for (const a of lot.addons) get(a.buyer).addons.push({ lot, amountCents: a.amountCents });
	}
	for (const p of ledger.payments) {
		const buyer = ledger.buyers.get(p.buyerId);
		if (buyer) get(buyer).payments.push(p);
	}
	for (const inv of invoices.values()) {
		inv.totals = computeInvoice({
			purchaseShares: inv.purchases.map((p) => p.shareCents),
			addons: inv.addons.map((a) => a.amountCents),
			payments: inv.payments.map((p) => p.amountCents)
		});
	}
	return [...invoices.values()].sort((a, b) =>
		(a.buyer.company ?? a.buyer.name).localeCompare(b.buyer.company ?? b.buyer.name)
	);
}

/* ------------------------------------------------------------------ letters */

export interface ThankYouLetter {
	exhibitor: Exhibitor;
	recipient: Buyer;
	lotNumber: number;
	kind: 'buyer' | 'addon';
	body: string;
}

export function lettersFrom(ledger: Ledger): ThankYouLetter[] {
	const template = ledger.fair.letterTemplate?.trim() || DEFAULT_LETTER_TEMPLATE;
	const letters: ThankYouLetter[] = [];
	for (const lot of ledger.lots) {
		const speciesLower = lot.species.toLowerCase();
		const recipients: { buyer: Buyer; kind: 'buyer' | 'addon'; amount: number }[] = [];
		if (lot.status === 'sold') {
			for (const lb of lot.buyers)
				recipients.push({ buyer: lb.buyer, kind: 'buyer', amount: lb.shareCents });
		}
		for (const a of lot.addons) {
			if (!recipients.some((r) => r.buyer.id === a.buyer.id)) {
				recipients.push({ buyer: a.buyer, kind: 'addon', amount: a.amountCents });
			}
		}
		for (const r of recipients) {
			letters.push({
				exhibitor: lot.exhibitor,
				recipient: r.buyer,
				lotNumber: lot.lotNumber,
				kind: r.kind,
				body: renderLetter(template, {
					buyer_name: r.buyer.name,
					buyer_company: r.buyer.company ?? '',
					buyer_display: r.buyer.company || r.buyer.name,
					exhibitor_name: fullName(lot.exhibitor),
					exhibitor_first_name: lot.exhibitor.firstName,
					club: lot.exhibitor.club ?? `my ${lot.exhibitor.clubType} club`,
					species: lot.species,
					lot_number: String(lot.lotNumber),
					fair_name: ledger.fair.name,
					year: String(ledger.fair.year),
					support:
						r.kind === 'buyer'
							? `purchasing my ${speciesLower}`
							: `your generous ${formatCents(r.amount)} add-on to my ${speciesLower}`
				})
			});
		}
	}
	return letters;
}
