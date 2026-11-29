import { createInterface } from 'node:readline/promises';
import { ownerAccountId } from '../intelligence/real-context/collector.ts';
import { isObjective } from '../intelligence/real-context/contract.ts';
import { prepareDispatchSession } from '../intelligence/real-context/dispatch-authorization.ts';
import { collectQualified } from '../intelligence/real-context/qualified-collection.ts';
import { approvalPrompt, printExactDisclosure } from './advisory-terminal.mjs';

const objective = process.argv[2];
const optional = process.argv[3] === '--include-engineering-qualification';
if (
	!isObjective(objective) ||
	process.argv.length > 4 ||
	(process.argv.length === 4 && (!optional || objective !== 'qualification-prerequisite')) ||
	!process.stdin.isTTY
) {
	console.error(
		'Usage in an interactive terminal: node tools/development/dispatch-authorization-preview.mjs qualification-prerequisite [--include-engineering-qualification] | funding-draft-reconciliation'
	);
	process.exitCode = 2;
} else {
	const io = createInterface({ input: process.stdin, output: process.stdout });
	const abort = new AbortController();
	let session;
	const cancel = () => {
		abort.abort();
		session?.cancel();
	};
	io.on('SIGINT', cancel);
	io.on('close', cancel);
	try {
		console.log(
			'Offline simulation. Qualified GitHub reads only. No external provider request is possible.'
		);
		session = await prepareDispatchSession(collectQualified, objective, optional);
		if (!abort.signal.aborted) {
			printExactDisclosure(session);
			const review = await io.question(
				approvalPrompt({
					title: '1. Exact disclosure review',
					scope:
						'Confirms the displayed disclosure locally. This grants no reservation, dispatch, or engineering authority.',
					digestLabel: 'Disclosure SHA-256',
					digest: session.disclosureDigest,
					command: 'APPROVE'
				}),
				{ signal: abort.signal }
			);
			if (review && (await session.confirm(review))) {
				console.log('Disclosure review confirmed.');
				console.log('Exact simulation binding JSON');
				console.log(session.authorizationPreview);
				const authorize = await io.question(
					approvalPrompt({
						title: '2. Offline simulation authorization',
						scope:
							'Permits one in-process fixture redemption after a freshness check. This grants no reservation, live dispatch, or engineering authority.',
						digestLabel: 'Simulation authorization SHA-256',
						digest: session.bindingDigest,
						command: 'AUTHORIZE SIMULATION'
					}),
					{ signal: abort.signal }
				);
				const grant = session.authorize(authorize);
				if (grant && !abort.signal.aborted) {
					const result = await session.redeem(grant, session.request, ownerAccountId);
					if (result) console.log(JSON.stringify(result));
					else console.log('Authorization invalidated. No external request occurred.');
				} else
					console.log(
						authorize
							? 'Simulation authorization unavailable. Start a new review to retry.'
							: 'Simulation authorization cancelled.'
					);
			} else
				console.log(
					review
						? 'Review rejected or expired. Start a new review to retry.'
						: 'Local review cancelled.'
				);
		}
	} catch {
		if (!abort.signal.aborted) {
			console.error('Qualified evidence unavailable. No external request occurred.');
			process.exitCode = 1;
		}
	} finally {
		cancel();
		io.close();
		console.log('Manual assignment preparation and evidence review remain available.');
	}
}
