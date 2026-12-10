import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
	version: string;
};

function gitSha(): string {
	if (process.env.GIT_SHA) return process.env.GIT_SHA.slice(0, 7);
	try {
		return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return 'unknown';
	}
}

/**
 * Build metadata. CI sets BUILD_NUMBER (the workflow run number) and GIT_SHA;
 * local builds fall back to "dev" and the checked-out commit.
 */
const build = {
	version: pkg.version,
	number: process.env.BUILD_NUMBER ?? 'dev',
	sha: gitSha(),
	date: process.env.BUILD_DATE ?? new Date().toISOString()
};

export default defineConfig({
	define: {
		__APP_VERSION__: JSON.stringify(build.version),
		__BUILD_NUMBER__: JSON.stringify(build.number),
		__GIT_SHA__: JSON.stringify(build.sha),
		__BUILD_DATE__: JSON.stringify(build.date)
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({ precompress: true }),
			version: { name: `${build.version}+${build.number}.${build.sha}` },
			csrf: { trustedOrigins: [] }
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'unit',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
