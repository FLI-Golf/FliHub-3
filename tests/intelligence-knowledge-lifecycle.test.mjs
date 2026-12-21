import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
	configFile: false,
	server: { middlewareMode: true, watch: null, hmr: false, ws: false },
	appType: 'custom'
});
test.after(() => server.close());
const { createKnowledgeLifecycle } = await server.ssrLoadModule(
	'/src/lib/server/intelligence/knowledge/lifecycle.ts'
);
const scope = { kind: 'activity', organizationId: 'org-a', activityId: 'activity-a' };
const first = {
	id: 'sample',
	version: 1,
	correctsVersion: null,
	category: 'rule',
	statement: 'Synthetic rule',
	source: { kind: 'document', reference: 'guide', revision: 'r1' },
	scope,
	purpose: { kind: 'development' },
	review: { verification: 'unverified', approval: 'pending', evidence: null }
};
const second = { ...first, version: 2, correctsVersion: 1, statement: 'Updated synthetic rule' };
function fixture() {
	const context = {
		scope,
		actor: { kind: 'human', actorId: 'reviewer' },
		evidence: 'proof',
		denied: null
	};
	const flow = createKnowledgeLifecycle({
		authorize(action, record) {
			return action !== context.denied &&
				JSON.stringify(record.scope) === JSON.stringify(context.scope)
				? context.actor
				: null;
		},
		evidence(action, record) {
			return context.evidence && context.evidence + '-' + action + '-' + record.version;
		}
	});
	return { flow, context };
}

test('only closed unreviewed initial records enter the chain', () => {
	const { flow } = fixture();
	for (const input of [
		second,
		{ ...first, actorId: 'owner' },
		{ ...first, conversation: ['sample'] },
		{ ...first, review: { verification: 'verified', approval: 'approved', evidence: 'claim' } }
	])
		assert.throws(() => flow.submit(input));
	const input = structuredClone(first);
	const state = flow.submit(input);
	input.source.revision = 'changed';
	assert.deepEqual(state.latest, first);
	assert.equal(state.approved, null);
	assert.throws(() => flow.submit(first));
	assert.throws(() => flow.approve(state));
	assert.throws(() => flow.correct(state, second));
});

test('only independently evidenced immutable snapshots can be approved', () => {
	const { flow, context } = fixture();
	const state = flow.submit(first);
	context.evidence = null;
	assert.throws(() => flow.verify(state, 'claimed'));
	assert.throws(() => flow.reject(state));
	context.evidence = 'proof';
	const verified = flow.verify(state);
	assert.throws(() => flow.verify(verified));
	assert.throws(() => flow.approve({ ...verified }));
	assert.throws(() => flow.approve(state));
	assert.throws(() => {
		verified.latest.review.evidence = 'fake';
	});
	assert.throws(() => {
		verified.latest.statement = 'edited';
	});
	assert.throws(() => verified.history.pop());
	context.actor = { kind: 'ai', actorId: 'model' };
	assert.throws(() => flow.approve(verified, { kind: 'human' }));
	context.actor = { kind: 'human', actorId: 'approver' };
	const result = flow.approve(verified);
	assert.equal(result.approved.review.evidence, 'proof-verify-1');
	assert.equal(result.history.at(-1).actorId, 'approver');
	assert.throws(() => flow.reject(result));
	assert.throws(() => flow.approve(verified));
});

test('AI suggestions can be disputed but cannot verify themselves or become authoritative', () => {
	const { flow } = fixture();
	const ai = flow.submit({ ...first, source: { ...first.source, kind: 'ai' } });
	assert.throws(() => flow.verify(ai));
	const rejected = flow.reject(ai);
	assert.equal(rejected.latest.review.verification, 'disputed');
	assert.throws(() => flow.approve(rejected));
	assert.equal(flow.correct(rejected, second).approved, null);
});

test('scope and action are checked again after grant changes', () => {
	const { flow, context } = fixture();
	for (const other of [
		{ kind: 'platform' },
		{ kind: 'organization', organizationId: 'org-a' },
		{ ...scope, organizationId: 'org-b' },
		{ ...scope, activityId: 'activity-b' }
	]) {
		assert.throws(() => flow.submit({ ...first, scope: other }));
	}
	const state = flow.submit(first);
	context.denied = 'verify';
	assert.throws(() => flow.verify(state));
	context.denied = 'reject';
	assert.throws(() => flow.reject(state));
	const verified = flow.verify(state);
	context.scope = { kind: 'platform' };
	assert.throws(() => flow.approve(verified));
	context.scope = scope;
	const approved = flow.approve(verified);
	context.denied = 'correct';
	assert.throws(() => flow.correct(approved, second));
});

test('conflicts and rejected replacements preserve the prior approval until fresh review passes', () => {
	const { flow } = fixture();
	const verified = flow.verify(flow.submit(first));
	const approved = flow.approve(verified);
	for (const change of [
		{ id: 'other' },
		{ category: 'fact' },
		{ version: 3 },
		{ correctsVersion: null },
		{ scope: { kind: 'platform' } },
		{ review: approved.latest.review }
	])
		assert.throws(() => flow.correct(approved, { ...second, ...change }));
	const pending = flow.correct(approved, second);
	assert.throws(() => flow.correct(approved, second));
	assert.throws(() => flow.approve(pending));
	assert.throws(() => flow.approve(verified));
	const rejected = flow.reject(flow.verify(pending));
	assert.equal(rejected.latest.review.approval, 'rejected');
	assert.equal(rejected.approved, approved.latest);
	assert.deepEqual(rejected.superseded, []);
	const retry = flow.correct(rejected, { ...second, version: 3 });
	const checked = flow.verify(retry);
	assert.equal(checked.approved, approved.latest);
	const final = flow.approve(checked);
	assert.deepEqual(final.superseded, [approved.latest]);
	assert.equal(final.approved.version, 3);
	assert.equal(final.approved.review.evidence, 'proof-verify-3');
	assert.deepEqual(
		final.history.map((x) => x.action),
		['submit', 'verify', 'approve', 'correct', 'verify', 'reject', 'correct', 'verify', 'approve']
	);
});
