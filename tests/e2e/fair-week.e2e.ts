import { expect, test, type Page } from '@playwright/test';
import { resetDatabase } from './db';

/**
 * One fair week, start to finish, against a fresh database:
 * setup → entries → weigh-in (with an out-of-limits animal and an offline weigh-in) →
 * placings → sale order → the sale with the live board → add-ons → statements and PDFs.
 */
test.describe.configure({ mode: 'serial' });

// Each step builds on the one before, so a retry starts the whole week again from an empty database.
test.beforeAll(async () => {
	await resetDatabase();
});

const ADMIN = { email: 'office.manager@fair.test', password: 'hay-bales-2026' };

/**
 * Volunteers use old phones. Slow the CPU and make every IndexedDB callback arrive 250 ms late,
 * so code that assumes storage is instant fails here rather than at the scale.
 */
async function slowPhone(page: Page) {
	await page.addInitScript(() => {
		const delay = 250;
		for (const proto of [IDBRequest.prototype, IDBTransaction.prototype]) {
			proto.addEventListener = function (
				this: EventTarget,
				type: string,
				listener: EventListenerOrEventListenerObject | null,
				options?: boolean | AddEventListenerOptions
			) {
				if (!listener || !['success', 'complete'].includes(type)) {
					return EventTarget.prototype.addEventListener.call(this, type, listener, options);
				}
				const late = (event: Event) =>
					setTimeout(() => {
						if (typeof listener === 'function') listener.call(this, event);
						else listener.handleEvent(event);
					}, delay);
				return EventTarget.prototype.addEventListener.call(this, type, late, options);
			};
		}
	});
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}

async function signIn(page: Page) {
	await page.goto('/login');
	await page.getByLabel('Email').fill(ADMIN.email);
	await page.getByLabel('Password').fill(ADMIN.password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/dashboard/);
}

test('first run sets up the fair and the administrator', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/setup/);
	await page.getByLabel('Fair name').fill('Test County Fair');
	await page.getByLabel('Year').fill('2026');
	await page.getByLabel('Your name').fill('Morgan Office');
	await page.getByLabel('Email').fill(ADMIN.email);
	await page.getByLabel('Password').fill(ADMIN.password);
	await page.getByRole('button', { name: 'Create fair and sign in' }).click();
	await expect(page).toHaveURL(/\/dashboard\?welcome=1/);
	await expect(page.getByRole('heading', { name: 'Test County Fair 2026' })).toBeVisible();
});

test('the setup page is closed once an administrator exists', async ({ page }) => {
	await page.goto('/setup');
	await expect(page).toHaveURL(/\/login/);
});

test('staff pages require sign-in', async ({ page }) => {
	await page.goto('/statements');
	await expect(page).toHaveURL(/\/login\?next=%2Fstatements/);
});

test('entries can be imported from a spreadsheet', async ({ page }) => {
	await signIn(page);
	await page.goto('/import');
	const csv = [
		'exhibitor_number,first_name,last_name,club,species,ear_tag',
		'201,Avery,Hughes,Prairie Hustlers 4-H,Market Swine,S-100',
		'202,Blake,Ortiz,Willow Creek FFA,Market Swine,S-200',
		'203,Cora,Nguyen,Clover Valley 4-H,Market Swine,S-300'
	].join('\n');
	await page.getByLabel('…or paste rows').fill(csv);
	await page.getByRole('button', { name: 'Preview import' }).click();
	await expect(page.getByText('3 animals ready')).toBeVisible();
	await page.getByRole('button', { name: 'Import 3 animals' }).click();
	await expect(page.getByText('Imported 3 animals and 3 new exhibitors.')).toBeVisible();
});

test('an exhibitor and animal can be added by hand', async ({ page }) => {
	await signIn(page);
	await page.goto('/exhibitors');
	await page.getByRole('button', { name: 'Add exhibitor' }).click();
	await page.getByLabel('First name').fill('Dana');
	await page.getByLabel('Last name').fill('Kim');
	await page.getByLabel('Club or chapter').fill('Busy Beavers 4-H');
	await page.getByRole('button', { name: 'Create and add animals' }).click();
	await expect(page.getByRole('heading', { name: 'Dana Kim' })).toBeVisible();
	await page.getByLabel('Species').selectOption({ label: 'Market Swine' });
	await page.getByLabel('Ear tag').fill('s 400');
	await page.getByRole('button', { name: 'Add' }).click();
	await expect(page.getByText('Animal S400 added.')).toBeVisible();
});

test('the weigh-in station flags animals outside class limits, even offline', async ({
	page,
	context
}) => {
	await signIn(page);
	await slowPhone(page);
	await page.goto('/scale');
	await expect(page.getByText(/4 animals on this device/)).toBeVisible();

	const weigh = async (tag: string, weight: string) => {
		await page.getByTestId('tag-input').fill(tag);
		await page.getByTestId('tag-input').press('Enter');
		await expect(page.getByTestId('animal-card')).toBeVisible();
		await page.getByTestId('weight-input').fill(weight);
	};

	await weigh('S100', '262');
	await expect(page.getByTestId('verdict')).toContainText('Made weight · Medium');
	await page.getByTestId('record-weight').click();

	await weigh('s-200', '241');
	await expect(page.getByTestId('verdict')).toContainText('Light');
	await page.getByTestId('record-weight').click();

	await weigh('S300', '226');
	await expect(page.getByTestId('verdict')).toContainText('OUT OF LIMITS');
	await expect(page.getByTestId('verdict')).toContainText('Under the 230 lb minimum by 4 lb');
	await page.getByTestId('record-weight').click();
	await expect(page.getByTestId('record-weight')).toContainText('Tap again');
	await page.getByTestId('record-weight').click();

	// Lose signal: the weight is kept on the device and uploaded later.
	await context.setOffline(true);
	await weigh('S400', '284');
	await page.getByTestId('record-weight').click();
	await expect(page.getByTestId('sync-indicator')).toContainText('Offline');
	await expect(page.getByText('On device').first()).toBeVisible();

	await context.setOffline(false);
	await page.getByTestId('sync-indicator').click();
	await expect(page.getByTestId('sync-indicator')).toContainText('All synced', { timeout: 15_000 });
	await expect(page.getByText('Saved')).toHaveCount(4);

	await page.goto('/animals?status=out_of_limits');
	await expect(page.getByRole('link', { name: 'S300' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'S100' })).toHaveCount(0);
});

test('the ring clerk places a class and picks champions', async ({ page }) => {
	await signIn(page);
	await slowPhone(page);
	await page.goto('/ring');
	await page.getByRole('button', { name: 'Market Swine' }).click();
	await page.getByRole('button', { name: /Medium/ }).click();
	await page.getByRole('button', { name: /S100/ }).click();
	await page.getByTestId('save-placings').click();
	await expect(page.getByText('Medium placings saved.')).toBeVisible();

	await page.getByRole('button', { name: /Light/ }).click();
	await page.getByRole('button', { name: /S200/ }).click();
	await page.getByTestId('save-placings').click();

	await page.getByRole('button', { name: /Heavy/ }).click();
	await page.getByRole('button', { name: /S400/ }).click();
	await page.getByTestId('save-placings').click();

	await page
		.getByLabel('Grand champion')
		.selectOption({ label: 'S100 · Avery Hughes (Medium #1)' });
	await page.getByLabel('Reserve champion').selectOption({ label: 'S400 · Dana Kim (Heavy #1)' });
	await page.getByRole('button', { name: 'Save champions' }).click();
	await expect(page.getByTestId('sync-indicator')).toContainText('All synced', { timeout: 15_000 });
});

test('the sale order puts champions first and leaves out animals that missed weight', async ({
	page
}) => {
	await signIn(page);
	await page.goto('/sale-order');
	page.once('dialog', (d) => d.accept());
	await page.getByRole('button', { name: 'Build sale order' }).click();
	await expect(page.getByText('Sale order built: 3 lots.')).toBeVisible();
	await expect(page.getByText('1 out of weight limits')).toBeVisible();
	const rows = page.locator('tbody tr');
	await expect(rows.nth(0)).toContainText('Avery Hughes');
	await expect(rows.nth(0)).toContainText('Grand Champion');
	await expect(rows.nth(1)).toContainText('Dana Kim');
	await expect(rows.nth(2)).toContainText('Blake Ortiz');
});

test('selling a lot updates the live sale board', async ({ page, browser }) => {
	await signIn(page);
	const board = await (await browser.newContext()).newPage();
	await board.goto('/board');
	await expect(board.getByTestId('board-current')).toContainText('Welcome to the sale');

	await page.goto('/sale');
	await page.getByRole('button', { name: /Avery Hughes/ }).click();
	await page.getByRole('button', { name: 'Put on board' }).click();
	await expect(board.getByTestId('board-current')).toContainText('Avery Hughes');

	await page.getByTestId('bid-input').fill('12.50');
	await expect(board.getByTestId('board-bid')).toContainText('$12.50');

	await page.getByRole('button', { name: 'New buyer' }).click();
	await page.getByLabel('Name', { exact: true }).fill('Lee Jensen');
	await page.getByLabel('Business').fill('Prairie Feed & Supply');
	await page.getByRole('button', { name: 'Add buyer' }).click();
	await expect(page.getByText('#1 Prairie Feed & Supply')).toBeVisible();

	await page.getByTestId('sold-button').click();
	await expect(
		page.getByText('Sold $12.50/lb = $3,275.00 to #1 Prairie Feed & Supply')
	).toBeVisible();
	await expect(board.getByTestId('board-current')).toContainText('SOLD');
	await expect(board.getByTestId('board-current')).toContainText('Prairie Feed & Supply');
	await expect(board.getByTestId('board-total')).toContainText('$3,275');
	await board.context().close();
});

test('a family member can pledge an add-on from home, and the office confirms it', async ({
	page,
	browser
}) => {
	const family = await (await browser.newContext()).newPage();
	await family.goto('/addon');
	await family.getByLabel('Search lots').fill('Avery');
	await family.getByRole('link', { name: /Avery Hughes/ }).click();
	await family.getByRole('button', { name: '$100' }).click();
	await family.getByLabel(/Your name/).fill('Grandma Hughes');
	await family.getByLabel('Email').fill('grandma@example.com');
	await family.getByRole('button', { name: 'Pledge $100.00' }).click();
	await expect(family.getByRole('heading', { name: 'Thank you!' })).toBeVisible();
	await family.context().close();

	await signIn(page);
	await page.goto('/addons');
	await expect(page.getByText('Online pledges waiting for review (1)')).toBeVisible();
	await page.getByRole('button', { name: 'Confirm' }).click();
	await expect(page.getByText(/Add-on confirmed/)).toBeVisible();
});

test('statements net the sale and add-ons less commission, and documents render', async ({
	page
}) => {
	await signIn(page);
	await page.goto('/statements');
	await page.getByRole('link', { name: 'Hughes, Avery' }).click();
	// $3,275.00 sale + $100 add-on − 5% commission on both ($163.75 + $5.00)
	await expect(page.getByTestId('net-check')).toHaveText('$3,206.25');

	for (const path of [
		'/pdf/statements',
		'/pdf/invoices',
		'/pdf/letters',
		'/pdf/ring-sheets',
		'/pdf/sale-order'
	]) {
		const res = await page.request.get(path);
		expect(res.status(), path).toBe(200);
		expect(res.headers()['content-type']).toBe('application/pdf');
		expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
	}
	const csv = await page.request.get('/export/sales.csv');
	expect(await csv.text()).toContain('Prairie Feed & Supply');
});

test('the health endpoint reports version and build', async ({ request }) => {
	const res = await request.get('/api/health');
	expect(res.ok()).toBe(true);
	const body = (await res.json()) as { status: string; version: string; database: string };
	expect(body).toMatchObject({ status: 'ok', database: 'ok' });
	expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
});
