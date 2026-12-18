import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { authorizeGuide, guideConfigured, guideFile } from '../src/lib/server/planning/guide.ts';

const enabled = {
	FLIHUB_EXECUTIVE_MODE: 'roles',
	FLIHUB_PLANNING_ENABLED: 'true',
	FLIHUB_STUDIO_MEDIA_URL: 'https://storage.example.test/private',
	FLIHUB_STUDIO_MEDIA_TOKEN: 'synthetic'
};
const session = (roles) => ({
	sessionVerified: true,
	user: { id: 'fixture', verified: true },
	pb: {
		filter: (_, args) => args.role,
		collection: (name) => {
			assert.equal(name, 'executive_access_grants');
			return { getList: async (_, __, { filter }) => ({ items: roles.has(filter) ? [{}] : [] }) };
		}
	}
});

test('built guide requires private HTTPS configuration and durable roles', async () => {
	const user = session(new Set(['Executive Leadership']));
	for (const override of [
		{ FLIHUB_EXECUTIVE_MODE: 'allowlist', FLIHUB_PLANNING_IDS: 'fixture' },
		{ FLIHUB_PLANNING_ENABLED: 'false' },
		{ FLIHUB_STUDIO_MEDIA_URL: '', FLIHUB_STUDIO_MEDIA_DIR: '/tmp' },
		{ FLIHUB_STUDIO_MEDIA_TOKEN: '' },
		{ FLIHUB_STUDIO_MEDIA_URL: 'http://storage.example.test' }
	]) {
		const env = { ...enabled, ...override };
		assert.equal(guideConfigured(false, env), false);
		await assert.rejects(authorizeGuide(user, false, env), { status: 404 });
	}
});
test('guide rechecks the current verified session and both roles on every request', async () => {
	const roles = new Set(['Executive Leadership', 'Technology Leadership']);
	const user = session(roles);
	for (const denied of [
		{},
		{ ...user, sessionVerified: false },
		{ ...user, user: { id: 'fixture', verified: false } },
		session(new Set(['executive_access_manager']))
	]) {
		await assert.rejects(authorizeGuide(denied, false, enabled), { status: 403 });
	}
	await authorizeGuide(user, false, enabled);
	roles.delete('Executive Leadership');
	await authorizeGuide(user, false, enabled);
	roles.clear();
	await assert.rejects(authorizeGuide(user, false, enabled), { status: 403 });
});
test('guide rejects unknown and substituted files and does not follow storage redirects', async (t) => {
	const request = t.mock.method(globalThis, 'fetch', async (url, init) => {
		assert.equal(url.href, 'https://storage.example.test/private/tour.mp4');
		assert.equal(init.redirect, 'error');
		assert.deepEqual(init.headers, { Authorization: 'Bearer synthetic' });
		return new Response('unapproved');
	});

	await assert.rejects(guideFile('../tour.mp4', false, enabled), { status: 404 });
	assert.equal(request.mock.callCount(), 0);
	await assert.rejects(guideFile('tour.mp4', false, enabled), { status: 503 });
	assert.equal(request.mock.callCount(), 1);
});

test('guide and Studio links use authorized server-derived availability', () => {
	const studio = readFileSync(
		new URL('../src/routes/development/planning/+page.server.ts', import.meta.url),
		'utf8'
	);
	const guide = readFileSync(
		new URL('../src/routes/development/planning/start-here/+page.server.ts', import.meta.url),
		'utf8'
	);
	const page = readFileSync(
		new URL('../src/routes/development/planning/start-here/+page.svelte', import.meta.url),
		'utf8'
	);
	assert.match(studio, /hasGuide: guideConfigured\(dev, process\.env\)/);
	assert.match(
		guide,
		/studioAvailable: await canAccessStudio\(locals, dev, process\.env, isHostedPreview\(platform\)\)/
	);
	assert.match(page, /data\.studioAvailable[\s\S]*Open Executive Studio/);
});
