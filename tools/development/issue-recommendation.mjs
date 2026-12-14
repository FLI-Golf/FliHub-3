import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { runAssignmentBuilder } from './assignment-builder.mjs';

const repository = 'FLI-Golf/FliHub-3';
const issueUrl = (number) => `https://github.com/${repository}/issues/${number}`;
const exec = promisify(execFile);
const clean = (value, limit = 180) =>
	(typeof value === 'string' ? value : '')
		.replace(/[\p{C}\s]+/gu, ' ')
		.trim()
		.slice(0, limit);

async function gh(args, signal) {
	const { stdout } = await exec('gh', args, {
		signal,
		timeout: 20000,
		maxBuffer: 2 * 1024 * 1024,
		env: { ...process.env, GH_PROMPT_DISABLED: '1' }
	});
	return JSON.parse(stdout);
}

function signals(title, labels, body = '', comments = []) {
	const planning =
		labels.some((label) =>
			/\b(milestone|historical record|accepted|merged|deployed)\b/iu.test(label)
		) || /\bmilestone\s*[—:-]/iu.test(title);
	const blocked =
		labels.some((label) => /\b(blocked|deferred|on hold)\b/iu.test(label)) ||
		/\b(?:currently blocked|blocked (?:until|by|on)|waiting (?:for|on)|remains? deferred|do not (?:start|proceed) until|prerequisite remains unmet)\b/iu.test(
			[title, body, ...comments.map((comment) => comment.body)].join('\n')
		);
	return { planning, blocked };
}

async function readDetails(selections, signal) {
	return gh(
		[
			'api',
			'graphql',
			'-f',
			`query=query { repository(owner: "FLI-Golf", name: "FliHub-3") { ${selections} } }`,
			'--hostname',
			'github.com'
		],
		signal
	);
}

function withEvidence(issue, detail) {
	const comments = detail.comments.nodes.filter((comment) => typeof comment?.body === 'string');
	const body = detail.body;
	return { ...issue, body, comments, ...signals(issue.title, issue.labels, body, comments) };
}

async function readExplicitIssue(number, signal) {
	if (!Number.isSafeInteger(number) || number < 1 || number > 2147483647) return;
	let result;
	try {
		result = await readDetails(
			`issue(number: ${number}) { number state title body labels(first: 100) { nodes { name } } milestone { title } comments(last: 5) { nodes { body url } } }`,
			signal
		);
	} catch {
		return;
	}
	const issue = result?.data?.repository?.issue;
	if (
		result?.errors?.length ||
		issue?.number !== number ||
		issue.state !== 'OPEN' ||
		!clean(issue.title) ||
		typeof issue.body !== 'string' ||
		!Array.isArray(issue.labels?.nodes) ||
		!Array.isArray(issue.comments?.nodes)
	)
		return;
	return withEvidence(
		{
			number,
			title: clean(issue.title),
			labels: issue.labels.nodes.map((label) => clean(label?.name)),
			milestone: clean(issue.milestone?.title)
		},
		issue
	);
}

export async function readIssueCandidates(signal) {
	let candidates;
	try {
		const list = await gh(
			[
				'issue',
				'list',
				'--repo',
				`github.com/${repository}`,
				'--state',
				'open',
				'--limit',
				'100',
				'--json',
				'number,title,labels,milestone'
			],
			signal
		);
		if (!Array.isArray(list)) throw new Error('Invalid issue inventory.');
		candidates = list
			.filter((issue) => Number.isSafeInteger(issue?.number) && issue.number > 0)
			.map((issue) => {
				const title = clean(issue.title);
				const labels = Array.isArray(issue.labels)
					? issue.labels.map((label) => clean(label?.name))
					: [];
				return {
					number: issue.number,
					title,
					labels,
					milestone: clean(issue.milestone?.title),
					...signals(title, labels),
					comments: []
				};
			})
			.sort(
				(a, b) =>
					Number(a.planning) - Number(b.planning) ||
					Number(a.blocked) - Number(b.blocked) ||
					b.number - a.number
			)
			.slice(0, 8);
	} catch {
		return {
			candidates: [],
			notice: 'GitHub open-issue inventory is unavailable.'
		};
	}

	if (!candidates.length) return { candidates, notice: 'No open issues were returned.' };
	// Only validated issue numbers are interpolated. The single GraphQL query contains reads.
	const selections = candidates.map(
		({ number }) =>
			`i${number}: issue(number: ${number}) { state body comments(last: 5) { nodes { body url } } }`
	);
	let result;
	try {
		result = await readDetails(selections.join(' '), signal);
	} catch {
		return {
			candidates,
			notice: 'GitHub detail read failed. Only the open-issue inventory was verified.'
		};
	}
	const detailed = candidates.flatMap((issue) => {
		const detail = result?.data?.repository?.[`i${issue.number}`];
		if (detail?.state === 'CLOSED') return [];
		if (
			detail?.state !== 'OPEN' ||
			typeof detail.body !== 'string' ||
			!Array.isArray(detail.comments?.nodes)
		)
			return [issue];
		return [withEvidence(issue, detail)];
	});
	return {
		candidates: detailed,
		notice: detailed.some((issue) => issue.body === undefined)
			? 'Some issue details were unavailable. Those issues have inventory evidence only.'
			: ''
	};
}

function refinementTerms(refinement) {
	const terms = refinement.toLowerCase().match(/[a-z]{2,}/gu) ?? [];
	const synonyms = {
		ui: ['interface', 'button', 'form', 'layout', 'screen', 'theme', 'visual'],
		jev: ['advisory', 'assignment builder', 'console', 'adm'],
		workflow: ['handoff', 'approval', 'review', 'console']
	};
	return [
		...new Set(
			terms
				.filter((term) => !['one', 'on', 'focus', 'change', 'the', 'a'].includes(term))
				.flatMap((term) => [term, ...(synonyms[term] ?? [])])
		)
	];
}

export function rankIssues(candidates, refinement = '') {
	const terms = refinementTerms(refinement);
	const requested = [...refinement.matchAll(/(?:^|[^\w#])#(\d+)\b|\bissue\s+(\d+)\b/giu)]
		.map((match) => Number(match[1] ?? match[2]))
		.find((number) => candidates.some((issue) => issue.number === number));
	return candidates
		.map((issue) => {
			const sources = [issue.body ?? '', ...issue.comments.map((comment) => comment.body)];
			const task = sources
				.flatMap((source) => source.split('\n'))
				.map(
					(line) =>
						/^\s*[-*]\s+\[ \]\s+((?:add|fix|update|review|verify|test|document|implement|check|inventory|confirm|validate|reconcile|clarify|improve|simplify)\b.+)/iu.exec(
							line
						)?.[1]
				)
				.find(Boolean);
			const prerequisite = sources
				.flatMap((source) => source.split('\n'))
				.find((line) =>
					/\b(?:blocked|deferred|waiting|prerequisite|depends on|requires .*approval|only after|before (?:starting|implementation))\b/iu.test(
						line
					)
				);
			const readyLabel = issue.labels.some((label) => /^(?:🟢\s*)?ready$/iu.test(label));
			const tier = issue.blocked
				? 3
				: issue.planning
					? 2
					: issue.body !== undefined && !prerequisite && (task || readyLabel)
						? 0
						: 1;
			const searchable =
				`${issue.title} ${issue.labels.join(' ')} ${issue.body ?? ''}`.toLowerCase();
			const match = terms.filter((term) => searchable.includes(term)).length;
			const next =
				tier === 0
					? clean(task) || `Scope the first independently verifiable change for “${issue.title}”.`
					: `Review the evidence for “${issue.title}” and confirm one bounded follow-up.`;
			const reason = [
				tier === 0
					? 'Has an unchecked action or Ready label, with no dependency signal in the sampled text.'
					: tier === 1
						? 'Readiness needs confirmation.'
						: tier === 2
							? 'Milestone or historical context.'
							: 'A label or sampled text indicates a blocker or deferral.',
				issue.number === requested ? 'Explicitly named in the operator refinement.' : '',
				match ? `Matches ${match} refinement term(s).` : ''
			]
				.filter(Boolean)
				.join(' ');
			const uncertainty =
				clean(prerequisite) ||
				(issue.body === undefined
					? 'Description and comments unavailable.'
					: 'Confirm roadmap gates, current checkpoint and owner authorization.');
			return {
				...issue,
				tier,
				match,
				next,
				task,
				reason,
				uncertainty,
				requested: issue.number === requested
			};
		})
		.sort(
			(a, b) =>
				Number(b.requested) - Number(a.requested) ||
				a.tier - b.tier ||
				b.match - a.match ||
				b.number - a.number
		);
}

function evidenceLinks(issue) {
	const url = issueUrl(issue.number);
	return [
		url,
		...issue.comments
			.map((comment) => comment.url)
			.filter(
				(link) =>
					typeof link === 'string' &&
					link.startsWith(url + '#issuecomment-') &&
					/^https:\/\/github\.com\/FLI-Golf\/FliHub-3\/issues\/\d+#issuecomment-\d+$/u.test(link)
			)
	];
}

function draftIssueFields(issue) {
	const sections = new Map(
		[...(issue.body ?? '').matchAll(/^#{2,6} ([^\n]+)\n([\s\S]*?)(?=^#{1,6} |(?![\s\S]))/gmu)].map(
			([, heading, text]) => [clean(heading).toLowerCase(), clean(text, 1001)]
		)
	);
	const section = (...headings) => {
		const text = headings.map((heading) => sections.get(heading)).find(Boolean);
		return text && Buffer.byteLength(text) <= 1000 ? text : undefined;
	};
	return {
		scope:
			section('implementation scope', 'scope') ??
			(issue.tier === 0 ? clean(issue.task) || undefined : undefined),
		exclusions: section('additional exclusions', 'exclusions', 'out of scope'),
		acceptance: section('acceptance requirements', 'acceptance criteria'),
		verification: section('required verification', 'verification')
	};
}

export async function runIssueRecommendation({ question, print, signal, ...builderOptions }) {
	try {
		print('Reading open FliHub issues and recent comments for up to eight candidates.');
		const { candidates, notice } = await readIssueCandidates(signal);
		if (signal.aborted) return;
		if (notice) print(notice);
		let refinement = '';
		while (!signal.aborted) {
			const ranked = rankIssues(candidates, refinement);
			const eligible = ranked.filter((issue) => issue.tier < 2);
			const recommended = eligible.find((issue) => issue.tier === 0);
			const requested = ranked.find((issue) => issue.requested);
			const preferred = requested ?? recommended;
			const alternative = eligible.find((issue) => issue !== preferred);
			print(
				'An explicitly named candidate takes priority. Otherwise ranking uses readiness, refinement matches and issue number.'
			);
			if (!preferred) print('Readiness is unclear. Choose an issue for follow-up or cancel.');
			for (const [label, issue] of [
				[requested ? 'Requested' : 'Recommended', preferred],
				['Strongest alternative', alternative]
			]) {
				if (!issue) continue;
				print(
					`${label} #${issue.number} ${issue.title}\nNext task: ${issue.next}\nRanking judgment: ${issue.reason}\nPrerequisite or uncertainty: ${issue.uncertainty}\nEvidence: ${evidenceLinks(issue).join(' ')}`
				);
			}
			for (const issue of ranked) {
				print(
					`#${issue.number} ${issue.title} | Open when read${issue.milestone ? ` | ${issue.milestone}` : ''} | ${issue.body === undefined ? 'Inventory only' : `Description and ${issue.comments.length} recent comment(s) read`}\n${issue.reason} ${issue.uncertainty}\n${evidenceLinks(issue).join(' ')}`
				);
			}
			const answer = (
				await question(
					'Enter an issue number, recommend, or alternative for the builder. Enter draft recommend, draft alternative, or draft <issue number> for a proposed preview. Enter a short refinement, manual, or Enter to cancel: '
				)
			).trim();
			if (!answer || signal.aborted) return;
			if (answer === 'manual')
				return runAssignmentBuilder({
					...builderOptions,
					question,
					print,
					signal
				});
			const draftSelection = /^draft\s+(recommend|alternative|#?\d+)$/u.exec(answer);
			const selection = draftSelection?.[1] ?? answer;
			let issue =
				selection === 'recommend'
					? preferred
					: selection === 'alternative'
						? alternative
						: ranked.find((candidate) => String(candidate.number) === selection.replace(/^#/u, ''));
			if (!issue && /^#?[1-9]\d*$/u.test(selection)) {
				const direct = await readExplicitIssue(Number(selection.replace(/^#/u, '')), signal);
				if (signal.aborted) return;
				if (direct) {
					[issue] = rankIssues([direct], refinement);
					print(
						`#${issue.number} ${issue.title} | Open when read\n${issue.reason} ${issue.uncertainty}\n${evidenceLinks(issue).join(' ')}`
					);
				}
			}
			if (issue) {
				const task = /[.!?]$/u.test(issue.next) ? issue.next : issue.next + '.';
				const objective = `Issue #${issue.number}: ${task}`;
				const issueEvidence = [
					`Open when read: #${issue.number} ${issue.title}.`,
					issue.body === undefined
						? 'Inventory only.'
						: `Description and ${issue.comments.length} recent comment(s) read.`,
					`Local ranking judgment: ${issue.reason}`,
					`Prerequisite or uncertainty: ${issue.uncertainty}`,
					...evidenceLinks(issue)
				].join(' ');
				return runAssignmentBuilder({
					...builderOptions,
					question,
					print,
					signal,
					proposedDraft: Boolean(draftSelection),
					initialObjective: {
						...(draftSelection ? draftIssueFields(issue) : {}),
						objective,
						issueEvidence,
						issueTitle: issue.title,
						issueSubject:
							issue.body
								?.match(/(?:^|\n)## [^\n]*Objective[^\n]*\n([\s\S]*?)(?=\n## |$)/iu)?.[1]
								?.replace(/\bunder\b[^.!?\n]*\broadmaps?\b/iu, '')
								.replace(/[\p{C}\s]+/gu, ' ')
								.trim() || issue.task,
						refinement
					}
				});
			}
			if (
				draftSelection ||
				/^#?\d+$/u.test(answer) ||
				['recommend', 'alternative'].includes(answer)
			) {
				print('That selection is unavailable.');
				continue;
			}
			refinement = answer;
		}
	} catch (error) {
		if (!signal.aborted) throw error;
	}
}
