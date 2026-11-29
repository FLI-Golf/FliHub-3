import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { hash, readArtifact, textOf } from './completion-report.mjs';
import { publishPrivateArtifact, requirePrivateDirectory } from './private-artifacts.mjs';

const defaultRoot = '/workspaces/flihub-reports';
const fixtureRoot = /^\/tmp\/flihub-report-fixtures-[A-Za-z0-9]+$/u;
const reportName = /^[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:md|txt)$/u;
const [command, name, option, ...extra] = process.argv.slice(2);
const needsName = command === 'finalize' || command === 'verify';
const maxReportBytes = 1024 * 1024;

function read(path, limit, label) {
	try {
		return readArtifact(path, limit, { allowEmpty: true });
	} catch (error) {
		if (error.cause?.code === 'ENOENT')
			throw new Error(`${label} is missing: ${path}`, { cause: error });
		throw new Error(`Cannot read ${label.toLowerCase()}: ${path}`, { cause: error });
	}
}

function recordFor(path) {
	const bytes = read(path, 1024, 'Integrity record');
	let record;
	try {
		record = JSON.parse(textOf(bytes));
	} catch {
		throw new Error(`Invalid integrity record: ${path}`);
	}
	if (
		record?.version !== 1 ||
		typeof record.sha256 !== 'string' ||
		!/^[a-f0-9]{64}$/u.test(record.sha256) ||
		typeof record.finalizedAt !== 'string' ||
		!Number.isFinite(Date.parse(record.finalizedAt)) ||
		new Date(record.finalizedAt).toISOString() !== record.finalizedAt
	) {
		throw new Error(`Invalid integrity record: ${path}`);
	}
	return record;
}

function verify(root, name, record) {
	const path = join(root, name);
	const actual = hash(read(path, maxReportBytes, 'Report'));
	if (actual !== record.sha256) {
		throw new Error(`SHA-256 mismatch: ${path}\nExpected: ${record.sha256}\nActual:   ${actual}`);
	}
	return path;
}

function finalize(root, records, name) {
	const path = join(root, name);
	const recordPath = join(records, name + '.json');
	let outcome = 'already recorded';
	if (!lstatSync(recordPath, { throwIfNoEntry: false })) {
		const bytes = read(path, maxReportBytes, 'Report');
		if (!textOf(bytes).trim()) throw new Error(`Report is empty: ${path}`);
		console.log('Validation: nonblank UTF-8 report');
		try {
			publishPrivateArtifact(
				recordPath,
				JSON.stringify({ version: 1, sha256: hash(bytes), finalizedAt: new Date().toISOString() }) +
					'\n'
			);
			outcome = 'created';
		} catch (error) {
			if (error.code !== 'EEXIST') throw error;
		}
	}
	const record = recordFor(recordPath);
	verify(root, name, record);
	if (outcome === 'already recorded') console.log('Validation: existing report hash matched');
	console.log(`Report: ${path}\nSHA-256: ${record.sha256}\nIntegrity record: ${outcome}`);
	deliver(path, option === '--open');
}

function deliver(path, openEditor) {
	if (!openEditor) {
		console.log('Editor: launch not requested');
	} else {
		const result = spawnSync('code', ['--', path], { stdio: 'ignore', timeout: 10000 });
		if (result.error || result.status !== 0) {
			console.log(
				`Editor: launcher ${result.error?.code ?? result.signal ?? `exited ${result.status}`}`
			);
			process.exitCode = 3;
		} else {
			console.log('Editor: launcher exited 0');
		}
	}
	console.log(`Codespace Bash: code -- '${path}'`);
}

function run() {
	const override = process.env.FLIHUB_REPORT_FIXTURE_ROOT;
	const root = override ?? defaultRoot;
	if (override !== undefined && !fixtureRoot.test(override)) {
		throw new Error('Fixture root must be a private /tmp/flihub-report-fixtures-* directory.');
	}
	if (override === undefined && command === 'finalize')
		mkdirSync(root, { recursive: true, mode: 0o700 });
	const info = lstatSync(root, { throwIfNoEntry: false });
	if (!info && override === undefined && command === 'list') return;
	if (!info?.isDirectory() || info.uid !== process.getuid() || realpathSync(root) !== root) {
		throw new Error('Report directory is missing or unsafe.');
	}
	if (override !== undefined) requirePrivateDirectory(root);

	const records = join(root, '.integrity');
	const hasRecords = lstatSync(records, { throwIfNoEntry: false }) !== undefined;
	if (command === 'finalize' || hasRecords) {
		requirePrivateDirectory(records, { create: command === 'finalize' });
	}
	if (command === 'finalize') return finalize(root, records, name);
	if (command === 'verify') {
		const record = recordFor(join(records, name + '.json'));
		const path = verify(root, name, record);
		console.log(`Verified: ${path}\nSHA-256: ${record.sha256}`);
		return;
	}

	const names = new Set(
		hasRecords
			? readdirSync(records)
					.filter((entry) => entry.endsWith('.json') && reportName.test(entry.slice(0, -5)))
					.map((entry) => entry.slice(0, -5))
			: []
	);
	if (command === 'latest') {
		const latest = [...names]
			.map((name) => ({ name, record: recordFor(join(records, name + '.json')) }))
			.sort((a, b) =>
				a.record.finalizedAt < b.record.finalizedAt ||
				(a.record.finalizedAt === b.record.finalizedAt && a.name < b.name)
					? 1
					: -1
			)[0];
		if (!latest) throw new Error('No finalized reports.');
		const path = verify(root, latest.name, latest.record);
		console.log(path);
		if (name === '--open') {
			console.log(`SHA-256: ${latest.record.sha256}`);
			deliver(path, true);
		}
		return;
	}

	const files = readdirSync(root, { withFileTypes: true })
		.filter((entry) => entry.isFile() && reportName.test(entry.name))
		.map((entry) => entry.name);
	for (const name of [...new Set([...files, ...names])].sort()) {
		const status = names.has(name) ? 'recorded' : 'unrecorded';
		console.log(`${status}\t${join(root, name)}`);
	}
}

if (
	(needsName &&
		(!reportName.test(name ?? '') ||
			(option !== undefined && (command !== 'finalize' || option !== '--open')) ||
			extra.length)) ||
	(command === 'latest' && ((name !== undefined && name !== '--open') || option !== undefined)) ||
	(command === 'list' && name !== undefined) ||
	(!needsName && command !== 'latest' && command !== 'list')
) {
	console.error(
		'Usage: finalize <report.md|report.txt> [--open] | verify <report.md|report.txt> | latest [--open] | list'
	);
	process.exitCode = 2;
} else {
	try {
		run();
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
