import assert from 'node:assert/strict';
import childProcess, { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import {
	existsSync,
	chmodSync,
	linkSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	lstatSync,
	rmSync,
	symlinkSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
	discoverAssignmentContext,
	prepareAssignment,
	researchAssignment,
	runAssignmentBuilder
} from '../tools/development/assignment-builder.mjs';
import { launchInteractiveCodex } from '../tools/development/interactive-codex.mjs';
import {
	prepareImport,
	runCompletionReportImport
} from '../tools/development/completion-report.mjs';
import { runIssueRecommendation } from '../tools/development/issue-recommendation.mjs';

function fixture(t) {
	const root = mkdtempSync(join(tmpdir(), 'flihub-assignment-test-'));
	t.after(() =>
		import('node:fs/promises').then(({ rm }) => rm(root, { force: true, recursive: true }))
	);
	const git = (...args) =>
		execFileSync('/usr/bin/git', args, { cwd: root, encoding: 'utf8' }).trim();
	git('init', '--initial-branch=fixture');
	git('config', 'remote.origin.url', 'https://github.com/FLI-Golf/FliHub-3.git');
	git('config', 'remote.origin.fetch', '+refs/heads/*:refs/remotes/origin/*');
	mkdirSync(join(root, 'docs'));
	mkdirSync(join(root, 'tools'));
	writeFileSync(join(root, 'AGENTS.md'), 'Fixture root directions.\n');
	writeFileSync(join(root, 'tools/AGENTS.override.md'), 'Fixture scoped directions.\n');
	writeFileSync(join(root, 'docs/INTELLIGENCE-ROADMAP.md'), 'Fixture roadmap.\n');
	git('add', '.');
	git(
		'-c',
		'user.name=Fixture',
		'-c',
		'user.email=fixture@example.test',
		'commit',
		'-qm',
		'Fixture'
	);
	return { root, git };
}

const inputs = {
	kind: 'custom',
	objective: 'Improve the offline terminal instructions',
	paths: ['tools/example.mjs', 'docs/INTELLIGENCE-ROADMAP.md'],
	scope: 'Clarify the terminal workflow.',
	exclusions: 'Application routes and workers.',
	acceptance: 'Instructions include a runnable example.',
	verification: 'Run the focused offline checks.',
	commit: false,
	push: false
};
const replies = [
	'1',
	inputs.objective,
	'',
	inputs.paths.join(','),
	inputs.scope,
	inputs.exclusions,
	inputs.acceptance,
	inputs.verification,
	'no',
	'no'
];

test('reads exact local Git facts and scoped instruction inventory without writes', (t) => {
	const { root, git } = fixture(t);
	git('update-ref', 'refs/remotes/origin/fixture', 'HEAD');
	git('config', 'branch.fixture.remote', 'origin');
	git('config', 'branch.fixture.merge', 'refs/heads/fixture');
	const initial = discoverAssignmentContext(root, inputs.paths);
	assert.equal(initial.repository, 'FLI-Golf/FliHub-3');
	assert.equal(initial.branch, 'fixture');
	assert.equal(initial.commit, git('rev-parse', 'HEAD'));
	assert.equal(initial.worktree, 'Clean');
	assert.equal(initial.tracking, '0 ahead, 0 behind the local tracking ref');
	assert.ok(
		initial.instructions.some(
			(item) => item.path === 'tools/AGENTS.override.md' && item.state === 'present'
		)
	);
	assert.ok(
		initial.instructions.some((item) => item.path === 'tools/AGENTS.md' && item.state === 'missing')
	);
	assert.ok(initial.roadmaps.some((item) => item.state === 'missing'));
	assert.equal(git('status', '--porcelain'), '');
	writeFileSync(join(root, 'untracked'), 'fixture');
	assert.equal(discoverAssignmentContext(root).worktree, 'Changes present');
});

test('handles missing, detached and unexpected repository context without disclosing origin', (t) => {
	const { root, git } = fixture(t);
	assert.throws(() => discoverAssignmentContext(join(root, 'absent')), /unavailable/);
	assert.throws(() => discoverAssignmentContext(join(root, 'tools')), /repository root/);
	git('checkout', '--detach', '-q');
	assert.equal(discoverAssignmentContext(root).branch, 'Detached HEAD');
	assert.match(discoverAssignmentContext(root).tracking, /No usable/);
	git('config', '--unset', 'remote.origin.url');
	assert.throws(() => discoverAssignmentContext(root), /Origin is missing/);
	git('config', 'remote.origin.url', 'https://synthetic-token@example.test/other');
	assert.throws(() => discoverAssignmentContext(root), {
		message: 'Origin is unexpected or unavailable.'
	});
});

test('does not follow instruction symlinks or execute configured Git helpers', (t) => {
	const { root, git } = fixture(t);
	symlinkSync('/dev/null', join(root, 'AGENTS.override.md'));
	const hook = join(root, 'fixture-hook');
	writeFileSync(hook, '#!/bin/sh\ntouch ./unexpected-execution\n', {
		mode: 0o700
	});
	writeFileSync(join(root, '.gitattributes'), 'AGENTS.md filter=fixture\n');
	git('add', '.gitattributes');
	git('config', 'core.fsmonitor', hook);
	git('config', 'filter.fixture.clean', hook);
	git('config', 'filter.fixture.process', hook);
	git('config', 'filter.fixture.required', 'true');
	writeFileSync(join(root, 'AGENTS.md'), 'Changed fixture directions.\n');
	const context = discoverAssignmentContext(root);
	assert.ok(
		context.instructions.some(
			(item) => item.path === 'AGENTS.override.md' && item.state === 'unavailable'
		)
	);
	assert.equal(existsSync(join(root, 'unexpected-execution')), false);
});

test('serializes normalized custom input deterministically with explicit boundaries and reporting', (t) => {
	const { root } = fixture(t);
	const first = prepareAssignment(root, inputs);
	const second = prepareAssignment(root, {
		...inputs,
		objective: '  ' + inputs.objective + ' ',
		paths: [...inputs.paths].reverse()
	});
	assert.deepEqual(first, second);
	for (const section of [
		'Authority and safety',
		'Development objective',
		'Observed repository context',
		'Governing instruction files',
		'Relevant roadmaps',
		'Implementation scope',
		'Additional exclusions',
		'Git authorization declarations',
		'Acceptance requirements',
		'Required verification',
		'Mandatory completion report'
	])
		assert.ok(first.text.includes(section), section);
	assert.match(first.text, /Format version: 1/);
	assert.match(first.text, /Local commit: Excluded\nPush: Excluded/);
	assert.match(first.text, /Live remote state: unverified/);
	assert.match(first.text, /including when blocked/);
	assert.match(
		first.text,
		new RegExp('code /tmp/flihub-development-assignment-' + first.id + '-report.txt')
	);
	assert.match(first.text, /exact path and the same command for manual execution/);
	assert.match(first.text, /only if the specified acceptance gates actually pass/);
	assert.match(
		prepareAssignment(root, { ...inputs, commit: true }).text,
		/Local commit: Operator marks in scope[^\n]*\nPush: Excluded/
	);
});

test('supports the fixed documented roadmap objective and rejects a missing roadmap', (t) => {
	const { root, git } = fixture(t);
	const roadmap = {
		...inputs,
		kind: 'roadmap',
		objective: 'Ignored arbitrary phase'
	};
	assert.match(
		prepareAssignment(root, roadmap).text,
		/milestone 3\)\nObjective: "Add human assignment review and export\."/
	);
	git('rm', '-q', 'docs/INTELLIGENCE-ROADMAP.md');
	assert.throws(() => prepareAssignment(root, roadmap), /roadmap is unavailable/);
});

test('rejects malformed fields, traversal and terminal controls', (t) => {
	const { root } = fixture(t);
	for (const override of [
		{ kind: 'arbitrary' },
		{ paths: [] },
		{ objective: '' },
		{ acceptance: 'a\nb' },
		{ objective: 'x'.repeat(1201) },
		{ scope: 'Scope\x1b[1m' },
		{ push: 'yes' },
		{ paths: ['../secret'] },
		{ paths: ['/outside'] },
		{ paths: ['.git/config'] }
	])
		assert.throws(() => prepareAssignment(root, { ...inputs, ...override }));
	const shellText = 'Inert example: $(touch unexpected-execution)';
	assert.ok(
		prepareAssignment(root, { ...inputs, objective: shellText }).text.includes(
			JSON.stringify(shellText)
		)
	);
	assert.equal(existsSync(join(root, 'unexpected-execution')), false);
});

test('console allows cancellation and revision and copies reviewed text without creating an artifact', async (t) => {
	const { root, git } = fixture(t);
	const before = readdirSync(root);
	const drive = async (answers) => {
		const output = [];
		await runAssignmentBuilder({
			question: async () => answers.shift() ?? '',
			print: (line) => output.push(line),
			repository: root,
			signal: new AbortController().signal
		});
		return output.filter((line) => line.startsWith('# FliHub development assignment'));
	};
	assert.equal((await drive([''])).length, 0);
	assert.equal((await drive([...replies, ''])).length, 1);
	const revised = [...replies];
	revised[1] = 'Revised objective';
	const reviewed = await drive([...replies, 'revise', ...revised, 'copy']);
	assert.equal(reviewed.length, 3);
	assert.equal(reviewed[1], reviewed[2]);
	assert.match(reviewed[2], /Revised objective/);
	assert.deepEqual(readdirSync(root), before);
	assert.equal(git('status', '--porcelain'), '');
});

test('console refuses stale review when the working status changes', async (t) => {
	const { root } = fixture(t);
	const answers = [...replies];
	const output = [];
	await runAssignmentBuilder({
		question: async (prompt) => {
			if (prompt.startsWith('Enter copy')) {
				writeFileSync(join(root, 'new-local-file'), 'changed');
				return 'copy';
			}
			return answers.shift() ?? '';
		},
		print: (line) => output.push(line),
		repository: root,
		signal: new AbortController().signal
	});
	assert.equal(
		output.filter((line) => line.startsWith('# FliHub development assignment')).length,
		1
	);
	assert.ok(output.some((line) => line.includes('checkpoint changed')));
});

test('review and export start only fixed Git inspections and makes no provider requests', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const realSpawn = childProcess.spawnSync;
	const observed = [];
	t.mock.method(childProcess, 'spawnSync', (program, args, options) => {
		assert.equal(program, '/usr/bin/git');
		assert.equal(options.shell, undefined);
		assert.equal(options.env.TYPESAFE_API_KEY, undefined);
		observed.push(args);
		return realSpawn(program, args, options);
	});
	t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected provider request'));
	syncBuiltinESMExports();
	try {
		const answers = [...replies, approvalFor(draft), 'export'];
		const output = [];
		await runAssignmentBuilder({
			question: async () => answers.shift() ?? '',
			print: (line) => output.push(line),
			repository: root,
			signal: new AbortController().signal
		});
		assert.equal(answers.length, 0);
		assert.equal(
			output.filter((line) => line.startsWith('# FliHub development assignment')).length,
			1
		);
		assert.equal(readFileSync(path, 'utf8'), draft.text);
		assert.ok(observed.length > 0);
		assert.ok(observed.every((args) => !args.includes(inputs.objective)));
	} finally {
		t.mock.restoreAll();
		syncBuiltinESMExports();
	}
});

const approvalFor = ({ text }) => `approve ${createHash('sha256').update(text).digest('hex')}`;

function exportDestination(t, draft) {
	const path = `/tmp/flihub-development-assignment-${draft.id}.txt`;
	assert.throws(() => lstatSync(path), { code: 'ENOENT' });
	t.after(() => rmSync(path, { force: true }));
	return path;
}

async function reviewSession(root, answers, beforeAnswer = () => {}) {
	const output = [];
	await runAssignmentBuilder({
		question: async (prompt) => {
			beforeAnswer(prompt);
			return answers.shift() ?? '';
		},
		print: (line) => output.push(line),
		repository: root,
		signal: new AbortController().signal
	});
	return output;
}

test('repeated copy keeps the same approval and exact export bytes', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const approval = approvalFor(draft);
	const output = await reviewSession(root, [...replies, 'copy', 'copy', approval, 'export']);
	assert.equal(output.filter((line) => line === draft.text).length, 3);
	assert.equal(output.filter((line) => line.endsWith(approval)).length, 3);
	assert.equal(readFileSync(path, 'utf8'), draft.text);
});

test('copy leaves cancellation, export and launch unapproved', async (t) => {
	const { root } = fixture(t);
	const path = exportDestination(t, prepareAssignment(root, inputs));
	for (const action of ['', 'export', '1']) {
		const answers = [...replies, 'copy', action];
		const output = [];
		await runAssignmentBuilder({
			repository: root,
			signal: new AbortController().signal,
			question: async () => answers.shift() ?? '',
			print: (line) => output.push(line),
			withTerminal: () => assert.fail('Unexpected terminal'),
			launch: () => assert.fail('Unexpected launch')
		});
		assert.deepEqual(answers, []);
		assert.equal(
			output.some((line) => line.includes('Assignment action refused')),
			Boolean(action)
		);
		assert.equal(existsSync(path), false);
	}
});

test('exports the exact approved bytes as a private file and prints the editor command', async (t) => {
	const { root, git } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const approval = approvalFor(draft);
	const output = await reviewSession(root, [...replies, approval, 'export']);
	assert.ok(output.some((line) => line.endsWith(approval)));
	assert.equal(
		output.find((line) => line.startsWith('# FliHub development assignment')),
		draft.text
	);
	assert.deepEqual(readFileSync(path), Buffer.from(draft.text));
	assert.equal(lstatSync(path).mode & 0o777, 0o600);
	assert.ok(
		output.includes(`Exported assignment: ${path}
Open in VS Code: code -- '${path}'`)
	);
	assert.equal(git('status', '--porcelain'), '');
});

test('requires exact approval and refuses unsafe export commands', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	for (const commands of [
		['export'],
		['approve', 'export'],
		[approvalFor(draft) + '0', 'export'],
		[approvalFor(draft), 'export /tmp/../unapproved-assignment.txt']
	]) {
		const output = await reviewSession(root, [...replies, ...commands]);
		assert.ok(output.some((line) => line.includes('Assignment action refused')));
		assert.throws(() => lstatSync(path), { code: 'ENOENT' });
	}
});

test('cancel after approving creates no artifact', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	await reviewSession(root, [...replies, approvalFor(draft), '']);
	assert.throws(() => lstatSync(path), { code: 'ENOENT' });
});

test('revision retains unchanged inputs and requires approval of the revised text', async (t) => {
	const { root } = fixture(t);
	const original = prepareAssignment(root, inputs);
	const objective = 'Revised custom assignment';
	const revised = prepareAssignment(root, { ...inputs, objective });
	const originalPath = exportDestination(t, original);
	const revisedPath = exportDestination(t, revised);
	const edits = ['1', objective, '', '', '', '', '', '', '', ''];
	const start = [...replies, approvalFor(original), 'revise', ...edits];
	const refusal = await reviewSession(root, [
		...replies,
		'copy',
		'revise',
		...edits,
		approvalFor(original),
		'export'
	]);
	assert.ok(refusal.some((line) => line.includes('Assignment action refused')));
	assert.throws(() => lstatSync(revisedPath), { code: 'ENOENT' });
	await reviewSession(root, [...start, approvalFor(revised), 'export']);
	assert.equal(readFileSync(revisedPath, 'utf8'), revised.text);
	assert.throws(() => lstatSync(originalPath), { code: 'ENOENT' });
});

test('revalidates repository context after approval and before export', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const output = await reviewSession(root, [...replies, approvalFor(draft), 'export'], (prompt) => {
		if (prompt.startsWith('Exact text approved')) {
			writeFileSync(join(root, 'unreviewed-change'), 'fixture');
		}
	});
	assert.ok(output.some((line) => line.includes('checkpoint changed')));
	assert.throws(() => lstatSync(path), { code: 'ENOENT' });
});

test('refuses to overwrite either an existing file or a symlink', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const commands = [...replies, approvalFor(draft), 'export'];
	writeFileSync(path, 'existing export', { flag: 'wx' });
	const collision = await reviewSession(root, [...commands]);
	assert.ok(collision.some((line) => line.includes('destination already exists')));
	assert.equal(readFileSync(path, 'utf8'), 'existing export');
	rmSync(path);

	const target = join(root, 'absent-symlink-target');
	symlinkSync(target, path);
	const symlink = await reviewSession(root, [...commands]);
	assert.ok(symlink.some((line) => line.includes('destination already exists')));
	assert.ok(lstatSync(path).isSymbolicLink());
	assert.equal(existsSync(target), false);
});

test('manual handoff exports exact bytes, summarizes the checkpoint and supports report import', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const report = `/tmp/flihub-development-assignment-${draft.id}-report.txt`;
	assert.equal(existsSync(report), false);
	t.after(() => rmSync(report, { force: true }));
	const output = await reviewSession(root, [...replies, approvalFor(draft), '2', '']);
	assert.deepEqual(readFileSync(path), Buffer.from(draft.text));
	assert.equal(lstatSync(path).mode & 0o777, 0o600);
	const handoff = output.find((line) => line.startsWith('Manual handoff'));
	const summary = handoff.slice(handoff.indexOf('Manual handoff summary:'));
	for (const expected of [
		`Assignment file: ${path}`,
		`Approved worktree: ${JSON.stringify(root)}`,
		`Branch: ${draft.context.branch}`,
		`Commit: ${draft.context.commit}`,
		`Assignment SHA-256: ${approvalFor(draft).slice(8)}`,
		`Expected completion report: ${report}`,
		`code -- '${path}'`,
		'read the exported assignment and verify its assigned worktree'
	])
		assert.ok(summary.includes(expected), expected);
	assert.match(handoff, /clipboard not copied/u);
	writeFileSync(
		report,
		`# FliHub completion report
Report format version: 1
Assignment ID: ${draft.id}
Assignment format version: 1
Starting checkpoint: ${draft.context.commit}
Ending checkpoint: ${draft.context.commit}

## Changed files
None.
## Completed work
Synthetic fixture.
## Verification
Synthetic evidence.
## Git status
Clean.
## Remaining work
None.
`,
		{ flag: 'wx', mode: 0o600 }
	);
	const prepared = prepareImport(draft.id);
	assert.equal(prepared.reference.sha256, approvalFor(draft).slice(8));
	const record = `/tmp/flihub-completion-reports-${process.getuid()}/${draft.id}-${prepared.sha256}.json`;
	assert.equal(existsSync(record), false);
	t.after(() => rmSync(record, { force: true }));
	const imported = [];
	await runCompletionReportImport({
		assignmentId: draft.id,
		expectedAssignmentSha256: prepared.reference.sha256,
		question: async () => 'import',
		print: (line) => imported.push(line),
		signal: new AbortController().signal
	});
	assert.ok(imported.some((line) => line.startsWith('Saved unverified report:')));
	assert.equal(
		JSON.parse(readFileSync(record, 'utf8')).assignment.sha256,
		prepared.reference.sha256
	);
});

test('reuses only identical safe private assignments and preserves rejected artifacts', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	writeFileSync(path, draft.text, { flag: 'wx', mode: 0o600 });
	const reused = await reviewSession(root, [...replies, approvalFor(draft), '2', '']);
	assert.ok(reused.some((line) => line === `Reused verified assignment: ${path}`));
	assert.deepEqual(readFileSync(path), Buffer.from(draft.text));
	chmodSync(path, 0o644);
	const unsafe = await reviewSession(root, [...replies, approvalFor(draft), '2', '']);
	assert.ok(unsafe.some((line) => line.includes('unsafe')));
	assert.equal(lstatSync(path).mode & 0o777, 0o644);
	chmodSync(path, 0o600);
	const alias = `${path}.fixture-link`;
	linkSync(path, alias);
	t.after(() => rmSync(alias, { force: true }));
	const linked = await reviewSession(root, [...replies, approvalFor(draft), '2', '']);
	assert.ok(linked.some((line) => line.includes('unsafe')));
	assert.deepEqual(readFileSync(path), Buffer.from(draft.text));
});

test('failed export preserves approval and permits retrieval and retry after collision removal', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	writeFileSync(path, 'different synthetic artifact', { flag: 'wx', mode: 0o600 });
	let approvedPrompts = 0;
	const output = await reviewSession(
		root,
		[...replies, approvalFor(draft), '2', 'copy', '2', ''],
		(prompt) => {
			if (prompt.startsWith('Exact text approved') && ++approvedPrompts === 3) {
				assert.equal(readFileSync(path, 'utf8'), 'different synthetic artifact');
				rmSync(path);
			}
		}
	);
	assert.ok(output.some((line) => /different contents.*available for retry/u.test(line)));
	assert.ok(output.some((line) => /Assignment displayed; clipboard not copied/u.test(line)));
	assert.ok(output.some((line) => line.startsWith('Manual handoff')));
	assert.deepEqual(readFileSync(path), Buffer.from(draft.text));
});

test('clipboard reports actual command success and failure independently of display and export', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const realSpawn = childProcess.spawnSync;
	const calls = [];
	t.mock.method(childProcess, 'spawnSync', (program, args, options) => {
		if (program === '/usr/bin/git') return realSpawn(program, args, options);
		calls.push({ program, args, input: options.input, env: options.env });
		return { status: calls.length === 4 ? 0 : 1, signal: null };
	});
	syncBuiltinESMExports();
	try {
		const output = await reviewSession(root, [
			...replies,
			approvalFor(draft),
			'copy',
			'clipboard',
			'clipboard',
			'export',
			''
		]);
		assert.ok(output.some((line) => line.includes('Assignment displayed; clipboard not copied')));
		assert.ok(output.some((line) => line.includes('Clipboard copy failed or is unavailable')));
		assert.equal(output.filter((line) => line === 'Assignment copied to clipboard.').length, 1);
		assert.deepEqual(
			calls.map((call) => call.program),
			['wl-copy', 'xclip', 'wl-copy', 'xclip']
		);
		assert.ok(calls.every((call) => call.input === draft.text));
		assert.ok(calls.every((call) => !Object.hasOwn(call.env, 'TYPESAFE_API_KEY')));
		assert.deepEqual(readFileSync(path), Buffer.from(draft.text));
	} finally {
		t.mock.restoreAll();
		syncBuiltinESMExports();
	}
});

test('sensitive assignment text is refused for export and clipboard without losing the draft', async (t) => {
	const { root } = fixture(t);
	const sensitive = { ...inputs, objective: `Synthetic token sk-${'a'.repeat(24)}` };
	const draft = prepareAssignment(root, sensitive);
	const path = exportDestination(t, draft);
	const output = [];
	const answers = [
		...replies.slice(0, 1),
		sensitive.objective,
		...replies.slice(2),
		approvalFor(draft),
		'clipboard',
		'2',
		''
	];
	await runAssignmentBuilder({
		repository: root,
		signal: new AbortController().signal,
		question: async () => answers.shift() ?? '',
		print: (line) => output.push(line),
		clipboard: () => assert.fail('Sensitive text must not reach the clipboard')
	});
	assert.equal(output.filter((line) => line.includes('credential signature')).length, 2);
	assert.ok(output.every((line) => !line.startsWith('Manual handoff')));
	assert.equal(existsSync(path), false);
});

test('interrupted handoff retries export without losing recovery context', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const path = exportDestination(t, draft);
	const answers = [...replies, approvalFor(draft), '1', 'export', '2', '2', ''];
	let recoveryPrompts = 0;
	const output = [];
	await runAssignmentBuilder({
		repository: root,
		signal: new AbortController().signal,
		question: async (prompt) => {
			if (prompt.startsWith('Enter 2 to prepare') && ++recoveryPrompts === 2) {
				assert.equal(readFileSync(path, 'utf8'), 'conflicting fixture');
				rmSync(path);
			}
			return answers.shift() ?? '';
		},
		print: (line) => output.push(line),
		withTerminal: (run) => run(),
		launch: () => {
			writeFileSync(path, 'conflicting fixture');
			writeFileSync(join(root, 'changed-after-launch'), 'changed');
			return { started: true, code: null, signal: 'SIGINT' };
		}
	});
	assert.deepEqual(answers, []);
	assert.ok(output.some((line) => /different contents.*available for retry/u.test(line)));
	const handoff = output.find((line) => line.startsWith('Manual handoff'));
	assert.match(handoff, /Recovery — incomplete/u);
	assert.match(handoff, /signal SIGINT/u);
	assert.deepEqual(readFileSync(path), Buffer.from(draft.text));
});

test('research searches committed source, follows imports and keeps proposed paths advisory', async (t) => {
	const { root, git } = fixture(t);
	mkdirSync(join(root, 'src/lib'), { recursive: true });
	mkdirSync(join(root, 'tests'));
	const entry = 'src/lib/QuickTournamentSetup.svelte';
	const helper = 'src/lib/fantasy-rules.ts';
	const focusedTest = 'tests/quick-tournament.test.mjs';
	writeFileSync(
		join(root, entry),
		`<script>
import { fantasyEligibility } from './fantasy-rules.js';
const fantasyPreview = fantasyEligibility();
</script>`
	);
	writeFileSync(join(root, helper), 'export function fantasyEligibility() { return true; }');
	writeFileSync(join(root, focusedTest), '// Quick Tournament fantasy eligibility preview');
	writeFileSync(
		join(root, 'src/lib/fantasy-preview.env.ts'),
		'Quick Tournament fantasy eligibility preview'
	);
	symlinkSync('/dev/null', join(root, 'src/lib/quick-tournament-link.ts'));
	git('add', '.');
	git(
		'-c',
		'user.name=Fixture',
		'-c',
		'user.email=fixture@example.test',
		'commit',
		'-qm',
		'Research fixture'
	);
	writeFileSync(
		join(root, 'src/lib/fantasy-preview-only.ts'),
		'Quick Tournament fantasy eligibility preview'
	);
	const objective = 'Add fantasy eligibility preview to Quick Tournament Setup';
	const context = discoverAssignmentContext(root);
	const research = researchAssignment(context, objective);
	assert.deepEqual(research.paths, [entry, focusedTest]);
	assert.ok(
		research.findings.some(
			({ path, symbols, reason }) =>
				path === helper && symbols.includes('fantasyEligibility') && reason.includes('Imported')
		)
	);
	for (const finding of research.findings) {
		assert.doesNotMatch(finding.path, /env|link|only/);
	}
	assert.equal(researchAssignment(context, 'xylophone'), null);

	const draft = prepareAssignment(root, {
		...inputs,
		objective,
		paths: [entry],
		research: true,
		researchCommit: context.commit
	});
	assert.match(draft.text, /## Reviewed local research/);
	assert.deepEqual(draft.paths, [entry]);
	assert.match(
		draft.text,
		/## Implementation scope\nPaths: "src\/lib\/QuickTournamentSetup.svelte"\n/
	);
	const terminal = await reviewSession(root, [
		'1',
		objective,
		'research',
		entry,
		inputs.scope,
		inputs.exclusions,
		inputs.acceptance,
		inputs.verification,
		'no',
		'no',
		'copy'
	]);
	assert.ok(terminal.some((line) => line.includes('Proposed edit paths for operator review')));
	assert.ok(terminal.some((line) => line === draft.text));
	const adopted = prepareAssignment(root, {
		...inputs,
		objective,
		paths: research.paths,
		research: true,
		researchCommit: context.commit
	});
	const adoptedPath = exportDestination(t, adopted);
	await reviewSession(root, [
		'1',
		objective,
		'research',
		'proposed',
		inputs.scope,
		inputs.exclusions,
		inputs.acceptance,
		inputs.verification,
		'no',
		'no',
		approvalFor(adopted),
		'export'
	]);
	assert.equal(readFileSync(adoptedPath, 'utf8'), adopted.text);

	const prompts = [];
	const corrected = await reviewSession(
		root,
		[
			'1',
			objective,
			'research',
			Array(9).fill(entry).join(','),
			'proposed',
			inputs.scope,
			inputs.exclusions,
			inputs.acceptance,
			inputs.verification,
			'no',
			'no',
			''
		],
		(prompt) => prompts.push(prompt)
	);
	assert.ok(corrected.some((message) => /Entered 9 scope paths; the maximum is 8/u.test(message)));
	assert.equal(
		corrected.filter((message) => message.includes('Proposed edit paths for operator review'))
			.length,
		2
	);
	assert.ok(corrected.includes(adopted.text));
	assert.equal(
		prompts.filter((prompt) => prompt.startsWith('Custom development objective')).length,
		1
	);
	assert.equal(prompts.filter((prompt) => prompt.startsWith('Enter research')).length, 1);
	assert.equal(prompts.filter((prompt) => prompt.startsWith('Scope paths')).length, 2);
});

test('scope paths are validated before subsequent questions and can be corrected or cancelled', async (t) => {
	const { root } = fixture(t);
	const eight = Array.from({ length: 8 }, (_, index) => `tools/file-${index}.mjs`);
	for (const paths of [inputs.paths, eight]) {
		const prompts = [];
		const output = await reviewSession(
			root,
			[...replies.slice(0, 3), paths.join(','), ...replies.slice(4), ''],
			(prompt) => prompts.push(prompt)
		);
		assert.ok(prompts.some((prompt) => /^Scope paths \(maximum 8,/u.test(prompt)));
		assert.equal(prompts.filter((prompt) => prompt.startsWith('Scope paths')).length, 1);
		assert.ok(output.includes(prepareAssignment(root, { ...inputs, paths }).text));
	}

	const nine = [...eight, 'tools/file-8.mjs'];
	const prompts = [];
	const output = await reviewSession(
		root,
		[
			...replies.slice(0, 3),
			nine.join(','),
			'../invalid',
			eight.join(','),
			...replies.slice(4),
			''
		],
		(prompt) => prompts.push(prompt)
	);
	assert.ok(
		output.some((message) =>
			/Entered 9 scope paths; the maximum is 8\. Remove paths/u.test(message)
		)
	);
	assert.ok(output.some((message) => /without traversal/u.test(message)));
	const scopePrompts = prompts.filter((prompt) => prompt.startsWith('Scope paths'));
	assert.equal(scopePrompts.length, 3);
	assert.match(scopePrompts[1], /Correct the scope, or Enter to cancel/u);
	assert.ok(
		prompts.indexOf(scopePrompts[2]) <
			prompts.findIndex((prompt) => prompt.startsWith('Implementation scope'))
	);
	assert.ok(output.includes(prepareAssignment(root, { ...inputs, paths: eight }).text));
	assert.throws(
		() => prepareAssignment(root, { ...inputs, paths: nine }),
		/Entered 9 scope paths/u
	);

	const cancelledPrompts = [];
	const cancelled = await reviewSession(
		root,
		[...replies.slice(0, 3), nine.join(','), ''],
		(prompt) => cancelledPrompts.push(prompt)
	);
	assert.ok(!cancelledPrompts.some((prompt) => prompt.startsWith('Implementation scope')));
	assert.ok(!cancelled.some((message) => message.startsWith('# FliHub development assignment')));
});

test('builder asks for explicit paths when there is no proposal', async (t) => {
	const { root } = fixture(t);
	const prompts = [];
	const capturePrompt = (prompt) => prompts.push(prompt);
	const terminal = await reviewSession(
		root,
		[...replies.slice(0, 3), 'proposed', 'tools/example.mjs, README.md', ...replies.slice(4), ''],
		capturePrompt
	);
	const draft = terminal.find((line) => line.startsWith('# FliHub development assignment'));
	assert.match(draft, /## Implementation scope\nPaths: "README\.md", "tools\/example\.mjs"\n/u);
	const cancelled = await reviewSession(
		root,
		[...replies.slice(0, 3), 'proposed', ''],
		capturePrompt
	);
	assert.equal(
		prompts.filter((prompt) => prompt.includes('No proposed paths are available')).length,
		2
	);
	assert.ok(!cancelled.some((line) => line.startsWith('# FliHub development assignment')));
});

test('explicit interactive handoff sends the approved bytes and authorization to a local stub', async (t) => {
	const { root } = fixture(t);
	const draft = prepareAssignment(root, inputs);
	const exported = exportDestination(t, draft);
	const reportPath = `/tmp/flihub-development-assignment-${draft.id}-report.txt`;
	assert.equal(existsSync(reportPath), false);
	t.after(() => rmSync(reportPath, { force: true }));
	const captured = join(root, 'captured.json');
	const stubRoot = mkdtempSync(join(tmpdir(), 'flihub-codex-stub-'));
	t.after(() => rmSync(stubRoot, { recursive: true, force: true }));
	const stub = join(stubRoot, 'codex-stub');
	writeFileSync(
		stub,
		`#!${process.execPath}
const fs = require('node:fs');
fs.writeFileSync(${JSON.stringify(captured)}, JSON.stringify({
	args: process.argv.slice(2), root: process.cwd(),
	jevKeyPresent: Object.hasOwn(process.env, 'TYPESAFE_API_KEY')
}));
fs.writeFileSync(${JSON.stringify(reportPath)}, ${JSON.stringify(
			`# FliHub completion report
Report format version: 1
Assignment ID: ${draft.id}
Assignment format version: 1
Starting checkpoint: ${draft.context.commit}
Ending checkpoint: ${draft.context.commit}

## Changed files
None.
## Completed work
Stub evidence.
## Incomplete work
None.
## Blockers
None.
## Verification
Stub evidence.
## Git status
Clean.
## Security outcomes
Offline fixture.
## Remaining work
None.
`
		)}, { mode: 0o600 });
process.exit(0);
`,
		{ mode: 0o700 }
	);
	const output = [];
	const prompts = [];
	const answers = [...replies, approvalFor(draft), '1', 'export', 'review', ''];
	await runAssignmentBuilder({
		question: async (prompt) => {
			prompts.push(prompt);
			return answers.shift() ?? '';
		},
		print: (line) => output.push(line),
		repository: root,
		signal: new AbortController().signal,
		withTerminal: (run) => run(),
		launch: (options) => launchInteractiveCodex(options, stub)
	});
	assert.deepEqual(readFileSync(exported), Buffer.from(draft.text));
	const invocation = JSON.parse(readFileSync(captured, 'utf8'));
	assert.equal(invocation.root, root);
	assert.equal(invocation.jevKeyPresent, false);
	assert.deepEqual(invocation.args.slice(0, -1), [
		'--no-daemon',
		'--sandbox',
		'workspace-write',
		'--cd',
		root,
		'--'
	]);
	const prompt = invocation.args.at(-1);
	assert.match(prompt, /^Operator authorization for this interactive session/);
	assert.ok(prompt.includes(approvalFor(draft).slice('approve '.length)));
	assert.ok(prompt.endsWith(draft.text + '--- End exact approved assignment ---\n'));
	assert.match(prompt, /\n## Changed files\nNone\.\n\n/u);
	assert.match(prompt, /Use only the standalone line "None\." in that section/u);
	assert.match(
		prompt,
		/Use "Incomplete work" and "Remaining work" only for unfinished requirements of the approved assignment\. Put "None\." in each section/u
	);
	assert.match(prompt, /optional follow-ups under "Completed work"/u);
	assert.match(prompt, /out-of-scope limitations under "Security outcomes"/u);
	assert.match(
		prompt,
		/skipped out-of-scope checks and why they were skipped under "Verification"/u
	);
	assert.ok(output.some((line) => line.includes(`Assignment: ${draft.id}\nWorktree: ${root}`)));
	assert.ok(output.some((line) => line.includes('Codex usage status: Unknown')));
	assert.ok(output.some((line) => line.startsWith('Running')));
	assert.ok(output.includes('Codex exited with code 0.'));
	assert.ok(output.some((line) => line.startsWith('Report ready')));
	assert.ok(output.some((line) => line.includes('acceptance is pending')));
	assert.ok(output.some((line) => line.includes('unverified worker claims')));
	assert.ok(prompts.every((line) => !line.startsWith('Exported assignment ID')));
});

for (const state of ['usage-limit', 'interrupted', 'refused', 'manual', 'cancel-export']) {
	test(`approved handoff handles ${state} and preserves authorization and recovery boundaries`, async (t) => {
		const { root } = fixture(t);
		const dirtyPath = join(root, 'tools/example.mjs');
		writeFileSync(dirtyPath, 'pre-existing local change');
		const draft = prepareAssignment(root, inputs);
		const path = exportDestination(t, draft);
		const reportPath = `/tmp/flihub-development-assignment-${draft.id}-report.txt`;
		assert.equal(existsSync(reportPath), false);
		t.after(() => rmSync(reportPath, { force: true }));
		const output = [];
		const mayLaunch = state === 'usage-limit' || state === 'interrupted';
		const choices = state === 'manual' ? ['2'] : ['1', state === 'cancel-export' ? '' : 'export'];
		const answers = [
			...replies,
			approvalFor(draft),
			...choices,
			...(mayLaunch ? ['2'] : []),
			...(state === 'manual' || mayLaunch ? [''] : [])
		];
		let launches = 0;
		await runAssignmentBuilder({
			question: async (prompt) => {
				if (state === 'refused' && prompt.startsWith('Enter export to save')) {
					writeFileSync(join(root, 'changed-after-approval'), 'local change');
				}
				assert.ok(answers.length, prompt);
				return answers.shift();
			},
			print: (line) => output.push(line),
			repository: root,
			signal: new AbortController().signal,
			withTerminal: (run) => run(),
			launch: () => {
				assert.ok(mayLaunch);
				launches++;
				writeFileSync(dirtyPath, 'changed contents with the same status');
				if (state === 'interrupted')
					writeFileSync(
						reportPath,
						'Partial fixture report. A check was started; its result is unknown.',
						{
							mode: 0o600
						}
					);
				return state === 'usage-limit'
					? { started: true, code: 1, signal: null, reason: 'usage-limit' }
					: { started: true, code: null, signal: 'SIGINT' };
			}
		});
		assert.deepEqual(answers, []);
		assert.equal(launches, mayLaunch ? 1 : 0);
		assert.equal(existsSync(path), mayLaunch || state === 'manual');
		assert.ok(output.some((line) => line.includes('Codex usage status: Unknown')));
		const handoff = output.find((line) => line.startsWith('Manual handoff'));
		if (state === 'manual' || mayLaunch) {
			assert.ok(handoff.includes(draft.text + '--- End exact approved assignment ---'));
		} else {
			assert.equal(handoff, undefined);
		}
		if (mayLaunch) {
			assert.match(handoff, /Recovery — incomplete/u);
			assert.match(handoff, /worktree Changes present/u);
			assert.match(handoff, /already-dirty files may have changed/u);
			assert.match(handoff, /Remaining work: reconcile/u);
			if (state === 'interrupted') {
				assert.match(handoff, /signal SIGINT/u);
				assert.match(handoff, /Partial fixture report/u);
				assert.match(handoff, /identity and claims are unverified/u);
			} else {
				assert.match(handoff, /reported a usage limit/u);
				assert.match(handoff, /No partial completion report was found/u);
			}
		}
		if (state === 'refused') assert.ok(output.some((line) => line.includes('checkpoint changed')));
	});
}

function recommendationFixture(t, root, failure, commerce = false, verification) {
	const bin = join(root, 'bin');
	mkdirSync(bin);
	const calls = join(bin, 'calls');
	const oldPath = process.env.PATH;
	process.env.PATH = bin + ':' + oldPath;
	t.after(() => {
		process.env.PATH = oldPath;
	});
	writeFileSync(
		join(bin, 'gh'),
		`#!/usr/bin/env node
const { appendFileSync } = require('node:fs');
const args = process.argv.slice(2);
appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + '\\n');
const failure = ${JSON.stringify(failure ?? null)};
if (args[0] === 'issue' && args[1] === 'list' && args.includes('open')) {
	if (failure === 'list') process.exit(1);
	if (failure === 'direct') {
		console.log(JSON.stringify(Array.from({length: 9}, (_, i) => ({number: i + 1, title: 'Fixture'}))));
		process.exit(0);
	}
	console.log(JSON.stringify(${
		commerce
			? JSON.stringify([
					{ number: 98, title: 'Review Jev console roadmap workflow' },
					{ number: 106, title: 'Evaluate commerce and financial integration' }
				])
			: 'null'
	} ?? [
		{number: 12, title: 'Improve Jev workflow'},
		{number: 14, title: 'Improve form buttons'},
		{number: 15, title: 'Add visual dashboard'},
		{number: 16, title: 'Milestone — Public UI'}
	]));
} else if (args[0] === 'api' && args[1] === 'graphql' && args[3].startsWith('query=query {')) {
	if (failure === 'details') process.exit(1);
	if (failure === 'direct') {
		const number = Number(/\\{ issue\\(number: (\\d+)\\)/.exec(args[3])?.[1]);
		if (number === 127) process.exit(1);
		const issue = !number || number === 125 ? null : {
			number, title: 'Fixture review', state: number === 126 ? 'CLOSED' : 'OPEN',
			labels: {nodes: [{name: 'Ready'}]}, body: '- [ ] Review fixture evidence',
			comments: {nodes: [{body: 'Currently blocked until review.', url: 'https://github.com/FLI-Golf/FliHub-3/issues/' + number + '#issuecomment-9'}]}
		};
		console.log(JSON.stringify({data:{repository:{issue}}}));
		process.exit(0);
	}
	console.log(JSON.stringify({data: {repository: ${
		commerce
			? JSON.stringify({
					i98: {
						state: 'OPEN',
						body: '- [ ] Review Jev console workflow',
						comments: { nodes: [] }
					},
					i106: {
						state: 'OPEN',
						body:
							'## Objective and governing documentation\n\nEvaluate shared payment infrastructure under the Platform Development, Funding and Charity Event roadmaps.\n\n## Scope\nReview reconciliation by transaction type.' +
							(verification ? `\n\n## Required verification\n${verification}` : ''),
						comments: { nodes: [] }
					}
				})
			: 'null'
	} ?? {
		i12: {state:'OPEN', body:'- [ ] Clarify Jev advisory approval prompts\\n\\n## Exclusions\\nKeep worker dispatch out of scope.\\n\\n## Acceptance criteria\\nShow the exact approval text.', comments:{nodes:[]}},
		i14: {state:'OPEN', body:'- [ ] Update visible form button spacing', comments:{nodes:[]}},
		i15: {state:'OPEN', body:'- [ ] Add the UI widget', comments:{nodes:[{
			body:'Currently blocked until the owner accepts the foundation.',
			url:'https://github.com/FLI-Golf/FliHub-3/issues/15#issuecomment-11'
		}]}},
		i16: {state:'OPEN', body:'- [ ] Add visual components', comments:{nodes:[]}}
	}}}));
} else process.exit(1);
`,
		{ mode: 0o700 }
	);
	return () => readFileSync(calls, 'utf8').trim().split('\n').map(JSON.parse);
}

for (const selection of ['123', 'draft #124']) {
	test(`direct issue selection outside eight candidates: ${selection}`, async (t) => {
		const { root } = fixture(t);
		const calls = recommendationFixture(t, root, 'direct');
		const output = [];
		const prompts = [];
		const number = selection.slice(-3);
		await runIssueRecommendation({
			repository: root,
			signal: new AbortController().signal,
			print: (line) => output.push(line),
			question: async (prompt) => {
				prompts.push(prompt);
				if (prompts.length === 1) return selection;
				if (prompt.startsWith('Implementation scope')) return inputs.scope;
				if (prompt.startsWith('Additional exclusions')) return inputs.exclusions;
				if (prompt.startsWith('Scope paths')) return 'tools';
				if (prompt.startsWith('Acceptance')) return inputs.acceptance;
				if (prompt.startsWith('Required verification')) return inputs.verification;
				if (prompt.startsWith('Is a')) return 'no';
				return '';
			}
		});
		const reads = calls();
		assert.equal(reads.length, 3);
		assert.equal(reads[1][3].match(/issue\(number:/gu).length, 8);
		assert.ok(
			reads[2][3].includes(
				`repository(owner: "FLI-Golf", name: "FliHub-3") { issue(number: ${number})`
			)
		);
		assert.deepEqual(reads[2].slice(-2), ['--hostname', 'github.com']);
		assert.equal(prompts[1].startsWith('Custom development objective'), selection === '123');
		const draft = output.find((line) => line.startsWith('# FliHub development assignment'));
		assert.ok(draft, output.at(-1));
		assert.ok(draft.includes(`/issues/${number}#issuecomment-9`));
		assert.match(draft, /blocker or deferral/u);
		assert.ok(prompts.at(-1).startsWith('Enter copy'));
	});
}

test('missing, closed and inaccessible direct issues return to selection', async (t) => {
	const { root } = fixture(t);
	const calls = recommendationFixture(t, root, 'direct');
	const answers = ['#125', 'draft 126', '127', '999999999999999999999', ''];
	const output = [];
	await runIssueRecommendation({
		repository: root,
		signal: new AbortController().signal,
		print: (line) => output.push(line),
		question: async (prompt) => {
			assert.match(prompt, /^Enter an issue number/u);
			return answers.shift();
		}
	});
	assert.deepEqual(answers, []);
	assert.equal(calls().length, 5);
	assert.equal(output.filter((line) => line === 'That selection is unavailable.').length, 4);
});

test('issue recommendation batches reads, refines its ranking and transfers to exact review', async (t) => {
	const { root, git } = fixture(t);
	writeFileSync(join(root, 'README.md'), '# Fixture\n\n## Form button spacing\n');
	writeFileSync(
		join(root, 'docs/INTELLIGENCE-ROADMAP.md'),
		'# Roadmap\n\n## Form button spacing\n- Button spacing requires accessibility review.\n'
	);
	writeFileSync(join(root, 'tools/form-button.mjs'), 'export const formButtonSpacing = 8;');
	mkdirSync(join(root, 'tests'));
	writeFileSync(join(root, 'tests/form-button.test.mjs'), '// Covers form button spacing.');
	git('add', '.');
	git(
		'-c',
		'user.name=Fixture',
		'-c',
		'user.email=fixture@example.test',
		'commit',
		'-qm',
		'Research references'
	);
	const calls = recommendationFixture(t, root);
	const terminal = [];
	const prompts = [];
	const answers = [
		'focus on Jev workflow',
		'alternative',
		'',
		inputs.scope,
		inputs.exclusions,
		'proposed',
		inputs.acceptance,
		inputs.verification,
		'no',
		'no',
		'export'
	];
	await runIssueRecommendation({
		repository: root,
		signal: new AbortController().signal,
		question: async (prompt) => {
			prompts.push(prompt);
			assert.ok(answers.length);
			return answers.shift();
		},
		print: (message) => terminal.push(message),
		withTerminal: () => assert.fail('Recommendation review must not launch Codex.')
	});
	assert.deepEqual(answers, []);
	assert.deepEqual(
		calls().map((args) => args.slice(0, 2)),
		[
			['issue', 'list'],
			['api', 'graphql']
		]
	);
	assert.match(calls()[1][3], /issue\(number: 15\).*comments\(last: 5\)/u);
	const recommendations = terminal.filter((line) => line.startsWith('Recommended'));
	assert.match(recommendations[0], /^Recommended #14/u);
	assert.match(recommendations[1], /^Recommended #12/u);
	assert.ok(terminal.some((line) => line.startsWith('#15') && line.includes('blocker')));
	assert.ok(
		terminal.some(
			(line) => line.startsWith('#16') && line.includes('Milestone or historical context')
		)
	);
	const draft = terminal.find((line) => line.startsWith('# FliHub development assignment'));
	assert.match(draft, /Issue #14: Update visible form button spacing/u);
	assert.match(draft, /Operator refinement: "focus on Jev workflow"/u);
	assert.match(draft, /## Reviewed GitHub issue evidence/u);
	assert.match(draft, /README\.md:3/u);
	assert.match(draft, /docs\/INTELLIGENCE-ROADMAP\.md:4.*Possible prerequisite/u);
	assert.match(draft, /tools\/form-button\.mjs:1/u);
	assert.match(
		draft,
		/## Implementation scope\nPaths: "tests\/form-button\.test\.mjs", "tools\/form-button\.mjs"\n/u
	);
	assert.ok(
		prompts.some((prompt) => prompt.includes('enter "proposed" to accept the proposed paths'))
	);
	assert.match(draft, /node --test 'tests\/form-button\.test\.mjs'/u);
	assert.match(draft, /https:\/\/github\.com\/FLI-Golf\/FliHub-3\/issues\/14/u);
	assert.match(terminal.at(-1), /Export requires approval of the current exact text/u);
});

test('option 11 proposed draft opens an editable preview and prompts for missing inputs', async (t) => {
	const { root, git } = fixture(t);
	writeFileSync(join(root, 'tools/form-button.mjs'), 'export const formButtonSpacing = 8;');
	mkdirSync(join(root, 'tests'));
	writeFileSync(join(root, 'tests/form-button.test.mjs'), '// Covers form button spacing.');
	git('add', '.');
	git(
		'-c',
		'user.name=Fixture',
		'-c',
		'user.email=fixture@example.test',
		'commit',
		'-qm',
		'Draft fixture'
	);
	const calls = recommendationFixture(t, root);
	const runDraft = async (selection, respond) => {
		const answers = ['focus on form button spacing', selection];
		const output = [];
		const previews = [];
		await runIssueRecommendation({
			repository: root,
			signal: new AbortController().signal,
			question: async (prompt) => (answers.length ? answers.shift() : respond(prompt, previews)),
			print: (line) => {
				output.push(line);
				if (line.startsWith('# FliHub development assignment')) previews.push(line);
			},
			withTerminal: () => assert.fail('Preview must not launch Codex.')
		});
		assert.ok(!output.some((line) => line.startsWith('Exported assignment')));
		for (const text of previews) {
			const id = /^Assignment ID: ([a-f0-9]{20})$/mu.exec(text)[1];
			assert.equal(existsSync(`/tmp/flihub-development-assignment-${id}.txt`), false);
		}
		return { output, previews };
	};

	const revisedScope = 'Adjust spacing only on the primary form button.';
	const { previews, output } = await runDraft('draft 14', (prompt, drafts) => {
		if (!drafts.length && prompt.startsWith('Implementation scope:')) return '';
		assert.ok(drafts.length, `Unexpected input before the proposed preview: ${prompt}`);
		if (prompt.startsWith('Enter copy')) {
			return drafts.length === 1 ? 'revise' : approvalFor({ text: drafts[0] });
		}
		assert.equal(drafts.length, 1);
		return prompt.startsWith('Implementation scope:') ? revisedScope : '';
	});
	assert.equal(previews.length, 2);
	assert.match(previews[0], /Paths: "tests\/form-button\.test\.mjs", "tools\/form-button\.mjs"/u);
	assert.match(previews[0], /Scope: "Update visible form button spacing"/u);
	assert.match(previews[0], /External writes, including GitHub writes, are excluded/u);
	assert.match(previews[0], /Local commit: Excluded\nPush: Excluded/u);
	assert.match(previews[0], /Complete the stated scope and record evidence/u);
	assert.match(
		previews[0],
		/## Required verification\n"node --test 'tests\/form-button\.test\.mjs'"/u
	);
	assert.ok(previews[1].includes(`Scope: ${JSON.stringify(revisedScope)}`));
	assert.match(output.at(-1), /Export requires approval of the current exact text/u);

	const prompted = [];
	const missing = await runDraft('draft 12', (prompt) => {
		prompted.push(prompt);
		if (prompt.startsWith('Implementation scope:')) return '';
		if (prompt.startsWith('Scope paths')) return 'tools/example.mjs';
		if (prompt.startsWith('Required verification')) return 'Review the Jev workflow fixture.';
		if (prompt.startsWith('Enter copy')) return '';
		assert.fail(`Unexpected prompt: ${prompt}`);
	});
	assert.equal(missing.previews.length, 1);
	assert.ok(prompted.some((prompt) => prompt.startsWith('Required verification')));
	assert.match(missing.previews[0], /Keep worker dispatch out of scope\./u);
	assert.match(
		missing.previews[0],
		/## Acceptance requirements\n"Show the exact approval text\."/u
	);
	assert.match(
		missing.previews[0],
		/## Required verification\n"Review the Jev workflow fixture\."/u
	);
	assert.equal(calls().length, 4);
});

test('issue recommendation preserves partial evidence and permits cancellation when GitHub fails', async (t) => {
	for (const failure of ['list', 'details']) {
		await t.test(failure, async (t) => {
			const { root } = fixture(t);
			const calls = recommendationFixture(t, root, failure);
			const terminal = [];
			let questions = 0;
			await runIssueRecommendation({
				signal: new AbortController().signal,
				question: async () => {
					questions++;
					return '';
				},
				print: (message) => terminal.push(message)
			});
			assert.equal(questions, 1);
			assert.equal(calls().length, failure === 'list' ? 1 : 2);
			assert.ok(terminal.some((line) => line.includes('Readiness is unclear')));
			assert.ok(!terminal.some((line) => line.startsWith('Recommended')));
			assert.equal(
				terminal.some((line) => line.includes('Inventory only')),
				failure === 'details'
			);
		});
	}
});

for (const hasRoadmap of [true, false]) {
	test(`#106 read-only handoff preserves refinement and grounds citations (roadmap: ${hasRoadmap})`, async (t) => {
		const { root, git } = fixture(t);
		writeFileSync(
			join(root, 'docs/FUNDING-ROADMAP.md'),
			hasRoadmap
				? '# Funding\n\n1. Review financial integration for commerce before payment activation.\n'
				: '# Funding\n\n- Review Jev console workflow.\n'
		);
		writeFileSync(join(root, 'tools/commerce.mjs'), '// Financial integration for commerce.\n');
		mkdirSync(join(root, 'tests'));
		writeFileSync(
			join(root, 'tests/jev.test.mjs'),
			'// Verify Jev console workflow and exact roadmap entry.\n'
		);
		git('add', '.');
		git(
			'-c',
			'user.name=Fixture',
			'-c',
			'user.email=fixture@example.test',
			'commit',
			'-qm',
			'Commerce research fixture'
		);
		const calls = recommendationFixture(t, root, undefined, true);
		const refinement =
			'For #106, do a read-only review of the selected issue and its requested scope. Check the relevant committed documentation and cite the exact roadmap entry that supports it.';
		const answers = [
			refinement,
			'recommend',
			'',
			'Review commerce evidence',
			'No code changes',
			'Cite relevant evidence',
			'',
			'approve draft',
			hasRoadmap ? '2' : '',
			...(hasRoadmap ? [''] : [])
		];
		const output = [];
		await runIssueRecommendation({
			repository: root,
			signal: new AbortController().signal,
			question: async (prompt) => {
				assert.doesNotMatch(prompt, /Scope paths|local commit|push in scope/u);
				assert.ok(answers.length, prompt);
				const answer = answers.shift();
				return answer === 'approve draft'
					? approvalFor({
							text: output.find((line) => line.startsWith('# FliHub development assignment'))
						})
					: answer;
			},
			print: (line) => output.push(line),
			withTerminal: () => assert.fail('Read-only walkthrough must not launch Codex.')
		});
		assert.deepEqual(answers, []);
		assert.equal(calls().length, 2);
		assert.ok(output.some((line) => line.startsWith('Recommended #98')));
		assert.ok(output.some((line) => line.startsWith('Requested #106')));
		const draft = output.find((line) => line.startsWith('# FliHub development assignment'));
		assert.match(draft, /Issue #106/u);
		assert.ok(draft.includes(JSON.stringify(refinement)));
		assert.match(draft, /tools\/commerce\.mjs:1/u);
		if (hasRoadmap) assert.match(draft, /docs\/FUNDING-ROADMAP\.md:3/u);
		else assert.match(draft, /No relevant roadmap entry found/u);
		assert.match(draft, /No focused check found/u);
		assert.match(draft, /Paths: None \(read-only review\)/u);
		assert.doesNotMatch(draft, /Proposed edit paths|jev\.test\.mjs|node --test/u);
		if (hasRoadmap) {
			const id = /^Assignment ID: ([a-f0-9]{20})$/mu.exec(draft)[1];
			const exported = `/tmp/flihub-development-assignment-${id}.txt`;
			t.after(() => rmSync(exported, { force: true }));
			assert.equal(readFileSync(exported, 'utf8'), draft);
		} else {
			assert.ok(!output.some((line) => line.startsWith('Exported assignment')));
		}
		assert.ok(output.some((line) => line.includes('Codex usage status: Unknown')));
		const handoff = output.find((line) => line.startsWith('Manual handoff'));
		if (hasRoadmap) {
			assert.ok(handoff.includes(draft + '--- End exact approved assignment ---'));
		} else {
			assert.equal(handoff, undefined);
		}
	});
}

function fundingReviewFixture(t) {
	const { root, git } = fixture(t);
	mkdirSync(join(root, 'tests'));
	const builderTest = 'tests/development-assignment-builder.test.mjs';
	const sponsorship = 'tests/sponsorship-funding-summary.test.mjs';
	const roadmap = 'docs/FUNDING-ROADMAP.md';
	writeFileSync(join(root, builderTest), '// Evaluate commerce and financial integration.');
	writeFileSync(join(root, sponsorship), '// Sponsorship commitments and receipts reconcile.');
	writeFileSync(join(root, roadmap), '# Funding\n\n- Report sponsorship receipts.');
	git('add', '.');
	git(
		'-c',
		'user.name=Fixture',
		'-c',
		'user.email=fixture@example.test',
		'commit',
		'-qm',
		'Funding evidence'
	);
	return {
		root,
		sponsorship,
		roadmap,
		scope: `Read-only review of the committed sponsorship reconciliation fixture ${sponsorship} and ${roadmap}. Do not run tests.`
	};
}

test('#106 scope revised after prefill replaces edit paths and test verification before approval', async (t) => {
	const { root, sponsorship, roadmap, scope } = fundingReviewFixture(t);
	const calls = recommendationFixture(t, root, undefined, true);
	const output = [];
	const previews = [];
	await runIssueRecommendation({
		repository: root,
		signal: new AbortController().signal,
		question: async (prompt) => {
			if (previews.length === 1) {
				assert.doesNotMatch(prompt, /Scope paths|local commit|push in scope/u);
			}
			if (prompt.startsWith('Enter a focus')) return '';
			if (!previews.length && /draft <issue number>/u.test(prompt)) return 'draft 106';
			if (prompt.startsWith('Implementation scope:')) {
				return previews.length ? scope : '';
			}
			if (prompt.startsWith('Required static verification')) {
				return 'Inspect the committed evidence and cite gaps.';
			}
			if (prompt.startsWith('Enter copy'))
				return previews.length === 1 ? 'revise' : approvalFor({ text: previews[0] });
			return '';
		},
		print: (line) => {
			output.push(line);
			if (line.startsWith('# FliHub development assignment')) previews.push(line);
		},
		withTerminal: () => assert.fail('A stale approval must not launch Codex.')
	});
	assert.equal(calls().length, 2);
	assert.equal(previews.length, 2, output.join('\n'));
	assert.match(previews[0], /Paths: "tests\/development-assignment-builder\.test\.mjs"/u);
	assert.match(previews[0], /node --test/u);
	const draft = previews[1];
	assert.match(draft, /Paths: None \(read-only review\)/u);
	assert.match(draft, /## Required verification\n"Inspect the committed/u);
	assert.match(draft, /AGENTS\.md \(present\)/u);
	assert.match(draft, /conflict.*operator review/iu);
	assert.ok(output.some((line) => line.includes('Verification conflicts with the no-test scope')));
	const research = draft
		.split('## Reviewed local research\n')[1]
		.split('## Implementation scope')[0];
	assert.ok(research.includes(sponsorship));
	assert.ok(research.includes(roadmap));
	assert.doesNotMatch(draft, /Proposed edit paths|node --test/u);
	assert.match(output.at(-1), /Export requires approval of the current exact text/u);
});

const fundingStaticVerification =
	'Compare the committed sponsorship fixture with the funding roadmap and cite the reconciliation gap.';

for (const [label, prefilled, asks] of [
	['generic default', undefined, false],
	['explicit static verification', fundingStaticVerification, false],
	['test command conflict', 'Run node --test tests/sponsorship-funding-summary.test.mjs.', true],
	['unclear compatibility', 'Confirm the required checks pass.', true]
]) {
	test(`#106 first draft honors read-only scope and no tests (${label})`, async (t) => {
		const { root, scope, sponsorship, roadmap } = fundingReviewFixture(t);
		const calls = recommendationFixture(t, root, undefined, true, prefilled);
		const output = [];
		let asked = false;
		await runIssueRecommendation({
			repository: root,
			signal: new AbortController().signal,
			question: async (prompt) => {
				if (prompt.startsWith('Enter an issue number')) return 'draft 106';
				if (prompt.startsWith('Implementation scope:')) return scope;
				if (prompt.startsWith('Required static verification')) {
					asked = true;
					assert.ok(
						output.some((line) => line.includes('Verification conflicts with the no-test scope'))
					);
					return fundingStaticVerification;
				}
				if (prompt.startsWith('Enter copy')) return '';
				assert.fail(`Unexpected prompt: ${prompt}`);
			},
			print: (line) => output.push(line),
			withTerminal: () => assert.fail('A cancelled draft must not launch Codex.')
		});
		assert.equal(calls().length, 2);
		assert.equal(asked, asks);
		const previews = output.filter((line) => line.startsWith('# FliHub development assignment'));
		assert.equal(previews.length, 1, output.join('\n'));
		const [draft] = previews;
		assert.match(draft, /Paths: None \(read-only review\)/u);
		assert.match(draft, /Test execution is excluded by the operator/u);
		assert.doesNotMatch(draft, /Proposed edit paths|node --test/u);
		const research = draft
			.split('## Reviewed local research\n')[1]
			.split('## Implementation scope')[0];
		assert.ok(research.includes(sponsorship));
		assert.ok(research.includes(roadmap));
		if (prefilled)
			assert.ok(
				draft.includes(`## Required verification\n${JSON.stringify(fundingStaticVerification)}`)
			);
		else assert.match(draft, /## Required verification\n"Inspect the committed/u);
	});
}
