import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import { chromium } from 'playwright';
import {
	createOrg,
	registerUser,
	registerVerifiedUser,
	superuserClient,
	PB_URL
} from './helpers.mjs';

test('platform access follows the audited grant on each request', async (t) => {
	const operator = await superuserClient();
	const applicant = await registerUser('applicant@example.com', 'Applicant');
	const ordinary = await registerUser('ordinary@example.com', 'Ordinary');
	const owner = await registerVerifiedUser('owner@example.com', 'Owner');
	await createOrg(owner, 'Owner test organization');

	const account = applicant.authStore.record.id;
	const change = (client, action, target = account) =>
		client.send(`/api/flihub/platform-admin/${action}/${target}`, { method: 'POST' });
	const isDenied = (error) => [401, 403, 404].includes(error.status);
	await assert.rejects(change(applicant, 'grant'), isDenied);
	await assert.rejects(change(owner, 'grant'), isDenied);
	await assert.rejects(applicant.collection('platform_admin_grants').create({ account }), isDenied);
	await assert.rejects(operator.collection('platform_admin_grants').create({ account }), isDenied);

	const origin = 'http://127.0.0.1:5187';
	const vite = spawn(
		process.execPath,
		[
			'node_modules/vite/bin/vite.js',
			'dev',
			'--host',
			'127.0.0.1',
			'--port',
			'5187',
			'--strictPort'
		],
		{
			env: { ...process.env, POCKETBASE_URL: PB_URL },
			stdio: ['ignore', 'ignore', 'inherit']
		}
	);
	t.after(async () => {
		if (vite.exitCode === null && vite.signalCode === null) {
			vite.kill();
			await once(vite, 'exit');
		}
	});
	for (let attempt = 0; attempt < 100; attempt++) {
		if (vite.exitCode !== null) assert.fail('Test Vite server exited.');
		const response = await fetch(origin + '/@vite/client').catch(() => null);
		if (response?.ok) break;
		if (attempt === 99) assert.fail('Test Vite server did not start.');
		await new Promise((resolve) => setTimeout(resolve, 100));
	}

	const browser = await chromium.launch();
	t.after(() => browser.close());
	async function session(client) {
		const context = await browser.newContext();
		const cookie = client.authStore.exportToCookie({}, 'pb_auth').split(';')[0];
		await context.addCookies([
			{ name: 'pb_auth', value: cookie.slice('pb_auth='.length), url: origin }
		]);
		return context.newPage();
	}
	const applicantPage = await session(applicant);
	const ordinaryPage = await session(ordinary);
	const ownerPage = await session(owner);
	const adminLink = (page) => page.getByRole('link', { name: 'Admin', exact: true });
	for (const page of [applicantPage, ordinaryPage, ownerPage]) {
		assert.equal((await page.goto(origin)).status(), 200);
		assert.equal(await adminLink(page).count(), 0);
		assert.equal((await page.goto(origin + '/admin')).status(), 403);
	}

	assert.deepEqual(await change(operator, 'grant'), { outcome: 'changed' });
	assert.deepEqual(await change(operator, 'grant'), { outcome: 'unchanged' });
	await assert.rejects(change(operator, 'grant', 'missingaccount1'), { status: 404 });
	await assert.rejects(change(applicant, 'grant', ordinary.authStore.record.id), isDenied);
	await assert.rejects(applicant.collection('platform_admin_audit').getList(), isDenied);
	assert.equal((await ordinary.collection('platform_admin_grants').getList()).items.length, 0);

	await applicantPage.goto(origin);
	assert.equal(await adminLink(applicantPage).count(), 1);
	const headerLinks = await applicantPage.locator('header a:visible').allTextContents();
	assert.ok(headerLinks.indexOf('FliHub') < headerLinks.indexOf('Admin'));
	assert.equal(headerLinks[headerLinks.indexOf('Admin') + 1], 'Activities');
	await adminLink(applicantPage).click();
	await applicantPage.waitForURL(origin + '/admin');
	await applicantPage.getByRole('heading', { name: 'Platform Administration' }).waitFor();
	for (const page of [ordinaryPage, ownerPage]) {
		assert.equal((await page.goto(origin + '/admin')).status(), 403);
	}

	assert.deepEqual(await change(operator, 'revoke'), { outcome: 'changed' });
	assert.equal((await applicantPage.reload()).status(), 403);
	await applicantPage.goto(origin);
	assert.equal(await adminLink(applicantPage).count(), 0);

	const audit = await operator.collection('platform_admin_audit').getFullList();
	assert.deepEqual(
		audit.map(({ actor, target, action, outcome }) => [actor, target, action, outcome]).sort(),
		[
			[operator.authStore.record.id, account, 'grant', 'changed'],
			[operator.authStore.record.id, account, 'grant', 'unchanged'],
			[operator.authStore.record.id, account, 'revoke', 'changed'],
			[operator.authStore.record.id, 'missingaccount1', 'grant', 'account_missing']
		].sort()
	);
	await assert.rejects(operator.collection('platform_admin_audit').delete(audit[0].id), isDenied);
});
