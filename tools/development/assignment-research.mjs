import { basename, dirname, join } from 'node:path/posix';

const roots = ['src', 'tests', 'tools', 'pocketbase/pb_hooks'];
const source = /\.(?:[cm]?[jt]s|svelte)$/u;
const sensitive =
	/(?:^|[./_-])(?:env|credentials?|secrets?|receipts?|private|pb_data|node_modules|database|db|sqlite[3]?|tokens?|storage|integrity)(?:[./_-]|$)/iu;
const stopWords = new Set(
	'about add after and before change check confirm existing focus for from include into issue keep only operator preserve reuse review should show verified test tests that the this use using when with without would cite exact entry roadmap supports evaluate shared infrastructure development roadmaps read evidence committed repository files work please focused required'.split(
		' '
	)
);

function words(text) {
	return (
		text
			.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
			.toLowerCase()
			.match(/[a-z]{3,}/g) ?? []
	);
}

function eligiblePath(path) {
	return (
		roots.some((root) => path.startsWith(root + '/')) &&
		/^[A-Za-z0-9_./()[\] -]{1,240}$/u.test(path) &&
		!path.split('/').some((part) => part.startsWith('.')) &&
		!sensitive.test(path) &&
		source.test(path)
	);
}

function declarations(text, terms) {
	const matches = text.matchAll(
		/^[\t ]*(export[\t ]+)?(?:async[\t ]+)?(function|class|const|let)\s+([A-Za-z][A-Za-z0-9_]{1,59})\b/gmu
	);
	const ranked = [...matches].map(([, exported, kind, name]) => {
		const relevance = words(name).filter((word) =>
			terms.some((term) => word === term || (word.length > 5 && term.startsWith(word.slice(0, 6))))
		).length;
		const declarationWeight = kind === 'function' || kind === 'class' ? 2 : 0;
		return {
			name,
			score: 4 * relevance + declarationWeight + (exported ? 1 : 0)
		};
	});
	return [...new Set(ranked.sort((a, b) => b.score - a.score).map(({ name }) => name))].slice(0, 3);
}

function references(path, text, files) {
	const found = new Set();
	for (const [, specifier] of text.matchAll(
		/(?:\bfrom\s+|\brequire\(\s*)['"]((?:\$lib\/|\.{1,2}\/)[^'"]+)['"]/gu
	)) {
		const base = specifier.startsWith('$lib/')
			? join('src/lib', specifier.slice(5))
			: join(dirname(path), specifier);
		const stem = base.replace(/\.js$/u, '');
		for (const option of [base, stem + '.ts', base + '.ts', base + '.js', join(base, 'index.ts')]) {
			if (files.has(option)) found.add(option);
		}
	}
	return found;
}

function relevant(text, subject) {
	const matched = words(text);
	return subject.filter((term) => matched.includes(term)).length >= Math.min(2, subject.length);
}

function documentationReferences(root, commit, terms, subject, git) {
	const inventory = git(root, ['ls-tree', '-r', '--name-only', commit, '--', 'README.md', 'docs']);
	if (inventory.status !== 0) return [];
	const paths = inventory.output
		.split('\n')
		.filter((path) => path === 'README.md' || /^docs\/[A-Z0-9-]+-ROADMAP\.md$/u.test(path));
	const findings = paths.flatMap((path) => {
		const pattern =
			path === 'README.md'
				? '^#{1,6} '
				: '^#{1,6} |^[[:space:]]*[-*] |^[[:space:]]*[0-9]+[.)] |^\\|';
		const result = git(root, ['grep', '-nE', '--no-textconv', '-e', pattern, commit, '--', path]);
		if (result.status !== 0) return [];
		const prefix = commit + ':' + path + ':';
		return result.output
			.split('\n')
			.filter((row) => row.startsWith(prefix))
			.flatMap((row) => {
				const entry = /^(\d+):(.+)$/u.exec(row.slice(prefix.length));
				if (!entry) return [];
				const [, line, text] = entry;
				const matches = terms.filter((term) => words(text).includes(term)).length;
				if (!matches || !relevant(text, subject)) return [];
				const prerequisite =
					/\b(?:prerequisites?|dependencies|requires?|before|pending|blocked|gated|after)\b/iu.test(
						text
					);
				return [
					{
						path,
						line,
						text: text
							.replace(/[\p{C}\s]+/gu, ' ')
							.trim()
							.slice(0, 240),
						score: matches + (text.startsWith('#') ? 1 : 0),
						prerequisite
					}
				];
			});
	});
	const ranked = findings.sort(
		(a, b) =>
			b.score - a.score || a.path.localeCompare(b.path, 'en') || Number(a.line) - Number(b.line)
	);
	const readme = ranked.filter(({ path }) => path === 'README.md').slice(0, 2);
	const roadmap = ranked.filter(({ path }) => path !== 'README.md').slice(0, 3);
	const prerequisite = ranked.find((entry) => entry.prerequisite && entry.path !== 'README.md');
	return [...new Set([...readme, ...roadmap, ...[prerequisite].filter(Boolean)])];
}

export function researchRepository({ root, commit }, objective, git, issue) {
	const keywords = (text) => [...new Set(words(text).filter((word) => !stopWords.has(word)))];
	const subject = issue
		? keywords([issue.title, issue.subject].filter(Boolean).join(' ')).slice(0, 12)
		: [];
	const terms = issue
		? [
				...new Set([
					...subject,
					...keywords([issue.refinement, objective].filter(Boolean).join(' ')).slice(0, 12)
				])
			]
		: keywords(objective).slice(0, 12);
	if (!terms.length && !issue) return null;
	const documentation =
		issue && subject.length ? documentationReferences(root, commit, terms, subject, git) : [];
	const files = new Set();
	for (const directory of roots) {
		const tree = git(root, ['ls-tree', '-rlz', commit, '--', directory]);
		if (tree.status !== 0) throw new Error('Committed research inventory is unavailable.');
		for (const entry of tree.output.split('\0')) {
			const match = /^100(?:644|755) blob [a-f0-9]{40} +([0-9]+)\t(.+)$/u.exec(entry);
			if (match && Number(match[1]) <= 65536 && eligiblePath(match[2])) files.add(match[2]);
		}
	}

	const matches = new Map();
	const literalPaths = [...files].map((path) => ':(literal)' + path);
	for (const term of files.size ? terms : []) {
		const result = git(root, [
			'grep',
			'-ilzF',
			'--no-textconv',
			'-e',
			term,
			commit,
			'--',
			...literalPaths
		]);
		if (result.status === 1) continue;
		if (result.status !== 0) throw new Error('Committed source search is unavailable.');
		for (const hit of result.output.split('\0')) {
			const path = hit.slice(commit.length + 1);
			if (!hit.startsWith(commit + ':') || !files.has(path)) continue;
			if (!matches.has(path)) matches.set(path, []);
			matches.get(path).push(term);
		}
	}
	if (!matches.size && !issue) return null;

	const pathTerms = (path) => words(basename(path));
	const rank = (path) =>
		(matches.get(path)?.length ?? 0) +
		5 * terms.filter((term) => pathTerms(path).includes(term)).length;
	const contents = new Map();
	const read = (path) => {
		if (!contents.has(path)) contents.set(path, git(root, ['show', commit + ':' + path]).output);
		return contents.get(path);
	};
	const citations = new Map();
	const ranked = [...matches.keys()]
		.sort((a, b) => rank(b) - rank(a) || a.localeCompare(b, 'en'))
		.filter((path) => {
			if (!issue) return true;
			if (!subject.length || !relevant(matches.get(path).join(' '), subject)) return false;
			const line = read(path)
				.split('\n')
				.findIndex((text) => relevant(text, subject));
			if (line < 0) return false;
			citations.set(path, line + 1);
			return true;
		});
	const primary = ranked.find((path) => !path.startsWith('tests/'));
	const test = ranked.find((path) => path.startsWith('tests/') && /\.test\./u.test(path));
	const imported = primary ? references(primary, read(primary), files) : new Set();
	const relatedImport = [...imported]
		.filter((path) => ranked.includes(path))
		.sort((a, b) => rank(b) - rank(a))[0];
	const rules = ranked.find((path) => /(?:rule|eligib)/iu.test(basename(path)) && path !== primary);
	const other = ranked.find(
		(path) => !path.startsWith('tests/') && ![primary, relatedImport, rules].includes(path)
	);
	const referencesInScope = issue?.readOnly
		? [...new Set(issue.scope?.match(/[\w.-]+(?:\/[\w.-]+)+\.[\w]+/gu) ?? [])].filter(
				(path) =>
					files.has(path) ||
					(/^docs\/[A-Z0-9-]+-ROADMAP\.md$/u.test(path) &&
						/^100(?:644|755) blob /u.test(git(root, ['ls-tree', commit, '--', path]).output))
			)
		: [];
	const paths = [...new Set([primary, relatedImport, rules, other, test].filter(Boolean))];
	const findings = paths.map((path) => {
		return {
			path,
			line: citations.get(path),
			symbols: declarations(read(path), terms),
			reason:
				path === relatedImport
					? 'Imported by the likely entry point'
					: path === test
						? 'Candidate focused regression test'
						: path === primary
							? 'Likely implementation entry point'
							: path === rules
								? 'Candidate rule or eligibility implementation'
								: 'Related implementation',
			terms: matches.get(path)
		};
	});
	return {
		findings,
		documentation,
		referencesInScope,
		readOnly: issue?.readOnly,
		paths: issue?.readOnly ? [] : [primary, test].filter(Boolean),
		issue: Boolean(issue),
		check:
			issue?.readOnly || issue?.noTests
				? null
				: test
					? "node --test '" + test + "'"
					: issue
						? null
						: 'Identify a focused test for the approved paths.',
		questions: issue?.readOnly
			? []
			: [
					'Which candidates own the behavior versus calling it? Verify the call chain and rule applicability.',
					'Which existing behavior and edge cases must the focused checks preserve?'
				]
	};
}

export function formatResearch(research) {
	const findings = research.findings.map(
		({ path, line, symbols, reason, terms }) =>
			'- ' +
			JSON.stringify(line ? path + ':' + line : path) +
			(symbols.length ? ' (' + symbols.join(', ') + ')' : '') +
			' — ' +
			(research.readOnly ? 'Reference material' : reason) +
			'; matches ' +
			terms.join(', ') +
			'.'
	);
	return [
		...(research.documentation ?? []).map(
			({ path, line, text, prerequisite }) =>
				'- ' +
				JSON.stringify(path + ':' + line) +
				(prerequisite ? ' — Possible prerequisite: ' : ' — ') +
				JSON.stringify(text)
		),
		...(research.referencesInScope ?? []).map(
			(path) => '- ' + JSON.stringify(path) + ' — Committed reference named in the operator scope.'
		),
		...findings,
		...(research.issue && !research.documentation.some(({ path }) => path !== 'README.md')
			? ['No relevant roadmap entry found at this checkpoint.']
			: []),
		...(research.paths.length
			? [
					'Proposed edit paths for operator review: ' +
						research.paths.map((path) => JSON.stringify(path)).join(', ')
				]
			: []),
		research.check
			? 'Suggested check: ' + research.check
			: 'No focused check found at this checkpoint.',
		...research.questions.map((question) => 'Open question: ' + question)
	].join('\n');
}
