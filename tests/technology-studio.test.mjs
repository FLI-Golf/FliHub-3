import { simulatedReply } from '../src/lib/components/planning/simulation.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { technologyAccess, loadTechnology } from '../src/lib/server/planning/technology.ts';

const env = { FLIHUB_PLANNING_ENABLED: 'true', FLIHUB_PLANNING_IDS: 'fixture' };
const tech = 'Technology Leadership';
const executive = 'Executive Leadership';
function session(roles) {
	return {
		user: { id: 'fixture', verified: true },
		sessionVerified: true,
		pb: {
			filter: (expression, params) => ({ expression, ...params }),
			collection: (name) => ({
				async getList(page, size, { filter }) {
					assert.equal(name, 'executive_access_grants');
					assert.equal(filter.expression, 'account = {:account} && role = {:role}');
					assert.equal(filter.account, 'fixture');
					assert.equal(filter.role, tech);
					return { items: roles.includes(filter.role) ? [{}] : [] };
				}
			})
		}
	};
}
async function denied(locals, status, dev = true, config = env) {
	assert.equal(await technologyAccess(locals, dev, config), status);
	await assert.rejects(loadTechnology(locals, dev, config), { status });
}

test('direct loads and navigation require enabled development and verified session and account', async () => {
	const user = session([tech]);
	await denied(user, 404, false);
	await denied(user, 404, true, {});
	await denied({}, 401);
	await denied({ ...user, sessionVerified: false }, 401);
	await denied({ ...user, user: { id: 'fixture', verified: false } }, 401);
	await denied({ ...user, pb: null }, 401);
});

test('allowlist, executive and manager cannot substitute for a current Technology grant', async () => {
	for (const roles of [[], [executive], ['executive_access_manager']])
		await denied(session(roles), 403);
	const failed = session([tech]);
	failed.pb.collection = () => {
		throw new Error('offline');
	};
	await denied(failed, 403);
	for (const roles of [[tech], [tech, executive]]) {
		const locals = session(roles);
		assert.equal(await technologyAccess(locals, true, env), 200);
		const data = await loadTechnology(locals, true, env);
		assert.deepEqual(Object.keys(data), ['examples', 'fallback']);
		roles.shift();
		await denied(locals, 403);
	}
});

const source = (path) => readFileSync(new URL('../src/routes/' + path, import.meta.url), 'utf8');
test('server guard wired to direct route and both navigation links', () => {
	assert.match(
		source('development/technology/+page.server.ts'),
		/return loadTechnology\(locals, dev, process.env\)/
	);
	assert.match(
		source('+layout.server.ts'),
		/showTechnologyStudio: \(await technologyAccess\(locals, dev, process.env\)\) === 200/
	);
	const layout = source('+layout.svelte');
	assert.match(
		layout,
		/technologyActive = \$derived\(page.route.id === '\/development\/technology'\)/
	);
	const navs = layout.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/g);
	assert.equal(navs.length, 2);
	for (const nav of navs) {
		const gated = nav.split('{#if data.showTechnologyStudio}')[1].split('{/if}')[0];
		assert.match(gated, /aria-current=\{technologyActive \? 'page' : undefined\}/);
		assert.match(gated, /resolve\('\/development\/technology'\).*Technology Studio/);
	}
});

test('offline examples match their own suggestions deterministically without network or storage', async (t) => {
	const fetch = t.mock.method(globalThis, 'fetch', () => {
		throw new Error('unexpected network');
	});
	const user = session([tech]);
	const data = await loadTechnology(user, true, env);
	assert.deepEqual(await loadTechnology(user, true, env), data);
	for (const example of data.examples) {
		assert.equal(simulatedReply(example.question, data), example.reply);
		assert.equal(simulatedReply(example.question.toUpperCase(), data), example.reply);
	}
	assert.equal(simulatedReply('What commit is deployed?', data), data.fallback);
	assert.equal(fetch.mock.callCount(), 0);
	const page = source('development/technology/+page.svelte');
	assert.match(page, /FliAgent · Offline simulated response/);
	assert.match(page, /role="log"/);
	assert.match(page, /type="submit"[^>]*>Send/);
	assert.match(page, /turns = \[\];\s*edit\(''\)/);
	assert.doesNotMatch(
		page,
		/fetch|Storage|indexedDB|sendBeacon|WebSocket|@html|\baction=|document.cookie/i
	);
});
