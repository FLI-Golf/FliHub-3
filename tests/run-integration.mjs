/**
 * Integration test orchestrator for Phase 1A.
 *
 * Boots a disposable PocketBase instance (temp data dir, committed migrations
 * and hooks from pocketbase/) plus a disposable mailpit SMTP capture, wires
 * the instance's SMTP to mailpit, runs `node --test tests/integration/`, and
 * tears everything down. No state escapes the temp directory.
 *
 * The test-instance superuser exists only for infrastructure plumbing
 * (pointing SMTP at the test mailpit); every product behavior is exercised
 * with ordinary user credentials and direct API requests.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pbBin = path.join(root, 'pocketbase', 'pocketbase');
const mailpitBin = path.join(root, 'pocketbase', 'mailpit');

const PB_PORT = 8099;
const SMTP_PORT = 1125;
const MAILPIT_API_PORT = 8125;
const SUPERUSER_EMAIL = 'test-admin@flihub.test';
const SUPERUSER_PASSWORD = 'integration-test-only-not-a-secret';

const tmp = mkdtempSync(path.join(tmpdir(), 'flihub-pbtest-'));
const procs = [];

function start(name, cmd, args, env = {}) {
	const proc = spawn(cmd, args, {
		// Discard routine server logs so a full stdout pipe cannot stall requests.
		stdio: ['ignore', 'ignore', 'pipe'],
		env: { ...process.env, ...env }
	});
	proc.stderr.on('data', (d) => process.stderr.write(`[${name}] ${d}`));
	procs.push(proc);
	return proc;
}

async function waitFor(url, attempts = 60) {
	for (let i = 0; i < attempts; i++) {
		try {
			const res = await fetch(url);
			if (res.ok) return;
		} catch {
			// Not up yet — keep polling.
		}
		await new Promise((r) => setTimeout(r, 500));
	}
	throw new Error(`Timed out waiting for ${url}`);
}

function teardown() {
	for (const p of procs) p.kill('SIGTERM');
	rmSync(tmp, { recursive: true, force: true });
}

try {
	// 1. Disposable mailpit (SMTP capture + HTTP API).
	start('mailpit', mailpitBin, [
		'--listen',
		`127.0.0.1:${MAILPIT_API_PORT}`,
		'--smtp',
		`127.0.0.1:${SMTP_PORT}`
	]);
	await waitFor(`http://127.0.0.1:${MAILPIT_API_PORT}/api/v1/messages`);

	// 2. Disposable PocketBase: apply migrations, create the plumbing superuser.
	const pbArgs = [
		`--dir=${tmp}`,
		`--migrationsDir=${path.join(root, 'pocketbase', 'pb_migrations')}`,
		`--hooksDir=${path.join(root, 'pocketbase', 'pb_hooks')}`
	];
	spawnSync(pbBin, [...pbArgs, 'migrate', 'up'], { stdio: 'inherit' });
	spawnSync(pbBin, [...pbArgs, 'superuser', 'upsert', SUPERUSER_EMAIL, SUPERUSER_PASSWORD], {
		stdio: 'inherit'
	});
	// Install a test-only database failure trigger before PocketBase starts.
	const failureInjection = spawnSync(
		'python3',
		[
			'-c',
			`
import sqlite3
import sys
from pathlib import Path

directory = Path(sys.argv[1]).resolve()

assert directory.name.startswith('flihub-pbtest-')
assert directory.is_dir()

database = directory / 'data.db'

assert database.is_file()

with sqlite3.connect(database) as connection:
    connection.execute(
        '''
        CREATE TRIGGER integration_participant_private_failure
        BEFORE INSERT ON athlete_private
        WHEN NEW.email = 'participant-rollback-failure@example.com'
        BEGIN
            SELECT RAISE(ABORT, 'Integration participant failure injection.');
        END
        '''
    )

    trigger = connection.execute(
        "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name = ?",
        ('integration_participant_private_failure',)
    ).fetchone()

    assert trigger is not None

print('Disposable participant failure trigger installed.')
`,
			tmp
		],
		{ stdio: 'inherit' }
	);

	if (failureInjection.status !== 0) {
		throw new Error('Failed to install disposable participant failure trigger.');
	}

	// Disposable test stack: the 2-second demo pick clock (D18) is allowed
	// here so draft timeout behavior is testable without minute-long waits.
	start('pocketbase', pbBin, [...pbArgs, 'serve', '--http', `127.0.0.1:${PB_PORT}`], {
		FLIHUB_FANTASY_DEMO_CLOCK: '1'
	});
	await waitFor(`http://127.0.0.1:${PB_PORT}/api/health`);

	// 3. Point the test instance's SMTP at the test mailpit.
	const authRes = await fetch(
		`http://127.0.0.1:${PB_PORT}/api/collections/_superusers/auth-with-password`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ identity: SUPERUSER_EMAIL, password: SUPERUSER_PASSWORD })
		}
	);
	if (!authRes.ok) throw new Error('test superuser auth failed');
	const { token } = await authRes.json();
	const settingsRes = await fetch(`http://127.0.0.1:${PB_PORT}/api/settings`, {
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json', Authorization: token },
		body: JSON.stringify({
			smtp: { enabled: true, host: '127.0.0.1', port: SMTP_PORT, tls: false }
		})
	});
	if (!settingsRes.ok) throw new Error('failed to point SMTP at test mailpit');

	// 4. Run the suite or the integration test files named on the command line.
	const testFiles = process.argv.slice(2);
	const result = spawnSync(
		'node',
		[
			'--test',
			...(testFiles.length ? testFiles : [path.join(root, 'tests', 'integration', '*.test.mjs')])
		],
		{
			stdio: 'inherit',
			env: {
				...process.env,
				FLIHUB_TEST_PB_DATA_DIR: tmp,
				FLIHUB_TEST_PB_URL: `http://127.0.0.1:${PB_PORT}`,
				FLIHUB_TEST_MAILPIT_URL: `http://127.0.0.1:${MAILPIT_API_PORT}`,
				FLIHUB_TEST_SUPERUSER_EMAIL: SUPERUSER_EMAIL,
				FLIHUB_TEST_SUPERUSER_PASSWORD: SUPERUSER_PASSWORD
			}
		}
	);

	teardown();
	process.exit(result.status ?? 1);
} catch (err) {
	console.error(err);
	teardown();
	process.exit(1);
}
