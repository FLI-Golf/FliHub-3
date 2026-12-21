import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
	configFile: false,
	server: { middlewareMode: true, watch: null, hmr: false, ws: false },
	appType: 'custom'
});
test.after(() => server.close());
const { knowledgeCandidateFrom: parse } = await server.ssrLoadModule(
	'/src/lib/server/intelligence/knowledge/contracts.ts'
);

const fixture = {
	id: 'sample-rule',
	version: 1,
	correctsVersion: null,
	category: 'rule',
	statement: 'Review synthetic group sizes.',
	source: { kind: 'document', reference: 'sample-guide', revision: 'r1' },
	scope: { kind: 'activity', organizationId: 'org-a', activityId: 'activity-a' },
	purpose: {
		kind: 'application',
		objective: 'prepare_event',
		capability: 'plan_group_assignments'
	},
	review: { verification: 'unverified', approval: 'pending', evidence: null }
};
const approved = { verification: 'verified', approval: 'approved', evidence: 'sample-review' };

test('application and development metadata remain untrusted even with claimed approval', () => {
	for (const record of [
		fixture,
		{
			...fixture,
			version: 3,
			correctsVersion: 1,
			category: 'guidance',
			scope: { kind: 'platform' },
			purpose: { kind: 'development' },
			review: approved
		},
		{
			...fixture,
			category: 'fact',
			scope: { kind: 'organization', organizationId: 'org-a' },
			review: { verification: 'disputed', approval: 'rejected', evidence: 'correction-a' }
		}
	]) {
		assert.deepEqual(parse(record), { trust: 'untrusted', record });
	}
});

test('reject malformed identity, content, provenance and correction links', () => {
	for (const key of Object.keys(fixture)) {
		const input = { ...fixture };
		delete input[key];
		assert.equal(parse(input), null);
	}
	for (const patch of [
		{ id: ' ' },
		{ id: '../outside' },
		{ category: 'permission' },
		{ statement: 42 },
		{ statement: ' ' },
		{ statement: 'x'.repeat(2001) },
		{ statement: 'a\0b' },
		{ source: null },
		{ source: { ...fixture.source, revision: '' } },
		{ source: { ...fixture.source, kind: 'unknown' } },
		{ source: { ...fixture.source, reference: '*' } }
	])
		assert.equal(parse({ ...fixture, ...patch }), null);
	for (const version of [0, -1, 1.5, NaN, Infinity, 2 ** 53, '1']) {
		assert.equal(parse({ ...fixture, version }), null);
		assert.equal(parse({ ...fixture, version: 3, correctsVersion: version }), null);
	}
	for (const correctsVersion of [1, 2]) assert.equal(parse({ ...fixture, correctsVersion }), null);
});

test('deny injected authority, ambiguous scopes and unregistered purposes', () => {
	for (const patch of [
		{ permissions: ['admin'] },
		{ trust: 'verified' },
		{ actorId: 'sample' },
		{ scope: { kind: 'organization' } },
		{ scope: { kind: 'activity', activityId: 'sample' } },
		{ scope: { kind: 'platform', organizationId: 'sample' } },
		{ scope: { ...fixture.scope, organizationId: '*' } },
		{ scope: { ...fixture.scope, authorized: true } },
		{ purpose: { kind: 'development', capability: 'request_clarification' } },
		{ purpose: { ...fixture.purpose, objective: 'execute' } },
		{ purpose: { ...fixture.purpose, capability: 'constructor' } }
	])
		assert.equal(parse({ ...fixture, ...patch }), null);
});

test('reject contradictory review claims and AI verification', () => {
	for (const review of [
		{ ...approved, evidence: null },
		{ ...approved, verification: 'disputed' },
		{ ...fixture.review, approval: 'approved' },
		{ ...approved, approval: 'automatic' }
	])
		assert.equal(parse({ ...fixture, review }), null);
	const ai = { ...fixture, source: { ...fixture.source, kind: 'ai' } };
	assert.equal(parse(ai).trust, 'untrusted');
	for (const approval of ['pending', 'approved'])
		assert.equal(parse({ ...ai, review: { ...approved, approval } }), null);
});

test('reject non-data inputs without invoking getters and detach parsed metadata', () => {
	let accessed = false;
	const source = {
		...fixture.source,
		get revision() {
			accessed = true;
			return 'r1';
		}
	};
	for (const input of [
		null,
		[],
		Object.create(fixture),
		{ ...fixture, source },
		{ ...fixture, [Symbol()]: true },
		new Proxy(fixture, {
			ownKeys() {
				throw Error();
			}
		})
	])
		assert.equal(parse(input), null);
	assert.equal(accessed, false);
	const copy = structuredClone(fixture);
	const candidate = parse(copy);
	copy.scope.organizationId = 'org-b';
	assert.deepEqual(candidate.record, fixture);
});
