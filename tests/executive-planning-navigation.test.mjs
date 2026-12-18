import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { canAccessStudio, isHostedPreview } from '../src/lib/server/planning/studio.ts';

const env = { FLIHUB_PLANNING_ENABLED: 'true', FLIHUB_PLANNING_IDS: 'first, second' };
const session = (id) => ({ sessionVerified: true, user: { id, verified: true } });

test('both authorized executives see navigation', async () => {
	for (const id of ['first', 'second'])
		assert.equal(await canAccessStudio(session(id), true, env), true);
});

test('navigation is hidden for unverified or unauthorized users and outside enabled development', async () => {
	const user = session('first');
	for (const locals of [
		{},
		session('other'),
		{ ...user, sessionVerified: false },
		{ ...user, user: { ...user.user, verified: false } }
	])
		assert.equal(await canAccessStudio(locals, true, env), false);
	assert.equal(await canAccessStudio(user, false, env), false);
	assert.equal(
		await canAccessStudio(user, true, { ...env, FLIHUB_PLANNING_ENABLED: 'false' }),
		false
	);
	assert.equal(await canAccessStudio(user, true, { FLIHUB_PLANNING_ENABLED: 'true' }), false);
});

test('desktop and mobile gate the active Studio link immediately before Activities', () => {
	const header = readFileSync(new URL('../src/routes/+layout.svelte', import.meta.url), 'utf8');
	const navs = header.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/g);
	assert.equal(navs.length, 2);
	for (const nav of navs) {
		assert.match(
			nav,
			/\{#if data\.showExecutiveStudio\}\s*<Button\s+[^]*?aria-current=\{studioActive \? 'page' : undefined\}[^]*?resolve\('\/development\/planning'\)[^]*?Executive Studio<\/Button\s*>\s*\{\/if\}\s*<Button[^]*?>Activities</
		);
		for (const active of ['guideActive', 'invitationsActive']) {
			assert.match(nav, new RegExp(`variant=\\{${active} \\? 'secondary' : 'ghost'\\}`));
			assert.match(nav, new RegExp(`aria-current=\\{${active} \\? 'page' : undefined\\}`));
		}
		assert.doesNotMatch(nav, /underline/);
	}
});

test('only an unpublished Netlify deploy preview is accepted as hosted context', () => {
	for (const platform of [
		undefined,
		{},
		{ context: {} },
		{ context: { deploy: { context: 'production', published: false } } },
		{ context: { deploy: { context: 'branch-deploy', published: false } } },
		{ context: { deploy: { context: 'deploy-preview' } } },
		{ context: { deploy: { context: 'deploy-preview', published: true } } }
	])
		assert.equal(isHostedPreview(platform), false);
	assert.equal(
		isHostedPreview({ context: { deploy: { context: 'deploy-preview', published: false } } }),
		true
	);
});
