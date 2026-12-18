import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {
	executive,
	canAccessStudio,
	studio,
	mutate,
	createStudio,
	workspace
} from '../src/lib/server/planning/studio.ts';
import { preview } from '../src/lib/planning/preview.ts';

const env = { FLIHUB_PLANNING_ENABLED: 'true', FLIHUB_PLANNING_IDS: 'one, two' };
const session = (id) => ({ sessionVerified: true, user: { verified: true, id, name: 'Planner' } });
const url = new URL('https://example.test/development/planning');
const post = (body, locals = session('one'), origin = url.origin, settings = env) =>
	mutate(
		locals,
		true,
		settings,
		new Request(url, {
			method: 'POST',
			headers: { origin, 'content-type': 'application/json' },
			body: JSON.stringify(body)
		}),
		url
	);
const comment = (plan) => ({
	kind: 'comment',
	comment: 'Review',
	id: plan.id,
	version: plan.version
});
test('both grants have identical access', async () => {
	for (const id of ['one', 'two'])
		assert.equal(await executive(session(id), true, env), 'Planner · ' + id);
});
test('disabled, production, missing grants and unverified sessions fail closed', async () => {
	const user = session('one');
	await assert.rejects(executive(user, false, env), { status: 404 });
	await assert.rejects(executive(user, true, {}), { status: 404 });
	await assert.rejects(executive(user, true, { FLIHUB_PLANNING_ENABLED: 'true' }), { status: 403 });
	await assert.rejects(executive(session('other'), true, env), { status: 403 });
	for (const locals of [
		{},
		{ ...user, sessionVerified: false },
		{ ...user, user: { id: 'one', verified: false } }
	])
		await assert.rejects(executive(locals, true, env), { status: 401 });
});
test('direct writes reject forged identities, cross-origin, oversized and unauthorized input', async () => {
	const body = comment(studio.snapshot()[0]);
	await assert.rejects(post({ ...body, actor: 'two' }), { status: 400 });
	await assert.rejects(post(body, session('other')), { status: 403 });
	await assert.rejects(post(body, {}), { status: 401 });
	await assert.rejects(post(body, session('one'), 'https://other.test'), { status: 403 });
	await assert.rejects(post(body, session('one'), url.origin, {}), { status: 404 });
	await assert.rejects(post({ ...body, comment: 'x'.repeat(601) }), { status: 400 });
	await assert.rejects(post({ ...body, comment: 'x'.repeat(21000) }), { status: 413 });
	assert.equal(studio.snapshot()[0].history.length, 0);
});
test('two collaborators see changes, attribution and conflicts', async () => {
	const first = studio.snapshot()[0];
	const saved = await post({
		kind: 'edit',
		id: 0,
		version: first.version,
		priority: 'Low',
		objective: 'Season',
		business: 'Calendar',
		technical: 'Dates'
	});
	await assert.rejects(post(comment(first), session('two')), { status: 409 });
	await post(comment(saved), session('two'));
	const shared = studio.snapshot()[0];
	assert.equal(shared.comments[0].actor, 'Planner · two');
	assert.equal(shared.history[1].actor, 'Planner · one');
	assert.match(shared.history[1].detail, /High → Low/);
	assert.match(preview(shared), /Low priority.*Season.*Calendar.*Dates/s);
});
test('bounded snapshots and revision tokens survive neither overwrite nor reset', () => {
	const local = createStudio();
	const initial = local.snapshot()[1];
	let plan = initial;
	for (let n = 0; n < 60; n++)
		plan = local.update('Planner', { ...comment(plan), comment: String(n) });
	assert.equal(plan.comments.length, 30);
	assert.equal(plan.comments[0].detail, '59');
	assert.equal(plan.history.length, 50);
	assert.throws(() => createStudio().update('Planner', comment(initial)), { status: 409 });
});

test('memory remains the default, with no database calls or fallback on storage failure', async () => {
	const user = session('one');
	let calls = 0;
	user.pb = {
		send: async () => {
			calls++;
			throw new Error('offline');
		}
	};
	const demo = await workspace(user, true, env);
	assert.equal(demo.persistent, false);
	assert.equal(calls, 0);
	const persistent = { ...env, FLIHUB_PLANNING_STORAGE: 'pocketbase' };
	await assert.rejects(workspace(user, false, persistent), { status: 404 });
	await assert.rejects(workspace(user, true, { ...env, FLIHUB_PLANNING_STORAGE: 'invalid' }), {
		status: 503
	});
	assert.equal(calls, 0);
	await assert.rejects(workspace(user, true, persistent), { status: 503 });
	await assert.rejects(post(comment(demo.plans[0]), user, url.origin, persistent), { status: 503 });
	assert.equal(calls, 2);
	assert.deepEqual(studio.snapshot(), demo.plans);
});

test('hosted page, navigation and mutation share the fail-closed preview policy', async () => {
	const settings = {
		FLIHUB_PLANNING_ENABLED: 'true',
		FLIHUB_STUDIO_HOSTED_ENABLED: 'true',
		FLIHUB_EXECUTIVE_MODE: 'roles',
		FLIHUB_PLANNING_STORAGE: 'pocketbase',
		FLIHUB_PLANNING_JEV_MODE: 'offline'
	};
	const roleSession = (roles) => ({
		...session('one'),
		pb: {
			filter: (_, args) => args.role,
			collection: () => ({
				getList: async (_, __, { filter }) => ({ items: roles.includes(filter) ? [{}] : [] })
			}),
			send: async () => {
				throw new Error('fixture storage unavailable');
			}
		}
	});

	const request = () =>
		new Request(url, {
			method: 'POST',
			headers: { origin: url.origin, 'content-type': 'application/json' },
			body: JSON.stringify(comment(studio.snapshot()[0]))
		});
	const user = roleSession(['Executive Leadership']);
	for (const override of [
		{ FLIHUB_STUDIO_HOSTED_ENABLED: undefined },
		{ FLIHUB_PLANNING_ENABLED: undefined },
		{ FLIHUB_EXECUTIVE_MODE: 'allowlist', FLIHUB_PLANNING_IDS: 'one' },
		{ FLIHUB_PLANNING_STORAGE: undefined },
		{ FLIHUB_PLANNING_STORAGE: 'memory' },
		{ FLIHUB_PLANNING_JEV_MODE: undefined },
		{ FLIHUB_PLANNING_JEV_MODE: 'live' }
	]) {
		const config = { ...settings, ...override };
		assert.equal(await canAccessStudio(user, false, config, true), false);
		await assert.rejects(workspace(user, false, config, true), { status: 404 });
		await assert.rejects(mutate(user, false, config, request(), url, true), { status: 404 });
	}
	await assert.rejects(workspace(user, false, settings), { status: 404 });
	assert.equal(await canAccessStudio(user, false, settings), false);
	await assert.rejects(mutate(user, false, settings, request(), url), { status: 404 });
	for (const denied of [
		{},
		roleSession(['executive_access_manager']),
		{ ...user, sessionVerified: false },
		{ ...user, user: { ...user.user, verified: false } }
	]) {
		assert.equal(await canAccessStudio(denied, false, settings, true), false);
		await assert.rejects(workspace(denied, false, settings, true), { status: 403 });
		await assert.rejects(mutate(denied, false, settings, request(), url, true), { status: 403 });
	}
	for (const role of ['Executive Leadership', 'Technology Leadership']) {
		const allowed = roleSession([role]);
		assert.equal(await executive(allowed, false, settings, true), 'Planner · one');
		assert.equal(await canAccessStudio(allowed, false, settings, true), true);
		await assert.rejects(workspace(allowed, false, settings, true), { status: 503 });
		await assert.rejects(mutate(allowed, false, settings, request(), url, true), { status: 503 });
	}
});

test('staged PocketBase preview hook requires explicit isolated role-only offline configuration', () => {
	const source = readFileSync(
		new URL('../pocketbase/executive-planning/hooks/executive_planning_rules.js', import.meta.url),
		'utf8'
	);
	class NotFoundError extends Error {}
	class ForbiddenError extends Error {}
	const config = {
		FLIHUB_PLANNING_HOSTED_PREVIEW: 'true',
		FLIHUB_PLANNING_ENABLED: 'true',
		FLIHUB_PLANNING_STORAGE: 'pocketbase',
		FLIHUB_EXECUTIVE_MODE: 'roles',
		FLIHUB_PLANNING_JEV_MODE: 'offline'
	};
	const authorize = (settings, verified, grants) => {
		const check = runInNewContext(source + '\nauthorize;', {
			$os: { getenv: (key) => settings[key] },
			NotFoundError,
			ForbiddenError,
			module: { exports: {} }
		});
		return check({
			auth: { id: 'fixture', getBool: () => verified },
			app: { findRecordsByFilter: () => grants }
		});
	};
	assert.equal(authorize(config, true, [{}]), 'blue');
	for (const override of [
		{ FLIHUB_PLANNING_HOSTED_PREVIEW: undefined },
		{ FLIHUB_PLANNING_DEVELOPMENT: 'true' },
		{ FLIHUB_EXECUTIVE_MODE: 'allowlist' },
		{ FLIHUB_PLANNING_JEV_MODE: undefined },
		{ FLIHUB_PLANNING_STORAGE: 'memory' }
	])
		assert.throws(() => authorize({ ...config, ...override }, true, [{}]), NotFoundError);
	assert.throws(() => authorize(config, false, [{}]), ForbiddenError);
	assert.throws(() => authorize(config, true, []), ForbiddenError);
});
