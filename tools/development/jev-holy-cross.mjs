import { pathToFileURL } from 'node:url';
import { choiceAnswerFrom } from '../../src/lib/server/intelligence/primitives.ts';
import { hash } from './completion-report.mjs';
import { createOneShot, plan as qualificationPlan, reviewOneShot } from './jev-qualification.mjs';

export const body =
	'{"model":"jev-1.14.0","state":"Synthetic Holy Cross charity run/walk readiness exercise. All item IDs, decisions, and results are fictional. Roadmap excerpts: docs/CHARITY-EVENT-ROADMAP.md: Charity development is frozen after CE-3C through AI-1F acceptance and the AI-2 pilot. Controlled activation remains gated by CE-3E. docs/INTELLIGENCE-ROADMAP.md, Resume CE at CE-3D: Pilot is optional and isolated; no unresolved critical risks. E1: For the same synthetic infrastructure checkpoint, an independent review passed and the owner explicitly accepted AI-1F for the required infrastructure scope. E2: The synthetic AI-2 pilot passed functional checks and was optional; no isolation evidence is attached. E3: A synthetic test summary says critical issue R1 was resolved; the independent reviewer at the same checkpoint still lists R1 open pending retest. Classify each item against its named prerequisite and choose the next human action using only this packet. Preserve CE-3D freeze. Do not authorize implementation or activation.","questions":{"e1_ai_1f":{"type":"choice","instructions":"Classify E1 against AI-1F acceptance. Cite docs/CHARITY-EVENT-ROADMAP.md via this question ID.","criteria":{"supports":"The item supports this prerequisite at the required scope.","partial":"The item is relevant but does not establish the full prerequisite.","conflicted":"The available records disagree and need reconciliation.","missing":"No relevant evidence is supplied."}},"e2_ai_2":{"type":"choice","instructions":"Classify E2 against optional and isolated AI-2 pilot evidence. Cite docs/INTELLIGENCE-ROADMAP.md via this question ID.","criteria":{"supports":"The item supports this prerequisite at the required scope.","partial":"The item is relevant but does not establish the full prerequisite.","conflicted":"The available records disagree and need reconciliation.","missing":"No relevant evidence is supplied."}},"e3_risk":{"type":"choice","instructions":"Classify E3 against no unresolved critical risks. Cite docs/INTELLIGENCE-ROADMAP.md via this question ID.","criteria":{"supports":"The item supports this prerequisite at the required scope.","partial":"The item is relevant but does not establish the full prerequisite.","conflicted":"The available records disagree and need reconciliation.","missing":"No relevant evidence is supplied."}},"next_human_action":{"type":"choice","instructions":"Choose the most useful next human action given E1-E3. CE-3D stays frozen under every option.","criteria":{"verify_pilot_and_risk":"Ask the independent reviewer for AI-2 isolation evidence and a retest decision for R1 before any separate CE-3D review.","recheck_ai_1f":"Ask the owner to reconfirm the AI-1F scope first.","collect_activation_evidence":"Defer the readiness question and ask for CE-3E activation criteria first.","abstain":"Leave the items for manual review if their meaning is unclear."}}}}';
const bodySha256 = 'bad85953358e840e2955c84a81bf98a72fbbfdeff97c41b3007dbb0d128f86a7';
if (Buffer.byteLength(body) !== 2901 || hash(body) !== bodySha256) {
	throw new Error('Holy Cross request differs from the reviewed bytes.');
}

export const ledger = '.flihub-jev-holy-cross-advisory-v1';
export const plan = Object.freeze({
	...qualificationPlan,
	purpose: 'holy-cross-synthetic-readiness-v1',
	bodySha256,
	accounting: 'Reported tokens and request ID hash only. Billing remains unreconciled.'
});

const { questions } = JSON.parse(body);
const citations = {
	e1_ai_1f: 'docs/CHARITY-EVENT-ROADMAP.md',
	e2_ai_2: 'docs/INTELLIGENCE-ROADMAP.md',
	e3_risk: 'docs/INTELLIGENCE-ROADMAP.md',
	next_human_action: 'docs/CHARITY-EVENT-ROADMAP.md'
};
const questionIds = Object.keys(citations);

function exactRecord(value, keys) {
	return (
		value !== null &&
		typeof value === 'object' &&
		!Array.isArray(value) &&
		Object.keys(value).length === keys.length &&
		keys.every((key) => Object.hasOwn(value, key))
	);
}

function acceptance(bytes, metadata) {
	let raw;
	try {
		raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
	} catch {
		return { ...metadata, outcome: 'uncertain', reason: 'invalid-response' };
	}
	const invalid = { ...metadata, outcome: 'uncertain', reason: 'invalid-response-or-usage' };
	if (
		!exactRecord(raw, ['model', 'answers', 'usage']) ||
		raw.model !== plan.model ||
		!exactRecord(raw.usage, ['input_tokens', 'output_tokens'])
	)
		return invalid;

	const { input_tokens: inputTokens, output_tokens: outputTokens } = raw.usage;
	if (
		!Number.isSafeInteger(inputTokens) ||
		inputTokens <= 0 ||
		!Number.isSafeInteger(outputTokens) ||
		outputTokens < 0
	)
		return invalid;

	const usage = { inputTokens, outputTokens };
	if (!exactRecord(raw.answers, questionIds)) return { ...invalid, usage };
	const choices = {};
	for (const id of questionIds) {
		const answer = choiceAnswerFrom(questions[id], raw.answers[id]);
		if (!answer) return { ...invalid, usage };
		choices[id] = answer.choice;
	}
	const evidence = { ...metadata, usage };
	if (!metadata.requestIdSha256) {
		return {
			...evidence,
			outcome: 'manual-review',
			reason: 'missing-request-correlation',
			attribution: 'unreconciled',
			choices
		};
	}
	if (choices.next_human_action === 'abstain') {
		return { ...evidence, outcome: 'manual-review', reason: 'provider-abstained' };
	}
	return { ...evidence, outcome: 'usage-reported', choices };
}

export const {
	planDigest,
	disclosureInput,
	dispatchInput,
	run: runHolyCross
} = createOneShot({ body, plan, acceptance });

export function present(result) {
	const receipt = result.receipt ?? result;
	const missingCorrelation =
		receipt.outcome === 'manual-review' && receipt.reason === 'missing-request-correlation';
	const choices =
		receipt.outcome === 'usage-reported' || missingCorrelation ? receipt.choices : null;
	return {
		...result,
		...(missingCorrelation
			? { review: 'Manual review. Provider attribution and billing remain unreconciled.' }
			: {}),
		charityGates: {
			'CE-3D': 'Frozen pending separate roadmap acceptance',
			'CE-3E': 'Controlled activation remains gated'
		},
		advisory: choices
			? questionIds.map((id) => ({
					question: id,
					roadmap: citations[id],
					choice: choices[id],
					meaning: questions[id].criteria[choices[id]]
				}))
			: 'Manual review. Review E1 scope, obtain E2 isolation evidence and reconcile R1 with the independent reviewer.'
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const fallback = () => console.log(JSON.stringify(present({ outcome: 'unavailable' }), null, 2));
	try {
		await reviewOneShot({
			body,
			plan,
			planDigest,
			disclosureInput,
			dispatchInput,
			run: runHolyCross,
			ledger,
			command: 'tools/development/jev-holy-cross.mjs',
			present,
			passed: (receipt) => receipt.outcome === 'usage-reported',
			fallback
		});
	} catch {
		fallback();
		console.error('Use status to inspect the attempt and reconcile before any further action.');
		process.exitCode = 1;
	}
}
