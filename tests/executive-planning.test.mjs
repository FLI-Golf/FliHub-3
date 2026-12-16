import test from 'node:test';
import assert from 'node:assert/strict';
import {
	executive,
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
