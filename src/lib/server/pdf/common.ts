import PDFDocument from 'pdfkit';
import type { Fair } from '../db/schema';

export type Doc = PDFKit.PDFDocument;

export const COLORS = {
	ink: '#1c1917',
	muted: '#57534e',
	faint: '#a8a29e',
	rule: '#d6d3d1',
	stripe: '#f5f5f4',
	brand: '#7f1d1d',
	accent: '#b45309'
};

export const MARGIN = 54; // 3/4 inch

export function createDoc(title: string, options: { layout?: 'portrait' | 'landscape' } = {}): Doc {
	return new PDFDocument({
		size: 'LETTER',
		layout: options.layout ?? 'portrait',
		margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
		bufferPages: true,
		info: { Title: title, Creator: 'Fairbarn', Producer: 'Fairbarn' }
	});
}

export const contentWidth = (doc: Doc) =>
	doc.page.width - doc.page.margins.left - doc.page.margins.right;
export const bottomLimit = (doc: Doc) => doc.page.height - doc.page.margins.bottom - 18;

/** Fair letterhead with a document title on the right. */
export function letterhead(doc: Doc, fair: Fair, title: string, subtitle?: string) {
	const left = doc.page.margins.left;
	const top = doc.page.margins.top;
	const width = contentWidth(doc);

	doc.save();
	doc.rect(left, top, 6, 38).fill(COLORS.brand);
	doc.restore();
	doc
		.fillColor(COLORS.ink)
		.font('Helvetica-Bold')
		.fontSize(15)
		.text(fair.name, left + 16, top + 2, { width: width * 0.6 });
	doc
		.font('Helvetica')
		.fontSize(9.5)
		.fillColor(COLORS.muted)
		.text(
			[`${fair.year} Junior Livestock Show & Sale`, fair.location].filter(Boolean).join(' · '),
			left + 16,
			doc.y + 1,
			{ width: width * 0.6 }
		);
	doc
		.font('Helvetica-Bold')
		.fontSize(18)
		.fillColor(COLORS.brand)
		.text(title.toUpperCase(), left + width * 0.55, top, { width: width * 0.45, align: 'right' });
	if (subtitle) {
		doc
			.font('Helvetica')
			.fontSize(9.5)
			.fillColor(COLORS.muted)
			.text(subtitle, left + width * 0.55, doc.y + 2, { width: width * 0.45, align: 'right' });
	}
	doc.y = top + 56;
	rule(doc);
	doc.moveDown(0.8);
	doc.x = left;
}

export function rule(doc: Doc, color = COLORS.rule) {
	const y = doc.y;
	doc
		.save()
		.moveTo(doc.page.margins.left, y)
		.lineTo(doc.page.width - doc.page.margins.right, y)
		.lineWidth(0.75)
		.strokeColor(color)
		.stroke()
		.restore();
}

/** A labelled block of lines, e.g. "Bill to". */
export function addressBlock(
	doc: Doc,
	label: string,
	lines: (string | null | undefined)[],
	x: number,
	y: number,
	width: number
) {
	doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORS.faint).text(label.toUpperCase(), x, y, {
		width,
		characterSpacing: 0.6
	});
	doc.font('Helvetica').fontSize(10.5).fillColor(COLORS.ink);
	const filled = lines.filter((l): l is string => Boolean(l && l.trim()));
	filled.forEach((line, i) => {
		doc
			.font(i === 0 ? 'Helvetica-Bold' : 'Helvetica')
			.text(line, x, doc.y + (i === 0 ? 3 : 1), { width });
	});
	return doc.y;
}

export function cityLine(p: { city: string | null; state: string | null; zip: string | null }) {
	const cityState = [p.city, p.state].filter(Boolean).join(', ');
	return [cityState, p.zip].filter(Boolean).join(' ');
}

export interface Column {
	header: string;
	width: number; // fraction of content width
	align?: 'left' | 'right' | 'center';
	bold?: boolean;
}

/**
 * Draw a table with a repeating header, zebra striping and automatic page breaks.
 * `onNewPage` lets callers redraw a letterhead on continuation pages.
 */
export function table(
	doc: Doc,
	columns: Column[],
	rows: string[][],
	options: {
		fontSize?: number;
		rowPadding?: number;
		onNewPage?: () => void;
		minRowHeight?: number;
	} = {}
) {
	const fontSize = options.fontSize ?? 9.5;
	const pad = options.rowPadding ?? 5;
	const left = doc.page.margins.left;
	const width = contentWidth(doc);
	const widths = columns.map((c) => c.width * width);

	const drawHeader = () => {
		const y = doc.y;
		doc
			.save()
			.rect(left, y, width, fontSize + pad * 2)
			.fill(COLORS.ink)
			.restore();
		let x = left;
		columns.forEach((c, i) => {
			doc
				.font('Helvetica-Bold')
				.fontSize(fontSize - 1)
				.fillColor('#ffffff')
				.text(c.header.toUpperCase(), x + 5, y + pad + 0.5, {
					width: widths[i] - 10,
					align: c.align ?? 'left',
					lineBreak: false,
					characterSpacing: 0.3
				});
			x += widths[i];
		});
		doc.y = y + fontSize + pad * 2;
	};

	drawHeader();
	rows.forEach((row, r) => {
		doc.font('Helvetica').fontSize(fontSize);
		const heights = row.map((cell, i) =>
			doc.heightOfString(cell || ' ', { width: widths[i] - 10 })
		);
		const h = Math.max(options.minRowHeight ?? 0, Math.max(...heights) + pad * 2);
		if (doc.y + h > bottomLimit(doc)) {
			doc.addPage();
			options.onNewPage?.();
			drawHeader();
		}
		const y = doc.y;
		if (r % 2 === 1) doc.save().rect(left, y, width, h).fill(COLORS.stripe).restore();
		let x = left;
		row.forEach((cell, i) => {
			doc
				.font(columns[i].bold ? 'Helvetica-Bold' : 'Helvetica')
				.fontSize(fontSize)
				.fillColor(COLORS.ink)
				.text(cell, x + 5, y + pad, { width: widths[i] - 10, align: columns[i].align ?? 'left' });
			x += widths[i];
		});
		doc.y = y + h;
	});
	doc
		.save()
		.moveTo(left, doc.y)
		.lineTo(left + width, doc.y)
		.lineWidth(0.75)
		.strokeColor(COLORS.rule)
		.stroke()
		.restore();
	doc.x = left;
}

/** Right-aligned label/value summary lines (subtotal, commission, total...). */
export function summary(
	doc: Doc,
	lines: { label: string; value: string; strong?: boolean; color?: string }[]
) {
	const left = doc.page.margins.left;
	const width = contentWidth(doc);
	const labelX = left + width * 0.5;
	const labelW = width * 0.3;
	const valueX = labelX + labelW;
	const valueW = width * 0.2;
	doc.moveDown(0.6);
	for (const line of lines) {
		const size = line.strong ? 11.5 : 10;
		doc.font(line.strong ? 'Helvetica-Bold' : 'Helvetica').fontSize(size);
		const textH = doc.heightOfString(line.label, { width: labelW - 12 });
		const rowH = Math.max(line.strong ? 24 : 16, textH + (line.strong ? 8 : 4));
		if (doc.y + rowH > bottomLimit(doc)) doc.addPage();
		const y = doc.y;
		if (line.strong) {
			doc
				.save()
				.rect(labelX, y - 3, labelW + valueW, rowH)
				.fill(COLORS.stripe)
				.restore();
		}
		doc
			.font(line.strong ? 'Helvetica-Bold' : 'Helvetica')
			.fontSize(size)
			.fillColor(line.color ?? COLORS.ink)
			.text(line.label, labelX + 6, y + (line.strong ? 2 : 0), { width: labelW - 12 });
		doc.text(line.value, valueX, y + (line.strong ? 2 : 0), { width: valueW - 6, align: 'right' });
		doc.y = y + rowH;
	}
	doc.x = left;
}

export function paragraph(doc: Doc, text: string, options: { size?: number; color?: string } = {}) {
	doc
		.font('Helvetica')
		.fontSize(options.size ?? 10)
		.fillColor(options.color ?? COLORS.ink)
		.text(text, doc.page.margins.left, doc.y, { width: contentWidth(doc), lineGap: 2 });
}

/** Stamp "Page x of y" and the generator on every page. */
export function finalize(doc: Doc, footerLeft: string) {
	const range = doc.bufferedPageRange();
	for (let i = range.start; i < range.start + range.count; i++) {
		doc.switchToPage(i);
		const bottom = doc.page.height - doc.page.margins.bottom + 20;
		const oldBottom = doc.page.margins.bottom;
		doc.page.margins.bottom = 0;
		doc
			.font('Helvetica')
			.fontSize(7.5)
			.fillColor(COLORS.faint)
			.text(footerLeft, doc.page.margins.left, bottom, {
				width: contentWidth(doc) / 2,
				lineBreak: false
			});
		doc.text(
			`Page ${i - range.start + 1} of ${range.count}`,
			doc.page.margins.left + contentWidth(doc) / 2,
			bottom,
			{
				width: contentWidth(doc) / 2,
				align: 'right',
				lineBreak: false
			}
		);
		doc.page.margins.bottom = oldBottom;
	}
}

export function render(doc: Doc): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		doc.on('data', (c: Buffer) => chunks.push(c));
		doc.on('end', () => resolve(Buffer.concat(chunks)));
		doc.on('error', reject);
		doc.end();
	});
}

export function pdfResponse(body: Buffer, filename: string, download = false): Response {
	const safe = filename.replace(/[^\w.-]+/g, '-');
	return new Response(new Uint8Array(body), {
		headers: {
			'content-type': 'application/pdf',
			'content-length': String(body.length),
			'content-disposition': `${download ? 'attachment' : 'inline'}; filename="${safe}"`,
			'cache-control': 'private, no-store'
		}
	});
}

export function generatedBy(fair: Fair) {
	return `${fair.name} · Generated by Fairbarn v${__APP_VERSION__} on ${new Date().toLocaleDateString('en-US')}`;
}
