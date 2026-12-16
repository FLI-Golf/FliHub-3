import assert from 'node:assert/strict';
import test from 'node:test';
import { changed, editHint, fieldHint, limits } from '../src/lib/planning/editor.ts';
import { presentPlan } from '../src/lib/server/planning/presentation.ts';
import { createStudio } from '../src/lib/server/planning/studio.ts';

test('editor enables only valid, meaningful changes', () => {
	const saved = createStudio().snapshot()[0];
	for (const draft of [saved, { ...saved, business: ' ' + saved.business + ' ' }]) {
		assert.equal(changed(draft, saved), false);
		assert.ok(editHint(draft, saved));
	}
	assert.equal(editHint({ ...saved, priority: 'Low' }, saved), '');
	assert.ok(editHint({ ...saved, priority: 'Unknown' }, saved));
	for (const field of ['objective', 'business', 'technical']) {
		assert.ok(editHint({ ...saved, [field]: '  ', priority: 'Low' }, saved));
		assert.equal(editHint({ ...saved, [field]: 'X' }, saved), '');
	}
});
test('field limits and blank handling match server writes', () => {
	for (const [field, limit] of Object.entries(limits)) {
		const local = createStudio();
		for (const [value, valid] of [
			['  ', false],
			['X', true],
			['x'.repeat(limit), true],
			['x'.repeat(limit + 1), false]
		]) {
			assert.equal(!fieldHint(field, value), valid);
			const { id, version, objective, business, technical, priority } = local.snapshot()[0];
			const input =
				field === 'comment'
					? { kind: 'comment', comment: value }
					: { kind: 'edit', objective, business, technical, priority, [field]: value };
			const submit = () => local.update('Planner', { id, version, ...input });
			if (valid) assert.doesNotThrow(submit);
			else assert.throws(submit, { status: 400 });
		}
	}
});
test('grant order assigns stable colors across viewers and display names, with neutral fallback', () => {
	const local = createStudio();
	const env = { FLIHUB_PLANNING_IDS: 'one, two' };
	let plan = local.snapshot()[0];
	for (const actor of ['Shared · one', 'Shared · two', 'Changed · two · one', 'Other · three']) {
		plan = local.update(actor, {
			kind: 'comment',
			id: 0,
			version: plan.version,
			comment: 'Review'
		});
	}
	for (const snapshot of [plan, local.snapshot()[0]]) {
		const view = presentPlan(snapshot, env);
		assert.deepEqual(
			view.comments.map((c) => c.tone),
			['neutral', 'blue', 'green', 'blue']
		);
		assert.deepEqual(view.history, plan.history);
		assert.equal(snapshot.comments[0].tone, undefined);
		assert.ok(presentPlan(snapshot, {}).comments.every((c) => c.tone === 'neutral'));
	}
});
