import { spawn } from 'node:child_process';
import { lstatSync } from 'node:fs';
import {
	hash,
	prepareImport,
	readArtifact,
	rejectSensitiveText,
	runCompletionReportImport,
	textOf
} from './completion-report.mjs';

export function launchInteractiveCodex({ worktree, prompt }, executable = 'codex') {
	const env = { ...process.env };
	delete env.TYPESAFE_API_KEY;
	return new Promise((resolve) => {
		const child = spawn(
			executable,
			['--no-daemon', '--sandbox', 'workspace-write', '--cd', worktree, '--', prompt],
			{ cwd: worktree, env, stdio: 'inherit' }
		);
		let started = false;
		child.once('spawn', () => {
			started = true;
		});
		child.once('error', () => resolve({ started, code: null, signal: null }));
		child.once('close', (code, signal) => resolve({ started, code, signal }));
	});
}

function matchingReport(draft) {
	const path = `/tmp/flihub-development-assignment-${draft.id}-report.txt`;
	try {
		lstatSync(path);
	} catch (error) {
		return { status: error.code === 'ENOENT' ? 'missing' : 'incomplete' };
	}
	try {
		const report = prepareImport(draft.id);
		if (report.reference.sha256 === hash(draft.text)) {
			const outcomes = report.report.outcomes;
			const complete =
				report.report.endingCheckpoint &&
				Object.values(outcomes).every(Boolean) &&
				[outcomes.blockers, outcomes.incompleteWork, outcomes.remainingWork].every((value) =>
					/^none\b/iu.test(value)
				);
			return {
				status: complete ? 'ready' : 'incomplete',
				reviewable: true,
				sha256: report.sha256,
				text: textOf(report.bytes)
			};
		}
	} catch {
		// An interrupted writer may have left usable text before finishing the report format.
	}
	try {
		const bytes = readArtifact(path);
		const text = textOf(bytes);
		rejectSensitiveText(text);
		return { status: 'incomplete', sha256: hash(bytes), text };
	} catch {
		return { status: 'incomplete' };
	}
}

export function printManualHandoff(draft, print, path, recovery = '') {
	rejectSensitiveText(draft.text);
	print(
		'Manual handoff — assignment displayed; clipboard not copied.\n\n' +
			'--- Begin exact approved assignment ---\n' +
			draft.text +
			'--- End exact approved assignment ---\n' +
			recovery +
			'\nManual handoff summary:\n' +
			`Assignment file: ${path}\n` +
			`Approved worktree: ${JSON.stringify(draft.context.root)}\n` +
			`Branch: ${draft.context.branch}\n` +
			`Commit: ${draft.context.commit}\n` +
			`Assignment SHA-256: ${hash(draft.text)}\n` +
			`Expected completion report: /tmp/flihub-development-assignment-${draft.id}-report.txt\n` +
			`Open assignment in VS Code: code -- '${path}'\n` +
			'After confirming authorization, instruct the chosen agent to read the exported assignment and verify its assigned worktree, branch and commit before acting. Stop on discrepancies.'
	);
}

function recoverySummary(draft, exit, report, prior, observeContext) {
	let status = 'Post-run worktree status unavailable.';
	try {
		const current = observeContext();
		const inventory =
			current.statusDigest === draft.context.statusDigest
				? 'Porcelain status matches the approved baseline. Contents of already-dirty files may have changed.'
				: 'Porcelain status differs from the approved baseline. Attribution and scope remain unverified.';
		status =
			`Observed after return: branch ${current.branch}, HEAD ${current.commit}, worktree ${current.worktree}.\n` +
			inventory;
	} catch {
		// Preserve the runner and report observations when Git inspection fails.
	}
	const evidence = report.text
		? `Report SHA-256: ${report.sha256}\n` +
			(report.sha256 === prior.sha256
				? 'The same report bytes were present before launch.\n'
				: !prior.sha256 && prior.status !== 'missing'
					? 'A report artifact was present before launch. Its earlier bytes could not be verified.\n'
					: '') +
			(report.reviewable
				? 'The report identity matches the assignment. Its work and test claims are unverified.\n'
				: 'Partial report text follows. Its identity and claims are unverified.\n') +
			'--- Begin reported evidence ---\n' +
			report.text +
			'\n--- End reported evidence ---'
		: report.status === 'missing'
			? 'No partial completion report was found at the expected path.'
			: 'A report could not be safely read for handoff.';
	return (
		'\n## Recovery — incomplete\n' +
		`Observed runner result: ${exit}\n` +
		`Approved baseline: branch ${draft.context.branch}, HEAD ${draft.context.commit}, worktree ${draft.context.worktree}.\n` +
		status +
		'\n' +
		'Preserve pre-existing edits. Git status alone cannot assign work to the interrupted run or verify completed changes.\n' +
		evidence +
		'\n' +
		'Remaining work: reconcile the current checkpoint and changes with the approved scope, verify any reported work and checks, and complete the remaining acceptance requirements before preparing completion evidence.\n'
	);
}

export async function offerInteractiveHandoff({
	draft,
	path,
	question,
	print,
	signal,
	observeContext,
	withTerminal,
	prepareManualHandoff,
	launch = launchInteractiveCodex
}) {
	const previous = matchingReport(draft);
	const approved = readArtifact(path);
	if (
		signal.aborted ||
		!approved.equals(Buffer.from(draft.text)) ||
		JSON.stringify(observeContext()) !== JSON.stringify(draft.context)
	) {
		print('Launch refused. The approved export or target checkpoint changed.');
		return;
	}
	rejectSensitiveText(draft.text);
	const prompt =
		`Operator authorization for this interactive session (separate from the assignment export):\n` +
		`I explicitly chose Launch Codex to authorize manual work on assignment ${draft.id} in ${JSON.stringify(draft.context.root)}, within the scope, exclusions and Git declarations in the exact approved assignment below. Existing native approvals and managed policy remain authoritative.\n` +
		`Approved assignment SHA-256: ${hash(approved)}\n\n` +
		'--- Begin exact approved assignment ---\n' +
		draft.text +
		'--- End exact approved assignment ---\n';
	print(`Assignment: ${draft.id}\nWorktree: ${draft.context.root}`);
	print(
		'Running — Codex owns the foreground terminal and native approvals. If Codex is responsive and its terminal supports interrupting the turn, stop the turn there and ask: “Save a partial completion report at the assignment report path. Record observed work, unverified claims, and remaining work, then stop.” Exit Codex when ready to return to Jev.'
	);
	const result = await withTerminal(() => launch({ worktree: draft.context.root, prompt }));
	const exit = !result.started
		? 'Codex could not start.'
		: result.reason === 'usage-limit'
			? 'Codex reported a usage limit.'
			: result.signal
				? `Codex ended on signal ${result.signal}.`
				: Number.isInteger(result.code)
					? `Codex exited with code ${result.code}.`
					: 'Codex returned without an observed exit code.';
	print(exit);

	const report = matchingReport(draft);
	const interrupted =
		!result.started || result.signal || result.code !== 0 || result.reason === 'usage-limit';
	const complete = !interrupted && report.status === 'ready' && report.sha256 !== previous.sha256;
	if (complete) print('Report ready — available for review; acceptance is pending.');
	else if (report.status === 'missing') print('Report missing — no completion report was found.');
	else print('Report incomplete — review the runner result and any available report.');
	if (report.sha256 && report.sha256 === previous.sha256)
		print('The same report bytes were present before launch.');
	if (signal.aborted) return;

	while (!signal.aborted) {
		const action = (
			await question(
				`Enter 2 to prepare a manual recovery handoff for an incomplete run${report.reviewable ? ', review to inspect and optionally import the report' : ''}, or Enter to return: `
			)
		).trim();
		if (signal.aborted) return;
		if (action === '2') {
			try {
				prepareManualHandoff(recoverySummary(draft, exit, report, previous, observeContext));
			} catch (error) {
				print(
					`Operation failed: ${error.message} The approved assignment remains available for retry.`
				);
				continue;
			}
		} else if (action === 'review' && report.reviewable) {
			await runCompletionReportImport({
				question,
				print,
				signal,
				assignmentId: draft.id,
				expectedAssignmentSha256: hash(approved)
			});
		}
		return;
	}
}
