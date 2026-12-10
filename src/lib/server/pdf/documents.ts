import { championLabel, formatBid, formatDate, fullName, ordinal } from '#lib/domain/format.ts';
import { formatBps, formatCents } from '#lib/domain/money.ts';
import { formatRange, formatWeight } from '#lib/domain/weights.ts';
import type { BuyerInvoice, ExhibitorStatement, LedgerLot, ThankYouLetter } from '../books';
import type { Fair } from '../db/schema';
import {
	addressBlock,
	cityLine,
	COLORS,
	contentWidth,
	createDoc,
	finalize,
	generatedBy,
	letterhead,
	paragraph,
	render,
	summary,
	table,
	type Doc
} from './common';

const placingText = (lot: Pick<LedgerLot, 'animal'>) =>
	championLabel(lot.animal.champion) ??
	(lot.animal.placing ? `${ordinal(lot.animal.placing)} place` : '');

const methodLabel: Record<string, string> = {
	cash: 'Cash',
	check: 'Check',
	card: 'Card',
	stripe: 'Online card',
	other: 'Other'
};

/* ------------------------------------------------------------------ invoices */

function drawInvoice(doc: Doc, fair: Fair, inv: BuyerInvoice) {
	const head = () => letterhead(doc, fair, 'Invoice', `No. ${inv.number}`);
	head();
	const left = doc.page.margins.left;
	const width = contentWidth(doc);
	const top = doc.y;
	const b = inv.buyer;
	addressBlock(
		doc,
		'Bill to',
		[b.company, b.name, b.address, cityLine(b), b.email],
		left,
		top,
		width * 0.5
	);
	const afterBill = doc.y;
	addressBlock(
		doc,
		'Details',
		[
			b.bidderNumber ? `Bidder #${b.bidderNumber}` : 'Add-on contributor',
			`Issued ${formatDate(new Date())}`,
			fair.saleDate ? `Sale date ${formatDate(fair.saleDate)}` : null
		],
		left + width * 0.6,
		top,
		width * 0.4
	);
	doc.y = Math.max(afterBill, doc.y) + 16;
	doc.x = left;

	if (inv.purchases.length) {
		doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.ink).text('Animals purchased');
		doc.moveDown(0.3);
		table(
			doc,
			[
				{ header: 'Lot', width: 0.07, bold: true },
				{ header: 'Exhibitor', width: 0.27 },
				{ header: 'Animal', width: 0.24 },
				{ header: 'Weight', width: 0.1, align: 'right' },
				{ header: 'Bid', width: 0.13, align: 'right' },
				{ header: 'Amount', width: 0.19, align: 'right' }
			],
			inv.purchases.map((p) => [
				String(p.lot.lotNumber),
				`${fullName(p.lot.exhibitor)}${p.lot.exhibitor.club ? `\n${p.lot.exhibitor.club}` : ''}`,
				`${p.lot.species}${placingText(p.lot) ? `\n${placingText(p.lot)}` : ''}${p.coBuyers.length ? `\nShared with ${p.coBuyers.join(', ')}` : ''}`,
				p.lot.priceBasis === 'per_lb' ? formatWeight(p.lot.saleWeight) : '—',
				formatBid(p.lot.priceBasis, p.lot.bidCents),
				`${formatCents(p.shareCents)}${p.coBuyers.length ? `\nof ${formatCents(p.lot.grossCents)}` : ''}`
			]),
			{ onNewPage: head }
		);
		doc.moveDown(0.8);
	}

	if (inv.addons.length) {
		doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.ink).text('Add-ons contributed');
		doc.moveDown(0.3);
		table(
			doc,
			[
				{ header: 'Lot', width: 0.07, bold: true },
				{ header: 'Exhibitor', width: 0.4 },
				{ header: 'Animal', width: 0.34 },
				{ header: 'Amount', width: 0.19, align: 'right' }
			],
			inv.addons.map((a) => [
				String(a.lot.lotNumber),
				fullName(a.lot.exhibitor),
				a.lot.species,
				formatCents(a.amountCents)
			]),
			{ onNewPage: head }
		);
	}

	const lines: Parameters<typeof summary>[1] = [];
	if (inv.purchases.length)
		lines.push({ label: 'Animals purchased', value: formatCents(inv.totals.purchasesCents) });
	if (inv.addons.length)
		lines.push({ label: 'Add-ons', value: formatCents(inv.totals.addonsCents) });
	lines.push({ label: 'Total', value: formatCents(inv.totals.totalCents) });
	for (const p of inv.payments) {
		lines.push({
			label: `Paid ${formatDate(p.receivedAt)} · ${methodLabel[p.method]}${p.reference ? ` ${p.reference}` : ''}`,
			value: `-${formatCents(p.amountCents)}`,
			color: COLORS.muted
		});
	}
	lines.push({
		label: inv.totals.balanceCents < 0 ? 'Credit' : 'Balance due',
		value: formatCents(Math.abs(inv.totals.balanceCents)),
		strong: true,
		color: inv.totals.balanceCents > 0 ? COLORS.brand : COLORS.ink
	});
	summary(doc, lines);

	doc.moveDown(1.2);
	const note =
		fair.paymentInstructions?.trim() ||
		`Please make checks payable to ${fair.name} and note invoice ${inv.number}.`;
	paragraph(doc, note, { size: 9.5, color: COLORS.muted });
	doc.moveDown(0.5);
	paragraph(
		doc,
		'Thank you for supporting the young people of our county. Your purchase rewards a year of work and helps fund their education and next project.',
		{ size: 9.5, color: COLORS.muted }
	);
}

export async function invoicesPdf(fair: Fair, invoices: BuyerInvoice[]) {
	const doc = createDoc(
		invoices.length === 1 ? `Invoice ${invoices[0].number}` : `${fair.year} buyer invoices`
	);
	invoices.forEach((inv, i) => {
		if (i > 0) doc.addPage();
		drawInvoice(doc, fair, inv);
	});
	if (invoices.length === 0) {
		letterhead(doc, fair, 'Invoices');
		paragraph(doc, 'No buyer has purchases or add-ons yet.');
	}
	finalize(doc, generatedBy(fair));
	return render(doc);
}

/* ------------------------------------------------------------------ statements */

function drawStatement(doc: Doc, fair: Fair, st: ExhibitorStatement) {
	const head = () =>
		letterhead(doc, fair, 'Exhibitor Statement', `Exhibitor #${st.exhibitor.number}`);
	head();
	const left = doc.page.margins.left;
	const width = contentWidth(doc);
	const top = doc.y;
	const e = st.exhibitor;
	addressBlock(
		doc,
		'Exhibitor',
		[fullName(e), e.guardian ? `c/o ${e.guardian}` : null, e.address, cityLine(e)],
		left,
		top,
		width * 0.5
	);
	const afterTo = doc.y;
	addressBlock(
		doc,
		'Club',
		[
			e.club ?? e.clubType,
			e.club && !e.club.includes(e.clubType) ? e.clubType : null,
			e.checkNumber ? `Check #${e.checkNumber}` : null
		],
		left + width * 0.6,
		top,
		width * 0.4
	);
	doc.y = Math.max(afterTo, doc.y) + 16;
	doc.x = left;

	for (const lot of st.lots) {
		if (doc.y + 140 > doc.page.height - doc.page.margins.bottom) {
			doc.addPage();
			head();
		}
		doc
			.font('Helvetica-Bold')
			.fontSize(11.5)
			.fillColor(COLORS.ink)
			.text(`Lot ${lot.lotNumber} · ${lot.species}`, left, doc.y, {
				continued: Boolean(placingText(lot))
			});
		if (placingText(lot))
			doc
				.font('Helvetica')
				.fillColor(COLORS.accent)
				.text(`  ${placingText(lot)}`);
		doc
			.font('Helvetica')
			.fontSize(9.5)
			.fillColor(COLORS.muted)
			.text(
				[
					`Tag ${lot.animal.earTag}`,
					lot.className,
					lot.saleWeight ? formatWeight(lot.saleWeight) : null,
					lot.status === 'sold'
						? `Sold ${formatBid(lot.priceBasis, lot.bidCents)} to ${lot.buyers.map((b) => b.buyer.company || b.buyer.name).join(', ')}`
						: lot.status === 'no_sale'
							? 'Did not sell'
							: 'Not yet sold'
				]
					.filter(Boolean)
					.join(' · ')
			);
		doc.moveDown(0.4);
		const rows: string[][] = [['Sale price', '', formatCents(lot.line.saleCents)]];
		for (const a of lot.addons) {
			rows.push([
				`Add-on · ${a.buyer.company || a.buyer.name}`,
				a.source === 'online' ? 'online' : '',
				formatCents(a.amountCents)
			]);
		}
		if (lot.line.commissionSaleCents) {
			rows.push([
				`Commission on sale (${formatBps(fair.commissionBps)})`,
				'',
				`-${formatCents(lot.line.commissionSaleCents)}`
			]);
		}
		if (lot.line.commissionAddonsCents) {
			rows.push([
				`Commission on add-ons (${formatBps(fair.addonCommissionBps)})`,
				'',
				`-${formatCents(lot.line.commissionAddonsCents)}`
			]);
		}
		rows.push(['Net for this lot', '', formatCents(lot.line.netCents)]);
		table(
			doc,
			[
				{ header: 'Item', width: 0.62 },
				{ header: '', width: 0.16 },
				{ header: 'Amount', width: 0.22, align: 'right' }
			],
			rows,
			{ onNewPage: head }
		);
		doc.moveDown(1);
	}

	summary(doc, [
		{ label: 'Sale price', value: formatCents(st.totals.saleCents) },
		{ label: 'Add-ons', value: formatCents(st.totals.addonsCents) },
		{ label: 'Commission', value: `-${formatCents(st.totals.commissionCents)}` },
		{
			label: 'Your check',
			value: formatCents(st.totals.netCents),
			strong: true,
			color: COLORS.brand
		}
	]);
	if (fair.statementNote?.trim()) {
		doc.moveDown(1);
		paragraph(doc, fair.statementNote.trim(), { size: 9.5, color: COLORS.muted });
	}
	doc.moveDown(0.8);
	paragraph(
		doc,
		'Please write a thank-you note to each buyer and add-on contributor listed above. Letter templates addressed to each one are included with this statement.',
		{ size: 9.5, color: COLORS.muted }
	);
}

export async function statementsPdf(fair: Fair, statements: ExhibitorStatement[]) {
	const doc = createDoc(
		statements.length === 1
			? `Statement for ${fullName(statements[0].exhibitor)}`
			: `${fair.year} exhibitor statements`
	);
	statements.forEach((st, i) => {
		if (i > 0) doc.addPage();
		drawStatement(doc, fair, st);
	});
	if (statements.length === 0) {
		letterhead(doc, fair, 'Statements');
		paragraph(doc, 'No sold lots yet.');
	}
	finalize(doc, generatedBy(fair));
	return render(doc);
}

/* ------------------------------------------------------------------ letters */

export async function lettersPdf(fair: Fair, letters: ThankYouLetter[]) {
	const doc = createDoc(`${fair.year} thank-you letters`);
	const left = doc.page.margins.left;
	letters.forEach((letter, i) => {
		if (i > 0) doc.addPage();
		const width = contentWidth(doc);
		doc.font('Helvetica').fontSize(10.5).fillColor(COLORS.ink);
		doc.text(formatDate(new Date()), left, doc.page.margins.top + 24);
		doc.moveDown(2);
		const r = letter.recipient;
		for (const line of [r.name, r.company, r.address, cityLine(r)].filter(Boolean)) {
			doc.text(line as string, { width });
		}
		doc.moveDown(2);
		doc.font('Times-Roman').fontSize(12.5).text(letter.body, left, doc.y, { width, lineGap: 4 });
		doc.moveDown(2);
		doc.text('Sincerely,', { width });
		doc.moveDown(3.2);
		doc
			.save()
			.moveTo(left, doc.y)
			.lineTo(left + 220, doc.y)
			.lineWidth(0.6)
			.strokeColor(COLORS.faint)
			.stroke()
			.restore();
		doc.moveDown(0.4);
		doc.font('Times-Roman').fontSize(12).text(fullName(letter.exhibitor));
		doc
			.font('Helvetica')
			.fontSize(9.5)
			.fillColor(COLORS.muted)
			.text([letter.exhibitor.club, `Lot ${letter.lotNumber}`].filter(Boolean).join(' · '));
	});
	if (letters.length === 0) {
		letterhead(doc, fair, 'Thank-you letters');
		paragraph(doc, 'No buyers or add-on contributors yet.');
	}
	finalize(doc, `${fair.name} · ${fair.year} Junior Livestock Sale`);
	return render(doc);
}

/* ------------------------------------------------------------------ clerk sheets */

export interface ClassSheet {
	species: string;
	className: string;
	minWeight: number | null;
	maxWeight: number | null;
	animals: {
		earTag: string;
		exhibitorNumber: number;
		exhibitorName: string;
		club: string | null;
		breed: string | null;
		weight: number | null;
		placing: number | null;
	}[];
}

/** Ring steward / judge sheets: one class per page with blank placing boxes. */
export async function classSheetsPdf(fair: Fair, sheets: ClassSheet[]) {
	const doc = createDoc(`${fair.year} ring clerk sheets`);
	sheets.forEach((sheet, i) => {
		if (i > 0) doc.addPage();
		const head = () => letterhead(doc, fair, 'Ring Sheet', `${sheet.species} · ${sheet.className}`);
		head();
		doc
			.font('Helvetica')
			.fontSize(10)
			.fillColor(COLORS.muted)
			.text(
				`${sheet.animals.length} head · ${formatRange(sheet)} · Judge: ______________________   Ring steward: ______________________`
			);
		doc.moveDown(0.8);
		const sorted = [...sheet.animals].sort((a, b) => (a.weight ?? 0) - (b.weight ?? 0));
		table(
			doc,
			[
				{ header: 'Back #', width: 0.09, bold: true },
				{ header: 'Ear tag', width: 0.14, bold: true },
				{ header: 'Exhibitor', width: 0.27 },
				{ header: 'Club', width: 0.22 },
				{ header: 'Weight', width: 0.12, align: 'right' },
				{ header: 'Place', width: 0.16, align: 'center' }
			],
			sorted.map((a) => [
				String(a.exhibitorNumber),
				a.earTag,
				a.exhibitorName,
				a.club ?? '',
				formatWeight(a.weight),
				a.placing ? ordinal(a.placing) : '[        ]'
			]),
			{ onNewPage: head, minRowHeight: 24, fontSize: 10 }
		);
		doc.moveDown(1.5);
		paragraph(doc, 'Champion: ____________    Reserve: ____________    Clerk initials: ______', {
			size: 10,
			color: COLORS.muted
		});
	});
	if (sheets.length === 0) {
		letterhead(doc, fair, 'Ring Sheet');
		paragraph(doc, 'No classes have animals yet.');
	}
	finalize(doc, generatedBy(fair));
	return render(doc);
}

/** Sale catalog / auctioneer clerk sheet: every lot in sale order with room to write. */
export async function saleOrderPdf(fair: Fair, lots: LedgerLot[]) {
	const doc = createDoc(`${fair.year} sale order`, { layout: 'landscape' });
	const head = () =>
		letterhead(
			doc,
			fair,
			'Sale Order',
			`${lots.length} lots${fair.saleDate ? ` · ${formatDate(fair.saleDate)}` : ''}`
		);
	head();
	table(
		doc,
		[
			{ header: 'Lot', width: 0.05, bold: true },
			{ header: 'Exhibitor', width: 0.19 },
			{ header: 'Club', width: 0.15 },
			{ header: 'Species / class', width: 0.18 },
			{ header: 'Placing', width: 0.12 },
			{ header: 'Weight', width: 0.08, align: 'right' },
			{ header: 'Bid', width: 0.08, align: 'right' },
			{ header: 'Buyer', width: 0.15 }
		],
		lots.map((l) => [
			String(l.lotNumber),
			fullName(l.exhibitor),
			l.exhibitor.club ?? '',
			[l.species, l.className].filter(Boolean).join('\n'),
			placingText(l),
			formatWeight(l.saleWeight ?? l.animal.weight),
			l.status === 'sold'
				? formatBid(l.priceBasis, l.bidCents)
				: l.status === 'no_sale'
					? 'No sale'
					: '',
			l.buyers.map((b) => b.buyer.company || b.buyer.name).join(', ')
		]),
		{ onNewPage: head, minRowHeight: 26 }
	);
	finalize(doc, generatedBy(fair));
	return render(doc);
}
