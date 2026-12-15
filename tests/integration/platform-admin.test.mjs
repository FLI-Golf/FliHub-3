import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import test from 'node:test';
import { chromium } from 'playwright';
import {
	createOrg,
	newClient,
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
	const ownerOrg = await createOrg(owner, 'Owner test organization');
	const expected = [{ name: ownerOrg.name, type: null, setupStatus: 'Incomplete' }];
	for (let i = 0; i < 27; i++) {
		const name = `Platform directory fixture ${String(i).padStart(2, '0')}`;
		await operator.collection('organizations').create({
			name,
			template: 'league',
			onboarded: true
		});
		expected.push({ name, type: 'league', setupStatus: 'Complete' });
	}
	const charity = {
		name: 'Platform directory charity',
		type: 'charity-run-walk',
		setupStatus: 'Complete'
	};
	await operator.collection('organizations').create({
		name: charity.name,
		template: 'race-event',
		profile: charity.type,
		onboarded: true
	});
	expected.push(charity);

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
	const signedOutPage = await browser.newPage();
	const applicantPage = await session(applicant);
	const ordinaryPage = await session(ordinary);
	const ownerPage = await session(owner);
	const directory = origin + '/admin/organizations';
	const directoryData = directory + '/data';
	const pocketbaseDirectory = '/api/flihub/platform-admin/organizations';
	async function assertDirectoryDenied(page, signedOut = false) {
		const response = await page.request.get(directory, { maxRedirects: 0 });
		assert.equal(response.status(), signedOut ? 303 : 403);
		if (signedOut) {
			assert.equal(response.headers().location, '/login?next=%2Fadmin%2Forganizations');
		}
		const data = await page.request.get(directoryData);
		assert.equal(data.status(), signedOut ? 401 : 403);
		assert.doesNotMatch(await data.text(), /Platform directory fixture|Owner test organization/);
		const navigation = await page.request.get(directory + '/__data.json', { maxRedirects: 0 });
		const navigationData = await navigation.json();
		if (signedOut) {
			assert.equal(navigationData.type, 'redirect');
			assert.equal(navigationData.location, '/login?next=%2Fadmin%2Forganizations');
		} else {
			assert.equal(navigationData.type, 'data');
			assert.deepEqual(navigationData.nodes.at(-1), {
				type: 'error',
				error: { status: 403, message: 'Platform Administrator access is required.' }
			});
		}
	}

	await assertDirectoryDenied(signedOutPage, true);
	await assert.rejects(newClient().send(pocketbaseDirectory), isDenied);
	for (const client of [applicant, ordinary, owner]) {
		await assert.rejects(client.send(pocketbaseDirectory), isDenied);
	}
	for (const page of [applicantPage, ordinaryPage, ownerPage]) {
		await assertDirectoryDenied(page);
	}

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

	const regularOrganizations = (page) =>
		page
			.locator('header')
			.getByRole('link', { name: 'Organizations', exact: true })
			.filter({ visible: true });
	await applicantPage
		.locator('main')
		.getByRole('link', { name: 'Organizations', exact: true })
		.click();
	await applicantPage.waitForURL(directory);
	await applicantPage.getByRole('columnheader', { name: 'Setup status' }).waitFor();
	await applicantPage.getByRole('cell', { name: 'Not recorded' }).first().waitFor();
	await applicantPage.getByRole('link', { name: 'Next' }).click();
	await applicantPage.waitForURL(directory + '?page=2');
	await applicantPage.getByRole('link', { name: 'Previous' }).waitFor();

	const actual = [];
	let pageNumber = 1;
	for (;;) {
		const response = await applicantPage.request.get(directoryData + '?page=' + pageNumber);
		assert.equal(response.status(), 200);
		assert.equal(response.headers()['cache-control'], 'private, no-store');
		const { page, hasNext, organizations } = await response.json();
		assert.equal(page, pageNumber);
		for (const organization of organizations) {
			assert.deepEqual(Object.keys(organization).sort(), ['name', 'setupStatus', 'type']);
		}
		actual.push(...organizations);
		if (!hasNext) break;
		pageNumber++;
		assert.ok(pageNumber <= 30, 'Pagination should terminate.');
	}
	assert.ok(pageNumber > 1);
	const byName = (a, b) => a.name.localeCompare(b.name);
	const fixtureNames = new Set(expected.map(({ name }) => name));
	assert.deepEqual(
		actual.filter(({ name }) => fixtureNames.has(name)).sort(byName),
		expected.sort(byName)
	);
	assert.equal((await applicantPage.request.get(directoryData + '?page=0')).status(), 400);
	assert.equal((await applicant.collection('memberships').getList()).totalItems, 0);
	assert.equal((await applicant.collection('organizations').getList()).totalItems, 0);
	await regularOrganizations(applicantPage).click();
	await applicantPage.waitForURL(origin + '/account');

	await ownerPage.goto(origin);
	await regularOrganizations(ownerPage).click();
	await ownerPage.waitForURL(origin + '/organizations');
	await ownerPage.getByText(ownerOrg.name, { exact: true }).first().waitFor();
	assert.equal(await ownerPage.getByText(charity.name, { exact: true }).count(), 0);
	assert.deepEqual(
		(await owner.collection('organizations').getFullList()).map(({ name }) => name),
		[ownerOrg.name]
	);

	assert.deepEqual(await change(operator, 'revoke'), { outcome: 'changed' });
	await assertDirectoryDenied(applicantPage);
	await assert.rejects(applicant.send(pocketbaseDirectory), isDenied);
	assert.equal((await applicantPage.goto(origin + '/admin')).status(), 403);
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
