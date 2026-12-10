// Capture the README screenshots from a running server loaded with demo data.
//
//   npm run db:seed -- --reset && npm run build && node build &
//   CHROMIUM_PATH=/path/to/chrome BASE_URL=http://localhost:3000 npm run screenshots
//
// Statement and invoice PDFs are rendered with pdftoppm (poppler-utils) when it is installed.
import { chromium, devices } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const out = new URL('../docs/screenshots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/** @param {import('playwright').BrowserContextOptions} options */
async function signedIn(options) {
	const ctx = await browser.newContext({ serviceWorkers: 'block', ...options });
	const page = await ctx.newPage();
	await page.goto(`${base}/login`);
	await page.fill('#email', 'admin@fairbarn.test');
	await page.fill('#password', process.env.DEMO_PASSWORD ?? 'fairbarn-demo');
	await page.click('button:has-text("Sign in")');
	await page.waitForURL('**/dashboard');
	return { ctx, page };
}

const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
/** @type {(page: import('playwright').Page, name: string) => Promise<Buffer>} */
const shot = (page, name) => page.screenshot({ path: join(out, `${name}.png`) });

{
	const { ctx, page } = await signedIn(desktop);
	await page.goto(`${base}/dashboard`);
	await shot(page, 'dashboard');

	await page.goto(`${base}/sale`);
	await page.waitForTimeout(400);
	await shot(page, 'sale-clerk');

	await page.goto(`${base}/ring`);
	await page.getByRole('button', { name: 'Market Swine' }).click();
	await page
		.locator('aside button')
		.filter({ hasText: /6 head/ })
		.first()
		.click();
	// Show a class mid-placing: three animals placed, the rest still in the ring.
	await page.getByRole('button', { name: 'Clear' }).click();
	for (let i = 0; i < 3; i++) await page.locator('section ul button').first().click();
	await page.waitForTimeout(300);
	await shot(page, 'ring-clerk');

	await page.goto(`${base}/statements`);
	const href = await page.locator('a[href^="/statements/"]').first().getAttribute('href');
	await page.goto(`${base}${href}`);
	await shot(page, 'statement');

	// Printable documents
	try {
		const dir = mkdtempSync(join(tmpdir(), 'fairbarn-pdf-'));
		const id = (href ?? '').split('/').pop();
		for (const [url, name] of [
			[`/pdf/statements?exhibitor=${id}`, 'statement-pdf'],
			['/pdf/invoices?buyer=2', 'invoice-pdf']
		]) {
			const res = await page.request.get(`${base}${url}`);
			const file = join(dir, `${name}.pdf`);
			writeFileSync(file, await res.body());
			execFileSync('pdftoppm', [
				'-png',
				'-r',
				'110',
				'-f',
				'1',
				'-l',
				'1',
				'-singlefile',
				file,
				join(out, name)
			]);
		}
	} catch (err) {
		console.warn('Skipping PDF screenshots:', err instanceof Error ? err.message : err);
	}
	await ctx.close();
}

{
	const ctx = await browser.newContext({
		viewport: { width: 1600, height: 900 },
		deviceScaleFactor: 2
	});
	const page = await ctx.newPage();
	await page.goto(`${base}/board`);
	await page.waitForTimeout(1200);
	await shot(page, 'sale-board');
	await ctx.close();
}

{
	const { ctx, page } = await signedIn({ ...devices['iPhone 13'] });
	await page.goto(`${base}/scale`);
	await page.waitForTimeout(800);
	await page.getByTestId('tag-input').fill('S1');
	const first = page.locator('button.font-mono').first();
	await first.click();
	await page.getByTestId('weight-input').fill('227');
	await page.waitForTimeout(200);
	await shot(page, 'scale-out-of-limits');
	await ctx.close();
}

{
	const ctx = await browser.newContext({ ...devices['iPhone 13'] });
	const page = await ctx.newPage();
	await page.goto(`${base}/addon/5`);
	await page.getByRole('button', { name: '$100' }).click();
	await page.getByLabel(/Your name/).fill('Grandma June');
	await page.evaluate(() => /** @type {HTMLElement | null} */ (document.activeElement)?.blur());
	await page.waitForTimeout(400);
	await shot(page, 'addon-phone');
	await ctx.close();
}

await browser.close();
console.log('Screenshots written to docs/screenshots/');
