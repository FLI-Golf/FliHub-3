import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import {
	body,
	disclosureInput,
	dispatchInput,
	plan,
	runQualification
} from '../tools/development/jev-qualification.mjs';

const response = {
	model: plan.model,
	answers: {
		assessment: {
			type: 'choice',
			choice: 'manual_review',
			confidence: 0.8,
			probabilities: { manual_review: 0.8, ready_for_owner_review: 0.1, abstain: 0.1 }
		}
	},
	usage: { input_tokens: 290, output_tokens: 1 }
};

function fixture(t) {
	const parent = mkdtempSync('/tmp/flihub-jev-qualification-test-');
	chmodSync(parent, 0o700);
	t.after(() => rmSync(parent, { recursive: true, force: true }));
	return {
		directory: join(parent, 'trial'),
		disclosure: disclosureInput,
		authorization: dispatchInput,
		reviewedAt: Date.now(),
		getKey: () => 'inert-token'
	};
}

function mock(
	input,
	{ status = 200, value = JSON.stringify(response), requestId = 'inert-id', hold = false } = {}
) {
	let calls = 0;
	let destroyed = false;
	return {
		get calls() {
			return calls;
		},
		get destroyed() {
			return destroyed;
		},
		request(destination, options, callback) {
			calls++;
			assert.equal(destination, plan.destination);
			assert.equal(options.method, 'POST');
			assert.equal(options.agent, false);
			assert.equal(options.rejectUnauthorized, true);
			assert.equal(options.headers.Authorization, 'Bearer inert-token');
			const saved = JSON.parse(readFileSync(join(input.directory, 'attempt.json'), 'utf8'));
			assert.equal(saved.state, 'attempt-reserved');
			assert.equal(saved.bodySha256, plan.bodySha256);
			assert.equal(saved.model, plan.model);
			const request = new EventEmitter();
			request.destroy = () => {
				destroyed = true;
			};
			request.end = (sent) => {
				assert.equal(sent, body);
				assert.equal(options.headers['Content-Length'], Buffer.byteLength(sent));
				if (!hold)
					queueMicrotask(() => {
						const stream = Readable.from([Buffer.from(value)]);
						stream.statusCode = status;
						stream.headers = { 'x-request-id': requestId, location: 'https://example.invalid/' };
						callback(stream);
					});
			};
			return request;
		}
	};
}

test('exact wire body matches preflight and missing, altered or expired approvals never read the key or send', async (t) => {
	assert.equal(plan.bodySha256, 'cc6398a4a634aa70f9ca7ce05c9199fd46161568cd6577ff87adc6067c8fbcc6');
	assert.equal(JSON.parse(body).model, plan.model);
	const input = fixture(t);
	for (const invalid of [
		{ disclosure: '' },
		{ disclosure: disclosureInput + ' ' },
		{ authorization: disclosureInput },
		{ authorization: '' },
		{ now: () => input.reviewedAt + plan.approvalWindowMs },
		{ signal: AbortSignal.abort() }
	]) {
		assert.deepEqual(
			await runQualification({
				...input,
				...invalid,
				getKey: () => assert.fail('secret access'),
				transport: () => assert.fail('network')
			}),
			{ outcome: 'not-authorized' }
		);
	}
	assert.equal(existsSync(input.directory), false);
});

test('pre-send reservation permits one concurrent send and blocks later reentry on disk', async (t) => {
	const input = fixture(t);
	const adapter = mock(input);
	const results = await Promise.all([
		runQualification({ ...input, transport: adapter.request }),
		runQualification({ ...input, transport: adapter.request })
	]);
	const receipt = results.find(({ outcome }) => outcome === 'usage-reported');
	assert.equal(adapter.calls, 1);
	assert.ok(results.some(({ outcome }) => outcome === 'attempt-consumed'));
	assert.deepEqual(receipt.usage, { inputTokens: 290, outputTokens: 1 });
	assert.equal(receipt.fixtureMatched, true);
	assert.equal(receipt.billing, 'unreconciled');
	const stored = readFileSync(join(input.directory, 'receipt.json'), 'utf8');
	assert.ok(
		!stored.includes('inert-token') && !stored.includes('inert-id') && !stored.includes(body)
	);
	assert.deepEqual(
		await runQualification({
			...input,
			getKey: () => assert.fail('secret access'),
			transport: () => assert.fail('retry')
		}),
		{ outcome: 'attempt-consumed' }
	);
});

test('an interrupted marker without a receipt remains consumed', async (t) => {
	const input = fixture(t);
	const abort = new AbortController();
	const adapter = mock(input, { hold: true });
	const pending = runQualification({ ...input, signal: abort.signal, transport: adapter.request });
	// Occupied receipt path simulates failure to publish terminal evidence.
	writeFileSync(join(input.directory, 'receipt.json'), '', { flag: 'wx', mode: 0o600 });
	abort.abort();
	await assert.rejects(pending, { code: 'EEXIST' });
	assert.equal(adapter.destroyed, true);
	assert.equal(
		(
			await runQualification({
				...input,
				transport: () => assert.fail('retry')
			})
		).outcome,
		'attempt-consumed'
	);
});

test('an exclusive marker remains authoritative in a fresh process', async (t) => {
	const input = fixture(t);
	const adapter = mock(input);
	assert.equal(
		(await runQualification({ ...input, transport: adapter.request })).outcome,
		'usage-reported'
	);
	const module = new URL('../tools/development/jev-qualification.mjs', import.meta.url).href;
	const child = spawnSync(
		process.execPath,
		[
			'--input-type=module',
			'-e',
			`
		import {runQualification, disclosureInput, dispatchInput} from ${JSON.stringify(module)};
		const result = await runQualification({
			directory: process.argv[1], disclosure: disclosureInput,
			authorization: dispatchInput, reviewedAt: Date.now(),
			getKey() { throw new Error('credential read'); },
			transport() { throw new Error('unexpected transport'); }
		});
		console.log(result.outcome);
	`,
			input.directory
		],
		{ encoding: 'utf8', env: {} }
	);
	assert.ifError(child.error);
	assert.equal(child.status, 0, child.stderr);
	assert.equal(child.stdout.trim(), 'attempt-consumed');
});

for (const [name, options, reason] of [
	['redirect', { status: 307 }, 'unexpected-http-status'],
	['oversized', { value: 'a'.repeat(4097) }, 'response-too-large'],
	['malformed', { value: '{' }, 'invalid-response'],
	['missing correlation', { requestId: null }, 'missing-request-correlation'],
	[
		'missing usage',
		{ value: JSON.stringify({ ...response, usage: null }) },
		'invalid-response-or-usage'
	]
]) {
	test(name + ' leaves a sanitized uncertain receipt and never retries', async (t) => {
		const input = fixture(t);
		const adapter = mock(input, options);
		const receipt = await runQualification({ ...input, transport: adapter.request });
		assert.equal(receipt.outcome, 'uncertain');
		assert.equal(receipt.reason, reason);
		assert.equal(adapter.calls, 1);
		assert.equal(adapter.destroyed, true);
		assert.equal(
			(await runQualification({ ...input, transport: adapter.request })).outcome,
			'attempt-consumed'
		);
		assert.equal(adapter.calls, 1);
	});
}

test('the end-to-end deadline destroys a stalled send and retains uncertainty', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const input = fixture(t);
	const adapter = mock(input, { hold: true });
	const pending = runQualification({ ...input, transport: adapter.request });
	t.mock.timers.tick(plan.timeoutMs);
	const result = await pending;
	assert.equal(result.reason, 'deadline');
	assert.equal(result.outcome, 'uncertain');
	assert.equal(adapter.destroyed, true);
	assert.equal(adapter.calls, 1);
});
