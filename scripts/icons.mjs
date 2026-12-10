// Render PWA icons from static/favicon.svg with the preinstalled Playwright Chromium.
// Usage: npm run icons
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const svg = readFileSync(new URL('../static/favicon.svg', import.meta.url), 'utf8');
const targets = [
	{ file: 'icon-192.png', size: 192, pad: 0.12, bg: '#fafaf9', radius: 0.2 },
	{ file: 'icon-512.png', size: 512, pad: 0.12, bg: '#fafaf9', radius: 0.2 },
	{ file: 'icon-maskable-512.png', size: 512, pad: 0.24, bg: '#fdf4f3', radius: 0 },
	{ file: 'apple-touch-icon.png', size: 180, pad: 0.14, bg: '#fdf4f3', radius: 0 }
];

// CHROMIUM_PATH lets you point at a system Chromium instead of a Playwright download.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();
for (const t of targets) {
	const inner = Math.round(t.size * (1 - t.pad * 2));
	await page.setViewportSize({ width: t.size, height: t.size });
	await page.setContent(
		`<html><body style="margin:0;background:transparent"><div style="width:${t.size}px;height:${t.size}px;display:grid;place-items:center;background:${t.bg};border-radius:${t.radius * 100}%">` +
			svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `) +
			'</div></body></html>'
	);
	await page.screenshot({ path: `static/icons/${t.file}`, omitBackground: true });
	console.log('wrote', t.file);
}
await browser.close();
