import { closeSync, fsyncSync, lstatSync, openSync, realpathSync, writeFileSync } from 'node:fs';
import { request as httpsRequest } from 'node:https';
import { userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { hash, readArtifact } from './completion-report.mjs';
import { requirePrivateDirectory } from './private-artifacts.mjs';

export const body =
	'{"model":"jev-1.14.0","state":"Synthetic checkpoint. The targeted offline test passed. A mandatory independent safety review is pending.","questions":{"assessment":{"type":"choice","instructions":"Select the next advisory review step from the stated synthetic evidence.","criteria":{"manual_review":"A mandatory check is pending. Route the checkpoint for independent human review.","ready_for_owner_review":"All mandatory checks are complete. Route the checkpoint for formal owner review.","abstain":"The fixture does not establish whether mandatory checks are complete."}}}}';
export const plan = Object.freeze({
	purpose: 'ADM-6E.5 synthetic qualification',
	method: 'POST',
	destination: 'https://api.typesafe.ai/v1/systemone',
	model: 'jev-1.14.0',
	bodySha256: hash(body),
	maxAttempts: 1,
	maxConcurrency: 1,
	spend: 'One attempt at normal TypeSafe account pricing',
	timeoutMs: 5000,
	maxResponseBytes: 4096,
	retries: 0,
	redirects: 0,
	approvalWindowMs: 300_000
});
const attemptsFile = 'attempt.json';
const receiptFile = 'receipt.json';
const ledgerName = '.flihub-jev-qualification-adm-6e5-v1';
const choices = Object.keys(JSON.parse(body).questions.assessment.criteria);

function syncDirectory(path) {
	const directory = openSync(path, 'r');
	try {
		fsyncSync(directory);
	} finally {
		closeSync(directory);
	}
}

function createDurable(path, value) {
	const fd = openSync(path, 'wx', 0o600);
	try {
		writeFileSync(fd, JSON.stringify(value) + '\n');
		fsyncSync(fd);
	} finally {
		closeSync(fd);
	}
	syncDirectory(dirname(path));
}

function validateDirectory(directory, create = false) {
	const parent = dirname(directory);
	const info = lstatSync(parent);
	if (
		!info.isDirectory() ||
		info.uid !== process.getuid() ||
		info.mode & 0o022 ||
		realpathSync(parent) !== parent
	) {
		throw new Error('A private operator-controlled ledger parent is required.');
	}
	requirePrivateDirectory(directory, { create });
	if (create) syncDirectory(parent);
}

function uncertainty(reason, metadata = {}) {
	return { outcome: 'uncertain', reason, ...metadata };
}

function consumed(directory) {
	return [attemptsFile, receiptFile].some(
		(name) => lstatSync(join(directory, name), { throwIfNoEntry: false }) !== undefined
	);
}

function acceptance(bytes, metadata) {
	let raw;
	try {
		raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
	} catch {
		return uncertainty('invalid-response', metadata);
	}
	const answer = raw?.answers?.assessment;
	const probabilities = answer?.probabilities;
	const probability = (value) => typeof value === 'number' && value >= 0 && value <= 1;
	const counts = [raw?.usage?.input_tokens, raw?.usage?.output_tokens];
	if (
		raw?.model !== plan.model ||
		Object.keys(raw?.answers ?? {}).length !== 1 ||
		answer?.type !== 'choice' ||
		!choices.includes(answer.choice) ||
		(!probability(answer.confidence) && answer.confidence !== null) ||
		Object.keys(probabilities ?? {}).length !== choices.length ||
		!choices.every(
			(key) =>
				Object.hasOwn(probabilities, key) &&
				probability(probabilities[key]) &&
				probabilities[key] <= probabilities[answer.choice]
		) ||
		Math.abs(choices.reduce((sum, key) => sum + probabilities[key], 0) - 1) > 0.001 ||
		!counts.every((count) => Number.isSafeInteger(count) && count >= 0)
	) {
		return uncertainty('invalid-response-or-usage', metadata);
	}
	return {
		outcome: metadata.requestIdSha256 ? 'usage-reported' : 'uncertain',
		...(!metadata.requestIdSha256 ? { reason: 'missing-request-correlation' } : {}),
		...metadata,
		usage: { inputTokens: counts[0], outputTokens: counts[1] },
		advisoryChoice: answer.choice,
		fixtureMatched: answer.choice === 'manual_review'
	};
}

function sendOnce({ body, plan, acceptance }, key, transport, signal) {
	return new Promise((resolve) => {
		let outbound;
		let inbound;
		let finished = false;
		let metadata = {};
		const timer = setTimeout(() => finish(uncertainty('deadline', metadata)), plan.timeoutMs);
		const interrupt = () => finish(uncertainty('interrupted', metadata));
		function finish(result) {
			if (finished) return;
			finished = true;
			clearTimeout(timer);
			signal?.removeEventListener('abort', interrupt);
			inbound?.destroy();
			outbound?.destroy();
			resolve(result);
		}
		if (signal?.aborted) return interrupt();
		signal?.addEventListener('abort', interrupt, { once: true });
		try {
			outbound = transport(
				plan.destination,
				{
					method: plan.method,
					agent: false,
					rejectUnauthorized: true,
					maxHeaderSize: 8192,
					headers: {
						Authorization: 'Bearer ' + key,
						'Content-Type': 'application/json',
						'Content-Length': Buffer.byteLength(body),
						'Accept-Encoding': 'identity'
					}
				},
				(response) => {
					if (finished) return response.destroy();
					inbound = response;
					const requestId = response.headers['x-request-id'];
					metadata = {
						httpStatus: response.statusCode,
						...(typeof requestId === 'string' &&
						requestId.length <= 256 &&
						requestId.trim().length > 0
							? { requestIdSha256: hash(requestId) }
							: {})
					};
					response.on('error', () => finish(uncertainty('response-interrupted', metadata)));
					response.on('close', () => finish(uncertainty('response-interrupted', metadata)));
					if (response.statusCode !== 200)
						return finish(uncertainty('unexpected-http-status', metadata));
					let size = 0;
					const chunks = [];
					response.on('data', (chunk) => {
						size += chunk.length;
						if (size > plan.maxResponseBytes)
							return finish(uncertainty('response-too-large', metadata));
						chunks.push(chunk);
					});
					response.on('end', () => finish(acceptance(Buffer.concat(chunks), metadata)));
				}
			);
			outbound.on('error', () => finish(uncertainty('transport-error', metadata)));
			outbound.end(body);
		} catch {
			finish(uncertainty('transport-error'));
		}
	});
}

function createOneShot({ body, plan, acceptance }) {
	const planDigest = hash(JSON.stringify(plan));
	const disclosureInput = 'APPROVE ' + planDigest;
	const dispatchInput = 'AUTHORIZE LIVE ' + planDigest;

	async function run({
		directory,
		disclosure,
		authorization,
		reviewedAt,
		getKey,
		signal,
		transport = httpsRequest,
		now = Date.now
	}) {
		const timestamp = now();
		if (
			disclosure !== disclosureInput ||
			authorization !== dispatchInput ||
			!Number.isSafeInteger(reviewedAt) ||
			!Number.isSafeInteger(timestamp) ||
			timestamp < reviewedAt ||
			timestamp - reviewedAt >= plan.approvalWindowMs ||
			signal?.aborted
		)
			return { outcome: 'not-authorized' };

		validateDirectory(directory, true);
		if (consumed(directory)) return { outcome: 'attempt-consumed' };
		const key = getKey();
		if (typeof key !== 'string' || key.length > 4096 || !/^[\x21-\x7e]+$/u.test(key))
			return { outcome: 'credential-unavailable' };
		const attempt = {
			state: 'attempt-reserved',
			planDigest,
			bodySha256: plan.bodySha256,
			model: plan.model,
			operatorUid: process.getuid(),
			disclosureApproved: true,
			dispatchAuthorized: true,
			reviewStartedAt: new Date(reviewedAt).toISOString(),
			reservedAt: new Date(timestamp).toISOString()
		};
		try {
			createDurable(join(directory, attemptsFile), attempt);
		} catch (error) {
			if (error.code === 'EEXIST') return { outcome: 'attempt-consumed' };
			throw error;
		}

		const started = performance.now();
		const sendTime = now();
		const result =
			!Number.isSafeInteger(sendTime) ||
			sendTime < timestamp ||
			sendTime - reviewedAt >= plan.approvalWindowMs
				? { outcome: 'not-sent', reason: 'approval-expired-after-reservation' }
				: await sendOnce({ body, plan, acceptance }, key, transport, signal);
		const receipt = {
			...result,
			planDigest,
			bodySha256: plan.bodySha256,
			model: plan.model,
			elapsedMs: Math.round(performance.now() - started),
			billing: 'unreconciled'
		};
		createDurable(join(directory, receiptFile), receipt);
		return receipt;
	}

	return { planDigest, disclosureInput, dispatchInput, run };
}

export { createOneShot };
export const {
	planDigest,
	disclosureInput,
	dispatchInput,
	run: runQualification
} = createOneShot({
	body,
	plan,
	acceptance
});

function inspect(directory) {
	if (!lstatSync(directory, { throwIfNoEntry: false })) return { outcome: 'no-attempt' };
	validateDirectory(directory);
	const marker = join(directory, attemptsFile);
	if (!consumed(directory)) return { outcome: 'no-attempt' };
	const receipt = join(directory, receiptFile);
	try {
		return {
			outcome: 'attempt-consumed',
			reservation: JSON.parse(readArtifact(marker, 4096).toString('utf8')),
			receipt: JSON.parse(readArtifact(receipt, 4096).toString('utf8'))
		};
	} catch {
		return {
			outcome: 'attempt-consumed',
			reason: 'Incomplete evidence. Reconcile before further action.'
		};
	}
}

export async function reviewOneShot({
	body,
	plan,
	planDigest,
	disclosureInput,
	dispatchInput,
	run,
	ledger,
	command,
	present,
	passed,
	fallback
}) {
	const directory = join(userInfo().homedir, ledger);
	const args = process.argv.slice(2);
	if (args.length === 1 && args[0] === 'status') {
		console.log(JSON.stringify(present(inspect(directory)), null, 2));
		return;
	}
	if (args.length !== 1 || args[0] !== 'review' || !process.stdin.isTTY) {
		console.error('Usage in an interactive terminal: node ' + command + ' review | status');
		process.exitCode = 2;
		return;
	}
	if (inspect(directory).outcome !== 'no-attempt') {
		console.log('Attempt already consumed. Use status and reconcile before any further action.');
		fallback?.();
		process.exitCode = 1;
		return;
	}
	const io = createInterface({ input: process.stdin, output: process.stdout });
	const abort = new AbortController();
	const interrupt = () => abort.abort();
	process.on('SIGINT', interrupt);
	process.on('SIGTERM', interrupt);
	io.on('SIGINT', interrupt);
	io.on('close', interrupt);
	try {
		console.log(JSON.stringify(plan, null, 2));
		console.log('Exact UTF-8 body (without final newline)\n' + body);
		console.log('Exact plan SHA-256\n' + planDigest);
		console.log(
			'Disclosure review only. Empty Enter cancels. An expired review must be restarted.'
		);
		console.log(disclosureInput);
		const reviewedAt = Date.now();
		const disclosure = await io.question('Disclosure> ', { signal: abort.signal });
		if (disclosure !== disclosureInput) {
			console.log('Disclosure cancelled or rejected.');
			fallback?.();
			return;
		}
		console.log('One paid live attempt at normal account pricing. Empty Enter cancels.');
		console.log(dispatchInput);
		const authorization = await io.question('Live dispatch> ', { signal: abort.signal });
		const receipt = await run({
			directory,
			disclosure,
			authorization,
			reviewedAt,
			signal: abort.signal,
			getKey: () => process.env.TYPESAFE_API_KEY
		});
		console.log(JSON.stringify(present(receipt), null, 2));
		if (!passed(receipt)) process.exitCode = 1;
	} catch (error) {
		if (error.name !== 'AbortError') throw error;
		console.log('Interrupted. Use status and reconcile before any further action.');
		fallback?.();
	} finally {
		io.close();
		process.off('SIGINT', interrupt);
		process.off('SIGTERM', interrupt);
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	try {
		await reviewOneShot({
			body,
			plan,
			planDigest,
			disclosureInput,
			dispatchInput,
			run: runQualification,
			ledger: ledgerName,
			command: 'tools/development/jev-qualification.mjs',
			present: (result) => result,
			passed: (receipt) => receipt.outcome === 'usage-reported' && receipt.fixtureMatched
		});
	} catch {
		console.error(
			'Qualification unavailable. Use status to inspect the attempt before any further action.'
		);
		process.exitCode = 1;
	}
}
