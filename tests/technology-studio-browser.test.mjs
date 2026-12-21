import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const data = {
	examples: [
		{
			question: 'How should I test access?',
			keywords: ['access'],
			reply: 'Check the synthetic access fixture.'
		}
	],
	fallback: 'Use a synthetic question.'
};

test('hydrated Technology Studio enables sending suggestions, paste and typed input', async (t) => {
	let markup = '';
	const entry = '\0technology-studio-test-entry';
	const cache = mkdtempSync(join(tmpdir(), 'flihub-technology-studio-'));
	let vite;
	let browser;
	t.after(async () => {
		await browser?.close();
		await vite?.close();
		rmSync(cache, { recursive: true, force: true });
	});
	vite = await createServer({
		configFile: false,
		cacheDir: cache,
		optimizeDeps: { include: ['@lucide/svelte', 'cn', 'tailwind-variants'] },
		plugins: [
			tailwindcss(),
			svelte(),
			{
				name: 'technology-studio-test',
				resolveId(id) {
					if (id === '/technology-studio-test.js') return entry;
				},
				load(id) {
					if (id === entry)
						return `
							import '/src/routes/layout.css';
							import { hydrate } from 'svelte';
							import Page from '/src/routes/development/technology/+page.svelte';
							hydrate(Page, { target: document.getElementById('app'), props: { data: ${JSON.stringify(data)} } });
							window.studioHydrated = true;
						`;
				},
				configureServer(server) {
					server.middlewares.use((request, response, next) => {
						if (request.url !== '/') return next();
						response.setHeader('content-type', 'text/html');
						response.end(
							`<!doctype html><html><body><div id="app">${markup}</div><script type="module" src="/technology-studio-test.js"></script></body></html>`
						);
					});
				}
			}
		],
		resolve: {
			alias: { $lib: fileURLToPath(new URL('../src/lib', import.meta.url)) }
		},
		server: { host: '127.0.0.1', port: 0, strictPort: true, hmr: false, watch: null },
		appType: 'custom'
	});
	const { default: Page } = await vite.ssrLoadModule(
		'/src/routes/development/technology/+page.svelte'
	);
	const { render } = await vite.ssrLoadModule('svelte/server');
	markup = render(Page, { props: { data } }).body;
	await vite.listen();

	browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
	const context = await browser.newContext({
		permissions: ['clipboard-read', 'clipboard-write']
	});
	const page = await context.newPage();
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto(vite.resolvedUrls.local[0]);
	await page.waitForFunction(() => window.studioHydrated === true, null, { timeout: 60000 });

	const question = page.getByRole('textbox', { name: 'Ask FliAgent' });
	const send = page.getByRole('button', { name: 'Send', exact: true });
	const heading = page.getByRole('heading', { name: 'FliAgent', exact: true });
	const headingIcon = heading.locator('svg.lucide-bot[aria-hidden="true"]');
	assert.equal(await headingIcon.count(), 1);
	assert.equal(await headingIcon.getAttribute('stroke'), 'currentColor');
	assert.equal(await send.isDisabled(), true);

	await page.getByRole('button', { name: data.examples[0].question }).click();
	assert.equal(await question.inputValue(), data.examples[0].question);
	await send.waitFor({ state: 'visible' });
	assert.equal(await send.isEnabled(), true);
	await send.click();
	assert.equal(await question.inputValue(), '');
	assert.equal(await send.isDisabled(), true);
	assert.equal(await page.getByText(data.examples[0].reply).count(), 1);
	const reply = page.getByText('FliAgent · Offline simulated response', { exact: true });
	const replyIcon = reply.locator('svg.lucide-bot[aria-hidden="true"]');
	assert.equal(await replyIcon.count(), 1);
	const iconColors = () =>
		replyIcon.evaluate((icon) => ({
			stroke: getComputedStyle(icon).stroke,
			text: getComputedStyle(icon.parentElement).color
		}));
	const light = await iconColors();
	assert.equal(light.stroke, light.text);
	await page.evaluate(() => document.documentElement.classList.add('dark'));
	const dark = await iconColors();
	assert.equal(dark.stroke, dark.text);
	assert.notEqual(dark.text, light.text);

	await page.evaluate(() => navigator.clipboard.writeText('Pasted synthetic question'));
	await question.focus();
	await page.keyboard.press('Control+V');
	assert.equal(await question.inputValue(), 'Pasted synthetic question');
	assert.equal(await send.isEnabled(), true);
	await page.getByRole('button', { name: 'Clear conversation' }).click();
	assert.equal(await question.inputValue(), '');
	assert.equal(await send.isDisabled(), true);

	await question.pressSequentially('Typed synthetic question');
	assert.equal(await send.isEnabled(), true);
	await question.press('Enter');
	assert.equal(await question.inputValue(), '');
	assert.equal(await send.isDisabled(), true);
	assert.equal(await page.getByText(data.fallback).count(), 1);

	await question.fill('   ');
	assert.equal(await send.isDisabled(), true);
	await page.getByRole('button', { name: data.examples[0].question }).click();
	assert.equal(await send.isEnabled(), true);
	await question.fill('');
	assert.equal(await send.isDisabled(), true);
	assert.equal(await headingIcon.getAttribute('stroke'), 'currentColor');
	assert.deepEqual(errors, []);
});
