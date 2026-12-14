// Run after npm run build. Only the disposable preview is closed by this test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { load } from '../src/routes/group-strategy/+page.server.ts';

test('legacy strategy redirects preserve the corporate destination for both session states', () => {
	for (const [user, location] of [
		[null, '/'],
		[{ id: 'fixture' }, '/corporate']
	]) {
		assert.throws(() => load({ locals: { user } }), { status: 307, location });
	}
});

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
		page.setDefaultTimeout(6000);
		await page.goto(width === 768 ? url + 'group-strategy' : url, { waitUntil: 'networkidle' });
		assert.equal(page.url(), url);
		assert.match(await page.title(), /^FG Sports & Media Group Inc/);
		assert.equal(await page.locator('meta[name=description]').count(), 1);
		const login = page.getByRole('link', { name: 'Sign in' });
		assert.equal(await login.getAttribute('href'), '/login');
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
		const explore = page.getByRole('link', { name: 'Explore FliHub' });
		assert.equal(await explore.count(), 0);
		await buttons.first().click();
		const motion = () =>
			explore.evaluate((el) => {
				const style = getComputedStyle(el);
				return [style.animationDuration, style.animationPlayState, style.opacity];
			});
		if (width === 1280) {
			await page.mouse.move(0, 0);
			assert.deepEqual(await motion(), ['4s', 'running', '1']);
			await explore.hover();
			assert.deepEqual(await motion(), ['4s', 'paused', '1']);
			await page.mouse.move(0, 0);
			await explore.focus();
			assert.deepEqual(await motion(), ['4s', 'paused', '1']);
		} else assert.equal(await explore.evaluate((el) => getComputedStyle(el).animationName), 'none');
		await explore.press('Enter');
		await page.waitForURL(url + 'flihub');
		await page.getByRole('heading', { name: 'Organization Design Studio' }).waitFor();
		assert.match(await page.title(), /^FliHub/);
		assert.equal(await login.getAttribute('href'), '/login');
		const register = page.getByRole('link', { name: 'Create account' });
		assert.equal(await register.getAttribute('href'), '/register');
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		const button = (name) => page.getByRole('button', { name, exact: true });
		await button('Next').click();
		await button('Previous').click();
		await page.locator('.activity-badge').first().click();
		await button('Try a demo').click();
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('button', { name: 'Close' }).click();
		// Exercise both directions of the centered connector and the stacked side rail.
		for (const department of await page.locator('.overview-branches button').all()) {
			await department.press('Enter');
			const link = page.locator('.detail-link');
			const panel = page.locator('.overview-detail');
			const [source, path, target] = await Promise.all([
				department.boundingBox(),
				link.boundingBox(),
				panel.boundingBox()
			]);
			const center = (box) => box.x + box.width / 2;
			assert.ok(Math.abs(path.y + path.height - target.y) < 1);
			assert.ok(Math.abs(center(target) - width / 2) < 1);
			if (width >= 1024) {
				assert.ok(Math.abs(path.y - source.y - source.height) < 1);
				assert.ok(Math.abs(path.x - Math.min(center(source), center(target))) < 1);
				assert.ok(Math.abs(path.x + path.width - Math.max(center(source), center(target))) < 1);
			} else {
				assert.ok(Math.abs(path.x - center(target)) < 1);
				assert.ok(path.x + path.width > source.x + source.width);
			}
			const tone = await department.evaluate((el) => getComputedStyle(el).color);
			assert.equal(
				await link.evaluate((el) => getComputedStyle(el, '::before').borderBottomColor),
				tone
			);
			assert.equal(
				await panel
					.locator('.feature svg')
					.first()
					.evaluate((el) => getComputedStyle(el).color),
				tone
			);
		}
		await button('Events & Competition').click();
		await button('Open event setup and estimate').click();
		await page.getByText('Illustrative monthly estimate', { exact: true }).waitFor();
		await button('Organization').click();
		await button('Build your own organization').click();
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		await button('Review Optional features').click();
		const estimate = dialog.getByText(/planned features ×/).first();
		const before = await estimate.textContent();
		await dialog.locator('button[aria-pressed]').first().click();
		assert.notEqual(await estimate.textContent(), before);
		await dialog.getByRole('button', { name: 'Close' }).click();
		await page.getByRole('link', { name: 'Group overview' }).click();
		await page.waitForURL(url);
		await page.getByRole('heading', { name: 'One group. Connected businesses.' }).waitFor();
		if (width === 1280) {
			await login.click();
			await page.getByRole('heading', { name: 'Sign in to FliHub' }).waitFor();
			await page.goto(url + 'flihub');
			await register.click();
			await page.getByRole('heading', { name: 'Create your FliHub account' }).waitFor();
		}
		await page.close();
	}
	// Supply a synthetic view model to the client only. No credentials or account requests.
	const app = await browser.newPage();
	app.setDefaultTimeout(6000);
	await app.route(
		(request) =>
			['/__data.json', '/flihub/__data.json', '/corporate/__data.json'].includes(request.pathname),
		async (route) => {
			const response = await route.fetch();
			const json = await response.json();
			const data = json.nodes?.[0]?.data;
			// SvelteKit can reuse the layout and omit its payload on prefetch.
			if (!data) return route.fulfill({ response });
			data[0].user = data.length;
			data.push(
				{ name: data.length + 1, email: data.length + 2 },
				'Fixture',
				'fixture@example.invalid'
			);
			await route.fulfill({ response, json });
		}
	);
	await app.goto(url + 'flihub', { waitUntil: 'networkidle' });
	await app.getByRole('link', { name: 'Group overview' }).click();
	await app
		.getByRole('heading', { name: 'Your organization. Your competition. One place to run it.' })
		.waitFor();
	assert.equal(app.url(), url);
	await app.goto(url + 'corporate', { waitUntil: 'networkidle' });
	await app.getByRole('link', { name: 'Explore FliHub' }).click();
	await app.waitForURL(url + 'flihub');
	assert.equal(
		await app.getByRole('link', { name: 'Group overview' }).getAttribute('href'),
		'/corporate'
	);
	await app.getByRole('link', { name: 'Group overview' }).click();
	await app.waitForURL(url + 'corporate');
	assert.equal(await app.getByRole('link', { name: 'App home' }).getAttribute('href'), '/');
	await app.close();
	assert.equal(backgrounds.size, 2);
	assert.deepEqual(errors, []);
});
