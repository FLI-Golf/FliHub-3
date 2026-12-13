// Run after npm run build. Only the disposable preview is closed by this test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

test('public strategy navigation, keyboard selection and responsive themes', async (t) => {
	const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
	t.after(() => server.close());
	const browser = await chromium.launch();
	t.after(() => browser.close());
	const url = server.resolvedUrls.local[0];
	const errors = [];
	const backgrounds = new Set();
	for (const [width, colorScheme] of [
		[1280, 'light'],
		[768, 'dark'],
		[320, 'dark']
	]) {
		const page = await browser.newPage({
			viewport: { width, height: 850 },
			colorScheme,
			reducedMotion: width === 1280 ? 'no-preference' : 'reduce'
		});
		page.on('pageerror', (error) => errors.push(error.message));
		await page.goto(url, { waitUntil: 'networkidle' });
		const login = page.getByRole('link', { name: 'Sign in' });
		assert.equal(await login.getAttribute('href'), '/login');
		await page.getByRole('link', { name: 'Group Strategy' }).click();
		await page.waitForURL(url + 'group-strategy', { waitUntil: 'networkidle' });
		await page.getByRole('heading', { name: 'One group. Connected businesses.' }).waitFor();
		assert.equal(await login.getAttribute('href'), '/login');
		backgrounds.add(
			await page.locator('.landing').evaluate((el) => getComputedStyle(el).backgroundColor)
		);
		const names = ['FLIHUB', 'FLI Fantasy & Gaming', 'FLI Golf League', 'FLI Golf Apparel'];
		const buttons = page.getByRole('button');
		assert.deepEqual(await buttons.allInnerTexts(), names);
		if (width !== 1280) {
			assert.equal(
				await page.locator('.parent').evaluate((el) => getComputedStyle(el).animationName),
				'none'
			);
			const pathColor = () =>
				page
					.locator('.division')
					.last()
					.evaluate((el) => getComputedStyle(el, '::before').borderTopColor);
			const resting = await pathColor();
			await buttons.last().hover();
			assert.notEqual(await pathColor(), resting);
			assert.equal(await page.locator('[aria-pressed=true]').innerText(), names[0]);
			await page.mouse.move(0, 0);
			await buttons.last().focus();
			assert.notEqual(await pathColor(), resting);
		}
		await buttons.first().focus();
		for (const [i, name] of names.entries()) {
			if (i) await page.keyboard.press('Tab');
			await page.keyboard.press(i % 2 ? 'Space' : 'Enter');
			assert.equal(await page.locator('[aria-pressed=true]').innerText(), name);
			assert.equal(await page.locator('#business-detail h3').first().innerText(), name);
			assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		}
		assert.equal(await page.locator('ol li').count(), 3);
		await page.getByRole('link', { name: 'FliHub', exact: true }).click();
		await page.waitForURL(url);
		await page.close();
	}
	assert.equal(backgrounds.size, 2);
	assert.deepEqual(errors, []);
});
