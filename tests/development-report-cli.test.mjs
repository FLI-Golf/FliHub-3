import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

test('development reporting commands preserve reports and verify exact bytes', (t) => {
	const root = mkdtempSync('/tmp/flihub-report-fixtures-');
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const bin = join(root, 'bin');
	mkdirSync(bin);
	writeFileSync(join(bin, 'code'), '#!/bin/sh\nexit 127\n', { mode: 0o700 });
	const env = {
		...process.env,
		FLIHUB_REPORT_FIXTURE_ROOT: root,
		PATH: bin + ':' + process.env.PATH
	};

	function run(command, args = [], status = 0) {
		const result = spawnSync('npm', ['run', '--silent', 'dev:report:' + command, '--', ...args], {
			env,
			encoding: 'utf8'
		});
		assert.equal(result.status, status, result.stderr || result.stdout);
		return result;
	}

	const name = 'fixture.md';
	const path = join(root, name);
	assert.equal(run('list').stdout, '');
	assert.match(run('latest', [], 1).stderr, /No finalized reports/u);
	assert.match(run('finalize', [], 2).stderr, /Usage/u);
	assert.match(run('latest', ['--bad'], 2).stderr, /Usage/u);
	assert.match(run('finalize', ['../fixture.md'], 2).stderr, /Usage/u);
	assert.match(run('finalize', [name], 1).stderr, /Report is missing/u);

	for (const empty of ['', ' \n\t']) {
		writeFileSync(path, empty);
		assert.match(run('finalize', [name], 1).stderr, /Report is empty/u);
	}
	const contents = '# Synthetic report\n';
	writeFileSync(path, contents);
	const legacy = join(root, 'archive.txt');
	writeFileSync(legacy, 'Historical fixture\n');
	assert.match(run('verify', [name], 1).stderr, /Integrity record is missing/u);
	const digest = createHash('sha256').update(contents).digest('hex');
	const finalized = run('finalize', [name, '--open'], 3).stdout;
	assert.ok(finalized.includes(path));
	assert.ok(finalized.includes(digest));
	assert.match(finalized, /Integrity record: created/u);
	assert.match(finalized, /Editor: launcher exited 127/u);
	assert.ok(finalized.includes("code -- '" + path + "'"));
	assert.ok(run('verify', [name]).stdout.includes(digest));
	assert.equal(run('latest').stdout, path + '\n');
	assert.match(run('latest', ['--open'], 3).stdout, /launcher exited 127/u);
	assert.equal(run('list').stdout, 'unrecorded\t' + legacy + '\nrecorded\t' + path + '\n');

	const recordPath = join(root, '.integrity', name + '.json');
	const record = readFileSync(recordPath, 'utf8');
	assert.match(run('finalize', [name]).stdout, /already recorded/u);
	assert.equal(readFileSync(recordPath, 'utf8'), record);

	// Force equal finalization times to exercise the deterministic tie break.
	const second = join(root, 'zzz.md');
	writeFileSync(second, contents);
	run('finalize', ['zzz.md']);
	writeFileSync(join(root, '.integrity', 'zzz.md.json'), record);
	assert.equal(run('latest').stdout, second + '\n');
	writeFileSync(second, '');
	assert.match(run('latest', [], 1).stderr, /SHA-256 mismatch/u);
	rmSync(second);
	assert.match(run('latest', [], 1).stderr, /Report is missing/u);

	writeFileSync(path, 'Edited fixture\n');
	assert.match(run('verify', [name], 1).stderr, /SHA-256 mismatch/u);
	assert.match(run('finalize', [name], 1).stderr, /SHA-256 mismatch/u);
	assert.equal(readFileSync(recordPath, 'utf8'), record);
	assert.equal(readFileSync(legacy, 'utf8'), 'Historical fixture\n');
});
