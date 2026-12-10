import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const DATABASE_URL =
	process.env.E2E_DATABASE_URL ?? 'postgres://fairbarn:fairbarn@localhost:5432/fairbarn_test';

export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '**/*.e2e.ts',
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	globalSetup: './tests/e2e/global-setup.ts',
	expect: { timeout: process.env.CI ? 10_000 : 5_000 },
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure',
		serviceWorkers: 'block',
		launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined }
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: 'node build',
		port: PORT,
		reuseExistingServer: !process.env.CI,
		env: { PORT: String(PORT), ORIGIN: `http://localhost:${PORT}`, DATABASE_URL },
		stdout: 'pipe'
	}
});
