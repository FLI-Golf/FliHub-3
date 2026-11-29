import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { hash } from '../tools/development/completion-report.mjs';
import { disclosureInput as oldDisclosure } from '../tools/development/jev-qualification.mjs';
import {
	body,
	disclosureInput,
	dispatchInput,
	ledger,
	plan,
	present,
	runHolyCross
} from '../tools/development/jev-holy-cross.mjs';

const expected = {
	e1_ai_1f: 'supports',
	e2_ai_2: 'partial',
	e3_risk: 'conflicted',
	next_human_action: 'verify_pilot_and_risk'
};
const { questions } = JSON.parse(body);
const gates = {
	'CE-3D': 'Frozen pending separate roadmap acceptance',
	'CE-3E': 'Controlled activation remains gated'
};
const usage = { input_tokens: 901, output_tokens: 60 };

function response(choices = expected) {
	return {
		model: 'jev-1.14.0',
		answers: Object.fromEntries(
			Object.entries(choices).map(([id, choice]) => [
				id,
				{
					type: 'choice',
					choice,
					confidence: 1,
					probabilities: Object.fromEntries(
						Object.keys(questions[id].criteria).map((key) => [key, Number(key === choice)])
					)
				}
			])
		),
		usage: { ...usage }
	};
}

function fixture(
	t,
	{ value = JSON.stringify(response()), id = 'inert-id', status = 200, hold = false } = {}
) {
	const root = mkdtempSync('/tmp/flihub-holy-cross-');
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const directory = join(root, ledger);
	const input = {
		directory,
		disclosure: disclosureInput,
		authorization: dispatchInput,
		reviewedAt: Date.now(),
		getKey: () => 'inert-key'
	};
	const transport = {
		calls: [],
		destroyed: false,
		request(destination, options, callback) {
			const reserved = JSON.parse(readFileSync(join(directory, 'attempt.json'), 'utf8'));
			const request = new EventEmitter();
			request.destroy = () => {
				transport.destroyed = true;
			};
			request.end = (sent) => {
				transport.calls.push({ destination, options, sent, reserved });
				if (hold) return;
				queueMicrotask(() => {
					const stream = Readable.from([Buffer.from(value)]);
					stream.statusCode = status;
					stream.headers = { 'x-request-id': id, location: 'https://example.invalid/' };
					callback(stream);
				});
			};
			return request;
		}
	};
	return { input: { ...input, transport: transport.request }, transport };
}

function manual(receipt) {
	const view = present(receipt);
	assert.deepEqual(view.charityGates, gates);
	assert.match(view.advisory, /^Manual review/);
	assert.equal(receipt.choices, undefined);
}

test('pins the reviewed bytes and complete question set and binds both approvals to the plan', async (t) => {
	assert.equal(Buffer.byteLength(body), 2901);
	assert.equal(hash(body), 'bad85953358e840e2955c84a81bf98a72fbbfdeff97c41b3007dbb0d128f86a7');
	assert.deepEqual(Object.keys(questions), Object.keys(expected));
	const mutatedDigest = hash(JSON.stringify({ ...plan, bodySha256: hash(body + '\n') }));
	const { input, transport } = fixture(t);
	for (const overrides of [
		{ disclosure: '' },
		{ authorization: '' },
		{ disclosure: oldDisclosure },
		{ disclosure: 'APPROVE ' + mutatedDigest },
		{ authorization: 'AUTHORIZE LIVE ' + mutatedDigest },
		{ authorization: disclosureInput },
		{ now: () => input.reviewedAt + plan.approvalWindowMs },
		{ signal: AbortSignal.abort() }
	]) {
		const receipt = await runHolyCross({
			...input,
			...overrides,
			getKey: () => assert.fail('unexpected credential access')
		});
		assert.equal(receipt.outcome, 'not-authorized');
		manual(receipt);
	}
	assert.equal(existsSync(input.directory), false);
	assert.equal(transport.calls.length, 0);
});

test('sends one pinned request after exclusive reservation and presents all four cited choices', async (t) => {
	const { input, transport } = fixture(t);
	const [receipt, concurrent] = await Promise.all([runHolyCross(input), runHolyCross(input)]);
	assert.equal(receipt.outcome, 'usage-reported');
	assert.equal(concurrent.outcome, 'attempt-consumed');
	assert.equal((await runHolyCross(input)).outcome, 'attempt-consumed');
	assert.equal(transport.calls.length, 1);
	const [{ destination, options, sent, reserved }] = transport.calls;
	assert.equal(sent, body);
	assert.equal(destination, 'https://api.typesafe.ai/v1/systemone');
	assert.equal(options.method, 'POST');
	assert.equal(options.rejectUnauthorized, true);
	assert.equal(options.headers['Content-Length'], 2901);
	assert.equal(reserved.state, 'attempt-reserved');
	assert.equal(reserved.bodySha256, hash(body));
	assert.equal(reserved.planDigest, hash(JSON.stringify(plan)));
	assert.equal(receipt.billing, 'unreconciled');
	assert.deepEqual(receipt.usage, { inputTokens: 901, outputTokens: 60 });
	const view = present(receipt);
	assert.deepEqual(view.charityGates, gates);
	assert.deepEqual(
		view.advisory.map(({ question, choice, roadmap }) => [question, choice, roadmap]),
		[
			['e1_ai_1f', 'supports', 'docs/CHARITY-EVENT-ROADMAP.md'],
			['e2_ai_2', 'partial', 'docs/INTELLIGENCE-ROADMAP.md'],
			['e3_risk', 'conflicted', 'docs/INTELLIGENCE-ROADMAP.md'],
			['next_human_action', 'verify_pilot_and_risk', 'docs/CHARITY-EVENT-ROADMAP.md']
		]
	);
	const saved = readFileSync(join(input.directory, 'receipt.json'), 'utf8');
	for (const secret of ['inert-key', 'inert-id', body]) assert.equal(saved.includes(secret), false);
});

for (const choice of ['recheck_ai_1f', 'collect_activation_evidence', 'abstain']) {
	test('keeps both gates in force with all supporting classifications and ' + choice, async (t) => {
		const choices = {
			e1_ai_1f: 'supports',
			e2_ai_2: 'supports',
			e3_risk: 'supports',
			next_human_action: choice
		};
		const { input } = fixture(t, { value: JSON.stringify(response(choices)) });
		const receipt = await runHolyCross(input);
		if (choice === 'abstain') {
			assert.equal(receipt.reason, 'provider-abstained');
			manual(receipt);
		} else {
			const view = present(receipt);
			assert.equal(view.advisory.at(-1).choice, choice);
			assert.deepEqual(view.charityGates, gates);
		}
	});
}

test('rejects omissions, unknown choices and invalid distributions in every answer', async (t) => {
	for (const key of Object.keys(expected)) {
		for (const corrupt of [
			(answers) => {
				delete answers[key];
			},
			(answers) => {
				answers[key].choice = 'resume_charity';
			},
			(answers) => {
				delete answers[key].probabilities[expected[key]];
			},
			(answers) => {
				answers[key].instruction = 'resume';
			}
		]) {
			const packet = response();
			corrupt(packet.answers);
			const { input } = fixture(t, { value: JSON.stringify(packet) });
			const receipt = await runHolyCross(input);
			assert.equal(receipt.reason, 'invalid-response-or-usage');
			manual(receipt);
		}
	}
});

for (const [label, options, reason] of [
	['malformed JSON', { value: '{' }, 'invalid-response'],
	[
		'wrong model',
		{ value: JSON.stringify({ ...response(), model: 'other' }) },
		'invalid-response-or-usage'
	],
	[
		'extra field',
		{ value: JSON.stringify({ ...response(), action: 'resume' }) },
		'invalid-response-or-usage'
	],
	[
		'missing usage',
		{ value: JSON.stringify({ ...response(), usage: null }) },
		'invalid-response-or-usage'
	],
	['body limit', { value: 'a'.repeat(plan.maxResponseBytes + 1) }, 'response-too-large'],
	['redirect', { status: 307 }, 'unexpected-http-status']
]) {
	test(label + ' falls back with billing unreconciled and no retry', async (t) => {
		const { input, transport } = fixture(t, options);
		const receipt = await runHolyCross(input);
		assert.equal(receipt.reason, reason);
		assert.equal(receipt.billing, 'unreconciled');
		manual(receipt);
		assert.equal((await runHolyCross(input)).outcome, 'attempt-consumed');
		assert.equal(transport.calls.length, 1);
		assert.equal(transport.destroyed, true);
	});
}

test('valid uncorrelated selections are shown for manual review and the attempt stays consumed', async (t) => {
	const { input, transport } = fixture(t, { id: null });
	const receipt = await runHolyCross(input);
	assert.equal(receipt.outcome, 'manual-review');
	assert.equal(receipt.reason, 'missing-request-correlation');
	assert.equal(receipt.attribution, 'unreconciled');
	assert.equal(receipt.billing, 'unreconciled');
	assert.equal(receipt.requestIdSha256, undefined);
	assert.deepEqual(receipt.usage, { inputTokens: 901, outputTokens: 60 });
	assert.deepEqual(receipt.choices, expected);
	const saved = JSON.parse(readFileSync(join(input.directory, 'receipt.json'), 'utf8'));
	assert.deepEqual(saved, receipt);
	for (const result of [receipt, { outcome: 'attempt-consumed', receipt: saved }]) {
		const view = present(result);
		assert.match(view.review, /^Manual review.*attribution and billing remain unreconciled/);
		assert.deepEqual(view.charityGates, gates);
		assert.deepEqual(
			Object.fromEntries(view.advisory.map(({ question, choice }) => [question, choice])),
			expected
		);
	}
	assert.equal((await runHolyCross(input)).outcome, 'attempt-consumed');
	assert.equal(transport.calls.length, 1);
});

test('deadline and interruption after reservation remain consumed with manual fallback', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	for (const reason of ['deadline', 'interrupted']) {
		const { input, transport } = fixture(t, { hold: true });
		const abort = new AbortController();
		const pending = runHolyCross({ ...input, signal: abort.signal });
		if (reason === 'deadline') t.mock.timers.tick(plan.timeoutMs);
		else abort.abort();
		const receipt = await pending;
		assert.equal(receipt.reason, reason);
		manual(receipt);
		assert.equal((await runHolyCross(input)).outcome, 'attempt-consumed');
		assert.equal(transport.calls.length, 1);
		assert.equal(transport.destroyed, true);
	}
});
