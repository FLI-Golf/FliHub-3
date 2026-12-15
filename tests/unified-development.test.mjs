import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import {
	mkdtempSync,
	readFileSync,
	writeFileSync,
	symlinkSync,
	existsSync,
	mkdirSync,
	chmodSync,
	statSync,
	renameSync,
	copyFileSync,
	rmSync,
	utimesSync
} from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
	assertLandingPreviewFreshness,
	frontendTargets,
	loadExecutiveStudioConfiguration,
	parseProfileArgs,
	resolveServiceProfile,
	restart,
	start,
	status,
	stop,
	startupSummary,
	serviceEnvironment,
	verify
} from '../tools/development/services.mjs';
import { fixtureWorker } from '../tools/intelligence/orchestration/fixture-worker.ts';
import { createDirector, runWorkflow } from '../tools/intelligence/orchestration/engine.ts';
import { workflowStore } from '../tools/intelligence/orchestration/store.ts';

const dir = () => mkdtempSync(join(tmpdir(), 'flihub-unified-test-'));
const executiveFixtureConfiguration =
	[
		'POCKETBASE_URL=http://127.0.0.1:8090',
		'FLIHUB_PLANNING_DEVELOPMENT=true',
		'FLIHUB_PLANNING_ENABLED=true',
		'FLIHUB_PLANNING_IDS=fixture-one,fixture-two',
		'FLIHUB_PLANNING_STORAGE=pocketbase',
		'FLIHUB_PLANNING_JEV_MODE=offline'
	].join('\n') + '\n';
const executiveAuthorizationKeys = [
	'FLIHUB_PLANNING_DEVELOPMENT',
	'FLIHUB_PLANNING_ENABLED',
	'FLIHUB_PLANNING_IDS',
	'FLIHUB_PLANNING_STORAGE',
	'FLIHUB_PLANNING_JEV_MODE'
];
const auth = {
	objective: 'synthetic_development',
	files: ['implementation.txt', 'checks.txt'],
	operations: ['edit', 'verify'],
	protectedTasks: []
};

test('host-mediated fixture workflow changes only the two authorized files and records independent checks', async () => {
	const root = dir();
	const store = workflowStore(root);
	try {
		const state = store.create(auth, 'mock', {}, 'fixture');
		const result = await runWorkflow(
			store,
			state.id,
			createDirector('mock'),
			fixtureWorker(root, state.id, state.authorized.files)
		);
		assert.equal(result.status, 'complete');
		assert.equal(
			result.events.some((event) => event.category === 'test' && event.value === 'fail'),
			true
		);
		assert.equal(
			result.events.some((event) => event.category === 'test' && event.value === 'pass'),
			true
		);
		assert.equal(
			result.events.some((event) => event.category === 'build' && event.value === 'pass'),
			true
		);
		assert.equal(
			readFileSync(join(root, 'fixture-' + state.id, 'implementation.txt'), 'utf8'),
			'export const answer = 42;\n'
		);
	} finally {
		store.close();
	}
});

test('fixture worker rejects unauthorized targets, symlinks and changes between checkpoints', async () => {
	const root = dir();
	const store = workflowStore(root);
	try {
		const state = store.create(auth, 'mock');
		const restricted = fixtureWorker(root, state.id, ['checks.txt']);
		const signal = new AbortController().signal;
		assert.equal(
			(await restricted.execute('implementation', signal, false)).evidence,
			'unexpected'
		);
		const first = await restricted.execute('checks', signal, false);
		assert.equal(first.evidence, 'pass');
		writeFileSync(join(root, 'fixture-' + state.id, 'checks.txt'), 'expected=42\nintegrated=yes\n');
		assert.equal((await restricted.execute('integration', signal, false)).evidence, 'unexpected');
		const second = store.create(auth, 'mock');
		const worker = fixtureWorker(root, second.id, auth.files);
		const outside = join(root, 'outside');
		writeFileSync(outside, 'preserved');
		symlinkSync(outside, join(root, 'fixture-' + second.id, 'implementation.txt'));
		assert.equal((await worker.execute('implementation', signal, false)).evidence, 'unexpected');
		assert.equal(readFileSync(outside, 'utf8'), 'preserved');
	} finally {
		store.close();
	}
});

async function reservePort() {
	const socket = createServer();
	await new Promise((resolve, reject) => {
		socket.once('error', reject);
		socket.listen(0, '127.0.0.1', resolve);
	});
	return socket;
}

test('non-executive startup preserves the existing private executive configuration', async () => {
	const root = dir();
	try {
		const configurationDirectory = join(root, '.flihub-dev-guardrail');
		mkdirSync(configurationDirectory, { mode: 0o700 });
		const configuration = join(configurationDirectory, 'executive-studio.env');
		writeFileSync(configuration, executiveFixtureConfiguration, { mode: 0o600 });
		const before = readFileSync(configuration);
		await start(root, []);
		assert.deepEqual(readFileSync(configuration), before);
		assert.equal(statSync(configuration).mode & 0o777, 0o600);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test('private executive authorization config enforces strict file, key and ID validation', () => {
	const root = dir();
	const envPath = join(root, '.flihub-dev-guardrail', 'executive-studio.env');
	mkdirSync(dirname(envPath), { recursive: true, mode: 0o700 });
	const writeConfig = (contents = executiveFixtureConfiguration) => {
		writeFileSync(envPath, contents, { mode: 0o600 });
		chmodSync(envPath, 0o600);
	};
	try {
		assert.throws(() => loadExecutiveStudioConfiguration(envPath, {}), /missing/);

		writeConfig();
		assert.deepEqual(loadExecutiveStudioConfiguration(envPath, {}), {
			POCKETBASE_URL: 'http://127.0.0.1:8090',
			FLIHUB_PLANNING_DEVELOPMENT: 'true',
			FLIHUB_PLANNING_ENABLED: 'true',
			FLIHUB_PLANNING_IDS: 'fixture-one,fixture-two',
			FLIHUB_PLANNING_STORAGE: 'pocketbase',
			FLIHUB_PLANNING_JEV_MODE: 'offline'
		});

		chmodSync(envPath, 0o644);
		assert.throws(() => loadExecutiveStudioConfiguration(envPath, {}), /mode 0600/);
		chmodSync(envPath, 0o600);
		const linkedPath = join(root, 'executive-studio-link.env');
		symlinkSync(envPath, linkedPath);
		assert.throws(() => loadExecutiveStudioConfiguration(linkedPath, {}), /regular file/);

		for (const contents of [
			'',
			executiveFixtureConfiguration.replace(
				'FLIHUB_PLANNING_IDS=fixture-one,fixture-two',
				'FLIHUB_PLANNING_IDS=fixture-one,'
			),
			executiveFixtureConfiguration.replace(
				'FLIHUB_PLANNING_IDS=fixture-one,fixture-two',
				'FLIHUB_PLANNING_IDS=fixture-one,,fixture-two'
			),
			executiveFixtureConfiguration.replace(
				'FLIHUB_PLANNING_IDS=fixture-one,fixture-two',
				'FLIHUB_PLANNING_IDS=fixture-one,fixture-one'
			),
			executiveFixtureConfiguration.replace(
				'FLIHUB_PLANNING_IDS=fixture-one,fixture-two',
				'FLIHUB_PLANNING_IDS=fixture-one,not/valid'
			),
			executiveFixtureConfiguration + 'UNEXPECTED=value\n',
			executiveFixtureConfiguration + 'FLIHUB_PLANNING_ENABLED=true\n',
			executiveFixtureConfiguration.replace(
				'POCKETBASE_URL=http://127.0.0.1:8090',
				'POCKETBASE_URL=http://localhost:8090'
			),
			executiveFixtureConfiguration.replace(
				'FLIHUB_PLANNING_JEV_MODE=offline',
				'FLIHUB_PLANNING_JEV_MODE=online'
			),
			executiveFixtureConfiguration + 'malformed entry\n'
		]) {
			writeConfig(contents);
			assert.throws(() => loadExecutiveStudioConfiguration(envPath, {}));
		}

		writeConfig();
		for (const key of ['POCKETBASE_URL', ...executiveAuthorizationKeys]) {
			assert.throws(
				() => loadExecutiveStudioConfiguration(envPath, { [key]: 'synthetic-conflict' }),
				(error) => {
					assert.match(
						error.message,
						/conflicts with the private Executive Studio authorization config/
					);
					assert.doesNotMatch(error.message, /synthetic-conflict|fixture-one|fixture-two/);
					return true;
				}
			);
		}
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test('non-executive profiles need no private config and never inherit executive authorization', async () => {
	const root = dir();
	const saved = new Map(
		['HOME', 'POCKETBASE_URL', 'TYPESAFE_API_KEY', ...executiveAuthorizationKeys].map((key) => [
			key,
			process.env[key]
		])
	);
	try {
		process.env.HOME = root;
		process.env.POCKETBASE_URL = 'http://127.0.0.1:8090';
		process.env.TYPESAFE_API_KEY = 'synthetic-provider-key';
		for (const key of executiveAuthorizationKeys) process.env[key] = 'synthetic-inherited';

		for (const profile of ['default', 'landing', 'admin', 'both']) {
			for (const service of resolveServiceProfile(profile).definitions) {
				const environment = serviceEnvironment(service);
				for (const key of executiveAuthorizationKeys) {
					assert.equal(environment[key], undefined);
				}
				assert.equal(environment.TYPESAFE_API_KEY, undefined);
			}
		}
		assert.equal(frontendTargets.admin.port, frontendTargets['executive-studio'].port);
		assert.equal(
			resolveServiceProfile('both').definitions.some(
				(service) => service.name === 'executive-studio'
			),
			false
		);
		const pocketbaseEnvironment = serviceEnvironment({ name: 'pocketbase' });
		const mailpitEnvironment = serviceEnvironment({ name: 'mailpit' });
		for (const key of executiveAuthorizationKeys) {
			assert.equal(pocketbaseEnvironment[key], undefined);
			assert.equal(mailpitEnvironment[key], undefined);
		}

		await start(join(root, 'state'), []);
		const configurationDirectory = join(root, '.flihub-dev-guardrail');
		mkdirSync(configurationDirectory, { mode: 0o700 });
		const configuration = join(configurationDirectory, 'executive-studio.env');
		writeFileSync(configuration, executiveFixtureConfiguration, { mode: 0o600 });
		for (const key of executiveAuthorizationKeys) delete process.env[key];
		const executiveEnvironment = serviceEnvironment({ name: 'executive-studio' });
		assert.equal(executiveEnvironment.FLIHUB_PLANNING_IDS, 'fixture-one,fixture-two');
		assert.equal(executiveEnvironment.FLIHUB_PLANNING_JEV_MODE, 'offline');
		assert.equal(executiveEnvironment.POCKETBASE_URL, 'http://127.0.0.1:8090');
		assert.equal(executiveEnvironment.TYPESAFE_API_KEY, undefined);
	} finally {
		for (const [key, value] of saved) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
		rmSync(root, { recursive: true, force: true });
	}
});

test('Executive Studio authorization is validated before reusing its frontend', async (t) => {
	const root = workspace(t);
	const cwd = workspace(t);
	const service = await frontendFixture(
		cwd,
		'executive-studio',
		'feature/124-executive-planning-studio'
	);
	const child = await external(t, service);
	const savedHome = process.env.HOME;
	const keys = [...executiveAuthorizationKeys];
	const savedValues = new Map(keys.map((key) => [key, process.env[key]]));
	try {
		process.env.HOME = root;
		for (const key of keys) delete process.env[key];
		await assert.rejects(start(root, [service]), /Executive Studio authorization is missing/);
		assert.doesNotThrow(() => process.kill(child.pid, 0));
	} finally {
		if (savedHome === undefined) delete process.env.HOME;
		else process.env.HOME = savedHome;
		for (const [key, value] of savedValues) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	}
});

test('managed services recognize existing workers, recover partial starts and preserve data on stop', async () => {
	const root = dir();
	const reserved = await reservePort();
	const port = reserved.address().port;
	await new Promise((resolve) => reserved.close(resolve));
	const script = join(root, 'service.mjs');
	writeFileSync(
		script,
		`import {createServer} from 'node:http';
		createServer((_request,response)=>response.end(process.env.TYPESAFE_API_KEY ? 'leaked' : 'healthy'))
			.listen(${port},'127.0.0.1');`
	);
	const good = {
		name: 'fixture',
		ports: [port],
		url: 'http://127.0.0.1:' + port,
		path: '/',
		valid: (body) => body === 'healthy',
		command: process.execPath,
		args: [script]
	};
	const bad = {
		...good,
		name: 'broken',
		url: 'http://127.0.0.1:1',
		ports: [1],
		command: '/missing-fixture-command'
	};
	const sentinel = join(root, 'persistent-data');
	writeFileSync(sentinel, 'retain');
	try {
		assert.equal((await status(root, [good])).services[0].ready, false);
		assert.equal(existsSync(join(root, 'services.json')), false);
		await assert.rejects(start(root, [good, bad], 2000), /broken failed readiness/);
		const first = (await status(root, [good])).services[0];
		assert.equal(first.ready, true);
		assert.equal(first.owned, true);
		await start(root, [good], 2000);
		assert.equal((await status(root, [good])).services[0].pid, first.pid);
		const independentDirectory = dir();
		await start(independentDirectory, [good], 2000);
		assert.equal((await status(independentDirectory, [good])).services[0].owned, false);
		await stop(independentDirectory, [good]);
		assert.equal((await status(root, [good])).services[0].ready, true);
	} finally {
		await stop(root, [good]);
	}
	assert.equal((await status(root, [good])).services[0].ready, false);
	assert.equal(readFileSync(sentinel, 'utf8'), 'retain');
});

for (const inheritedUrl of [undefined, 'https://unrelated.invalid']) {
	test(`managed Vite receives local PocketBase configuration (${inheritedUrl ? 'conflicting' : 'missing'} inherited URL)`, async () => {
		const root = dir();
		const reserved = await reservePort();
		const port = reserved.address().port;
		await new Promise((resolve) => reserved.close(resolve));

		const script = join(root, 'service.mjs');

		writeFileSync(
			script,
			`import { createServer } from 'node:http';
				createServer((_request, response) => {
					response.end(JSON.stringify({
						localPocketBase:
							process.env.POCKETBASE_URL === 'http://127.0.0.1:8090',
						providerKeyPresent:
							Boolean(process.env.TYPESAFE_API_KEY)
					}));
				}).listen(${port}, '127.0.0.1');`
		);

		const service = {
			name: 'vite',
			ports: [port],
			url: 'http://127.0.0.1:' + port,
			path: '/',
			valid: (body) => {
				const result = JSON.parse(body);
				return result.localPocketBase === true && result.providerKeyPresent === false;
			},
			command: process.execPath,
			args: [script]
		};

		const originalUrl = process.env.POCKETBASE_URL;
		const originalKey = process.env.TYPESAFE_API_KEY;

		try {
			if (inheritedUrl === undefined) {
				delete process.env.POCKETBASE_URL;
			} else {
				process.env.POCKETBASE_URL = inheritedUrl;
			}

			process.env.TYPESAFE_API_KEY = 'synthetic-regression-key';

			await start(root, [service], 5000);

			const response = await fetch(service.url);

			assert.deepEqual(await response.json(), {
				localPocketBase: true,
				providerKeyPresent: false
			});

			const current = (await status(root, [service])).services[0];

			assert.equal(current.ready, true);
			assert.equal(current.owned, true);
		} finally {
			if (originalUrl === undefined) {
				delete process.env.POCKETBASE_URL;
			} else {
				process.env.POCKETBASE_URL = originalUrl;
			}

			if (originalKey === undefined) {
				delete process.env.TYPESAFE_API_KEY;
			} else {
				process.env.TYPESAFE_API_KEY = originalKey;
			}

			await stop(root, [service]);
		}

		assert.equal((await status(root, [service])).services[0].ready, false);
	});
}

function workspace(t) {
	const path = dir();
	t.after(() => rmSync(path, { recursive: true, force: true }));
	return path;
}

async function freePort() {
	const reserved = await reservePort();
	const { port } = reserved.address();
	await new Promise((resolve) => reserved.close(resolve));
	return port;
}

function git(cwd, ...args) {
	const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
	assert.equal(result.status, 0, result.stderr);
}

function initWorktree(cwd, branch) {
	mkdirSync(cwd, { recursive: true });
	git(cwd, 'init', '-b', branch);
	git(
		cwd,
		'-c',
		'user.name=Fixture',
		'-c',
		'user.email=fixture@example.invalid',
		'commit',
		'--allow-empty',
		'-m',
		'fixture'
	);
}

async function pocketbaseFixture(cwd) {
	const port = await freePort();
	const database = join(cwd, 'data.db');
	const script = join(cwd, 'pocketbase.mjs');
	writeFileSync(database, 'synthetic persistent data');
	writeFileSync(
		script,
		`
		import { createServer } from 'node:http';
		import { openSync } from 'node:fs';
		const [database, port, lazy] = process.argv.slice(2);
		if (database !== '-' && !lazy) openSync(database, 'r');
		if (port === '-') {
			console.log('ready');
			setInterval(() => {}, 1000);
		} else {
			createServer((request, response) => {
				if (database !== '-' && lazy && request.url === '/api/database') openSync(database, 'r');
				response.end('{"code":200}');
			}).listen(Number(port), '127.0.0.1', () => console.log('ready'));
		}
	`
	);
	return {
		name: 'pocketbase',
		ports: [port],
		url: 'http://127.0.0.1:' + port,
		path: '/api/health',
		valid: (body) => JSON.parse(body).code === 200,
		command: process.execPath,
		executable: process.execPath,
		args: [script, database, String(port)],
		database,
		databaseProbe: '/api/database',
		cwd
	};
}

async function external(t, service, args = service.args, env = {}, cwd = service.cwd) {
	const child = spawn(service.command, args, { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] });
	const exited = once(child, 'exit');
	t.after(async () => {
		child.kill();
		await exited;
	});
	await Promise.race([
		once(child.stdout, 'data'),
		exited.then(() => assert.fail('Fixture exited before readiness'))
	]);
	return child;
}

async function frontendFixture(cwd, name = 'admin', branch = 'feature/admin') {
	initWorktree(cwd, branch);
	const port = await freePort();
	const entry = name === 'landing' ? 'preview' : 'dev';
	const script = join(cwd, 'vite.mjs');
	writeFileSync(
		script,
		`
		import { createServer } from 'node:http';
		createServer((request, response) => response.end(request.url === '/@vite/client'
			? 'createHotContext'
			: '<title>FliHub fixture</title>'))
			.listen(${port}, '127.0.0.1', () => console.log('ready'));
	`
	);
	return {
		name,
		cwd,
		branch,
		entry,
		ports: [port],
		url: 'http://127.0.0.1:' + port,
		path: '/@vite/client',
		valid: (body) => body === 'createHotContext',
		page: '/',
		command: process.execPath,
		args: [script, entry]
	};
}

test('external PocketBase reuse leaves legacy records without termination authority', async (t) => {
	const cwd = workspace(t);
	const state = workspace(t);
	const service = await pocketbaseFixture(cwd);
	const child = await external(t, service, [...service.args, 'lazy']);
	const rawStat = readFileSync('/proc/' + child.pid + '/stat', 'utf8');
	const legacy = {
		pocketbase: {
			pid: child.pid,
			start: rawStat.slice(rawStat.lastIndexOf(')') + 2).split(' ')[19],
			boot: readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim(),
			managed: true
		}
	};
	const metadata = join(state, 'services.json');
	writeFileSync(metadata, JSON.stringify(legacy));
	await start(state, [service]);
	const report = await verify(state, [service]);
	assert.equal(report.services[0].ownership, 'external');
	assert.equal(report.services[0].owned, false);
	assert.equal(report.services[0].pid, child.pid);
	assert.equal(report.database.path, service.database);
	assert.ok(report.database.inode);
	await stop(state, [service], []);
	assert.equal((await verify(state, [service])).services[0].pid, child.pid);
	assert.deepEqual(JSON.parse(readFileSync(metadata, 'utf8')), legacy);
});

test('a canonical descriptor in another process never validates an incorrect healthy listener', async (t) => {
	const cwd = workspace(t);
	const state = workspace(t);
	const service = await pocketbaseFixture(cwd);
	const [script, database, port] = service.args;
	await external(t, service, [script, database, '-']);
	await assert.rejects(start(state, [service]), /already open without the expected listener/);
	const wrong = await external(t, service, [script, '-', port]);
	await assert.rejects(
		start(state, [service]),
		/listener does not hold the canonical database descriptor/i
	);
	await assert.rejects(verify(state, [service]), /canonical database descriptor/);
	await stop(state, [service], []);
	assert.equal((await status(state, [service])).services[0].pid, wrong.pid);
	assert.equal(existsSync(join(state, 'services.json')), false);
});

test('frontend stop and restart retain shared PocketBase and legacy stop protects other frontends', async (t) => {
	const state = workspace(t);
	const database = await pocketbaseFixture(workspace(t));
	const admin = await frontendFixture(workspace(t));
	const definitions = [database, admin];
	const ports = admin.ports;
	try {
		await start(state, definitions, 5000);
		const before = (await verify(state, definitions)).services;
		await stop(state, [database], ports);
		assert.equal((await verify(state, definitions)).services[0].pid, before[0].pid);
		const after = (await restart(state, definitions, ports)).services;
		assert.equal(after[0].pid, before[0].pid);
		assert.notEqual(after[1].pid, before[1].pid);
		await stop(state, definitions, ports);
		assert.equal((await verify(state, [database])).services[0].pid, before[0].pid);
		assert.equal((await status(state, [admin])).services[0].state, 'inactive');
		// Legacy can stop a manager-launched database once no frontend depends on it.
		await stop(state, [database], ports);
		assert.equal((await status(state, [database])).services[0].state, 'inactive');
		assert.equal(readFileSync(database.database, 'utf8'), 'synthetic persistent data');
	} finally {
		await stop(state, [admin]);
		await stop(state, [database], []);
	}
});

test('frontend checkpoint comparison is local and informational', async (t) => {
	const state = workspace(t);
	const admin = await frontendFixture(workspace(t));
	const { cwd } = admin;
	const main = 'refs/remotes/origin/main';
	const check = async (expected) => {
		const report = await status(state, [admin]);
		const { worktree } = report.services[0];
		assert.equal(worktree.verified, true);
		assert.equal(worktree.originMain, expected);
		const sha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).stdout.slice(
			0,
			8
		);
		const summary = startupSummary('admin', report);
		assert.ok(summary.includes(admin.branch + ' @ ' + sha));
		assert.ok(summary.includes('Local origin/main: ' + expected));
	};
	await check('unknown');
	git(cwd, 'update-ref', main, 'HEAD');
	await check('current');
	const childCommit = (message) =>
		spawnSync(
			'git',
			[
				'-c',
				'user.name=Fixture',
				'-c',
				'user.email=fixture@example.invalid',
				'commit-tree',
				'HEAD^{tree}',
				'-p',
				'HEAD',
				'-m',
				message
			],
			{ cwd, encoding: 'utf8' }
		).stdout.trim();
	const other = childCommit('other');
	git(cwd, 'update-ref', main, other);
	await check('behind');
	await external(t, admin, admin.args, { POCKETBASE_URL: 'http://127.0.0.1:8090' });
	await start(state, [admin]);
	git(cwd, 'update-ref', 'HEAD', childCommit('frontend'));
	await check('diverged');
	git(cwd, 'update-ref', main, 'HEAD^');
	await check('ahead');
});

test('Admin verification accepts its external listener and reports a Codespaces URL', async (t) => {
	const state = workspace(t);
	const admin = await frontendFixture(workspace(t));
	const child = await external(t, admin, admin.args, { POCKETBASE_URL: 'http://127.0.0.1:8090' });
	const previousName = process.env.CODESPACE_NAME;
	const previousDomain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN;
	try {
		process.env.CODESPACE_NAME = 'fixture';
		process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN = 'example.invalid';
		const report = await verify(state, [admin]);
		assert.equal(report.codespacesApp, 'https://fixture-5173.example.invalid');
		assert.equal(report.services[0].pid, child.pid);
		assert.equal(report.services[0].ownership, 'external');
		assert.ok(
			startupSummary('admin', report).includes(
				'https://fixture-' + admin.ports[0] + '.example.invalid'
			)
		);
		assert.match(startupSummary('admin', report), /Mailpit.*unchecked/);
		await start(state, [admin]);
		await stop(state, [admin]);
		assert.equal((await verify(state, [admin])).services[0].pid, child.pid);
	} finally {
		if (previousName === undefined) delete process.env.CODESPACE_NAME;
		else process.env.CODESPACE_NAME = previousName;
		if (previousDomain === undefined) delete process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN;
		else process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN = previousDomain;
	}
});

test('healthy frontend listeners in the wrong worktree or with the wrong PocketBase URL are rejected', async (t) => {
	const state = workspace(t);
	const wrongTree = await frontendFixture(workspace(t));
	const other = workspace(t);
	await external(t, wrongTree, wrongTree.args, { POCKETBASE_URL: 'http://127.0.0.1:8090' }, other);
	await assert.rejects(start(state, [wrongTree]), /different worktree/);
	const wrongEnvironment = await frontendFixture(workspace(t));
	await external(t, wrongEnvironment, wrongEnvironment.args, {
		POCKETBASE_URL: 'https://wrong.invalid'
	});
	await assert.rejects(verify(state, [wrongEnvironment]), /shared PocketBase URL/);
	assert.equal(existsSync(join(state, 'services.json')), false);
});

test('health checks require successful primary responses and identified protected app shells', async (t) => {
	const verifyFrontend = async (primaryStatus, shellStatus, shell, expected) => {
		const cwd = workspace(t);
		const root = workspace(t);
		const service = await frontendFixture(cwd, 'admin', 'feature/admin');
		const script = service.args[0];
		writeFileSync(
			script,
			`
			import { createServer } from 'node:http';
			createServer((request, response) => {
				if (request.url === '/@vite/client') {
					response.writeHead(${primaryStatus});
					return response.end('createHotContext');
				}
				response.writeHead(${shellStatus}, { 'content-type': 'text/html' });
				response.end(${JSON.stringify(shell)});
			}).listen(${service.ports[0]}, '127.0.0.1', () => console.log('ready'));
			`
		);
		const child = await external(
			t,
			service,
			[script, service.entry],
			{ POCKETBASE_URL: 'http://127.0.0.1:8090' },
			cwd
		);
		const report = await status(root, [service]);
		assert.equal(report.services[0].pid, child.pid);
		assert.equal(report.services[0].ready, expected);
		if (!expected) assert.match(report.services[0].issue, /health check failed/);
	};
	const recognizedShell =
		'<html><head><title>FG Sports &amp; Media Group Inc. — One group. Connected businesses.</title></head><body>Sign in</body></html>';
	await verifyFrontend(200, 401, recognizedShell, true);
	await verifyFrontend(200, 403, recognizedShell, true);
	await verifyFrontend(200, 401, '<title>Sign in</title><body>Sign in</body>', false);
	await verifyFrontend(401, 200, '<title>FliHub fixture</title>', false);

	for (const name of ['pocketbase', 'mailpit']) {
		const root = workspace(t);
		const cwd = workspace(t);
		const port = await freePort();
		const script = join(cwd, 'protected.mjs');
		writeFileSync(
			script,
			`
			import { createServer } from 'node:http';
			createServer((_request, response) => {
				response.writeHead(401);
				response.end('{"code":200,"messages":[]}');
			}).listen(${port}, '127.0.0.1', () => console.log('ready'));
			`
		);
		const service = {
			name,
			ports: [port],
			url: 'http://127.0.0.1:' + port,
			path: '/',
			valid: () => true,
			command: process.execPath,
			args: [script],
			cwd
		};
		await external(t, service);
		const report = await status(root, [service]);
		assert.equal(report.services[0].ready, false);
		assert.match(report.services[0].issue, /health check failed/);
	}
});

function landingBuild(cwd) {
	const source = join(cwd, 'src/routes/+page.svelte');
	const config = join(cwd, 'vite.config.ts');
	for (const file of [source, config]) {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, 'synthetic input');
	}
	for (const path of ['server/manifest.js', 'server/index.js', 'client/_app/version.json']) {
		const file = join(cwd, '.svelte-kit/output', path);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, 'synthetic output');
		const after = new Date(Date.now() + 1000);
		utimesSync(file, after, after);
	}
	return { source, config };
}

test('Landing preflight rejects missing SvelteKit output and stale nested source or Vite config', async (t) => {
	const cwd = workspace(t);
	const state = workspace(t);
	const landing = await frontendFixture(cwd, 'landing', 'feature/landing');
	mkdirSync(join(cwd, 'dist'));
	writeFileSync(join(cwd, 'dist/index.html'), 'unrelated build');
	await assert.rejects(start(state, [landing]), /complete SvelteKit preview output/);
	const { source, config } = landingBuild(cwd);
	assert.doesNotThrow(() => assertLandingPreviewFreshness(cwd));
	const stale = new Date(Date.now() + 2000);
	for (const file of [source, config]) {
		utimesSync(file, stale, stale);
		await assert.rejects(start(state, [landing]), /preview is stale/);
		utimesSync(file, new Date(0), new Date(0));
	}
	assert.equal(existsSync(join(state, 'services.json')), false);
});

test('Both checks both worktrees and fails closed on wrong, detached, missing and unborn branches', async (t) => {
	const state = workspace(t);
	const landing = await frontendFixture(workspace(t), 'landing', frontendTargets.landing.branch);
	const admin = await frontendFixture(workspace(t), 'admin', frontendTargets.admin.branch);
	const originals = { ...frontendTargets };
	t.after(() => Object.assign(frontendTargets, originals));
	for (const service of [landing, admin]) {
		const { name, cwd, ports } = service;
		frontendTargets[name] = { ...frontendTargets[name], cwd, worktree: cwd, port: ports[0] };
	}
	landingBuild(landing.cwd);
	const selected = resolveServiceProfile('both', { worktree: landing.cwd });
	const database = await pocketbaseFixture(workspace(t));
	const definitions = [database, ...selected.definitions.slice(1)];
	assert.equal((await status(state, definitions.slice(1))).worktreeVerified, true);
	git(admin.cwd, 'checkout', '--detach');
	await assert.rejects(start(state, definitions), /admin requires.*no verified branch/);
	git(admin.cwd, 'checkout', admin.branch);
	git(landing.cwd, 'checkout', '-b', 'wrong');
	await assert.rejects(start(state, definitions), /landing requires.*wrong/);
	git(landing.cwd, 'checkout', landing.branch);
	const missing = definitions.map((service) =>
		service.name === 'admin' ? { ...service, cwd: join(admin.cwd, 'missing') } : service
	);
	await assert.rejects(start(state, missing), /admin requires.*no verified branch/);
	git(admin.cwd, 'checkout', '--orphan', 'unborn');
	await assert.rejects(start(state, definitions), /admin requires.*unborn/);
	assert.equal(existsSync(join(state, 'services.json')), false);
});

test('Mailpit opt-in and legacy default select their established ports and canonical database', () => {
	for (const profile of ['landing', 'admin', 'both']) {
		assert.equal(
			resolveServiceProfile(profile).definitions.some(({ name }) => name === 'mailpit'),
			false
		);
		const flags = parseProfileArgs(['--mailpit', '--profile', profile]);
		const selected = resolveServiceProfile(flags.profile, flags);
		assert.deepEqual(
			selected.definitions.find(({ name }) => name === 'mailpit').ports,
			[8025, 1025]
		);
	}
	const legacy = resolveServiceProfile('default');
	assert.deepEqual(
		legacy.definitions.map(({ ports }) => ports),
		[[8025, 1025], [8090], [5173]]
	);
	assert.deepEqual(
		resolveServiceProfile('default', parseProfileArgs(['--no-mailpit'])).definitions.map(
			({ ports }) => ports
		),
		[[8090], [5173]]
	);
	assert.equal(
		legacy.definitions[1].database,
		resolveServiceProfile('both').definitions[0].database
	);
	assert.throws(() => parseProfileArgs(['--profile', 'unknown']), /Unsupported startup profile/);
	assert.throws(() => parseProfileArgs(['--worktree']), /Missing value/);
});

test('opted-in Mailpit requires its web and SMTP listeners and stops only its managed process', async (t) => {
	const cwd = workspace(t);
	const state = workspace(t);
	const web = await reservePort();
	const smtp = await reservePort();
	const ports = [web.address().port, smtp.address().port];
	await Promise.all([web, smtp].map((socket) => new Promise((resolve) => socket.close(resolve))));
	const script = join(cwd, 'mailpit.mjs');
	writeFileSync(
		script,
		`
		import { createServer } from 'node:http';
		import { createServer as createSmtp } from 'node:net';
		createServer((_request, response) => response.end('{"messages":[]}'))
			.listen(${ports[0]}, '127.0.0.1');
		if (process.argv.includes('--smtp')) {
			createSmtp((socket) => socket.end()).listen(${ports[1]}, '127.0.0.1');
		}
	`
	);
	const flags = parseProfileArgs(['--profile', 'both', '--mailpit']);
	const selected = resolveServiceProfile(flags.profile, flags).definitions.find(
		({ name }) => name === 'mailpit'
	);
	const service = {
		...selected,
		cwd,
		ports,
		url: 'http://127.0.0.1:' + ports[0],
		command: process.execPath,
		executable: process.execPath,
		args: [script, '--smtp']
	};
	try {
		await assert.rejects(start(state, [{ ...service, args: [script] }], 750), /failed readiness/);
		await assert.rejects(verify(state, [service]), /listener ownership could not be established/i);
		await stop(state, [service]);
		await start(state, [service], 5000);
		const report = await verify(state, [service]);
		assert.equal(report.services[0].ownership, 'managed');
		assert.match(startupSummary('both', report), /Mailpit .*ready/);
	} finally {
		await stop(state, [service]);
	}
	assert.equal((await status(state, [service])).services[0].state, 'inactive');
});

function cliCheckout(t) {
	const cwd = workspace(t);
	const cli = join(cwd, 'tools/development/services.mjs');
	const intelligence = join(cwd, 'tools/intelligence');
	mkdirSync(dirname(cli), { recursive: true });
	symlinkSync(new URL('../tools/intelligence', import.meta.url).pathname, intelligence);
	copyFileSync(new URL('../tools/development/services.mjs', import.meta.url), cli);
	return cli;
}

test('actual CLI lock re-exec preserves profile and worktree arguments and rejects a bypass flag', (t) => {
	const state = workspace(t);
	const cli = cliCheckout(t);
	const wrong = join(state, 'wrong worktree');
	const env = { ...process.env, FLIHUB_DEV_STATE_DIR: state };
	const args = ['stop', '--mailpit', '--profile', 'admin', '--worktree', wrong];
	const result = spawnSync(process.execPath, [cli, ...args], { env, encoding: 'utf8' });
	assert.equal(result.status, 1);
	assert.match(result.stderr, /Profile admin requires worktree/);
	assert.ok(result.stderr.includes('; received ' + wrong));
	assert.match(
		spawnSync(process.execPath, [cli, ...args, '--locked'], { env, encoding: 'utf8' }).stderr,
		/Unknown startup option: --locked/
	);
});

test('actual CLI from another checkout rejects a conflicting cross-worktree operation', async (t) => {
	const state = workspace(t);
	const first = cliCheckout(t);
	const second = cliCheckout(t);
	const env = { ...process.env, FLIHUB_DEV_STATE_DIR: state };
	const args = ['stop', '--profile', 'admin', '--worktree', join(state, 'wrong checkout')];
	// Wrap flock on PATH only to hold the first CLI's real lock until stdin closes.
	const bin = join(state, 'bin');
	mkdirSync(bin);
	const flock = spawnSync('which', ['flock'], { encoding: 'utf8' }).stdout.trim();
	assert.ok(flock);
	writeFileSync(
		join(bin, 'flock'),
		`#!/bin/sh
		lock=$5
		shift 5
		exec "${flock}" --no-fork -n -E 75 "$lock" sh -c 'echo locked; read -r line || :; exec "$@"' sh "$@"
	`,
		{ mode: 0o700 }
	);
	const child = spawn(process.execPath, [first, ...args], {
		env: { ...env, PATH: bin + ':' + env.PATH },
		stdio: ['pipe', 'pipe', 'pipe']
	});
	const closed = once(child, 'close');
	t.after(async () => {
		child.stdin.end();
		await closed;
	});
	const locked = await Promise.race([
		once(child.stdout, 'data'),
		closed.then(() => assert.fail('First CLI exited before acquiring the lock'))
	]);
	assert.match(String(locked[0]), /locked/);
	const key = createHash('sha256').update('/workspaces/FliHub-3').digest('hex').slice(0, 16);
	assert.ok(existsSync(join(state, 'services-' + key, 'lock')));
	const conflict = spawnSync(
		process.execPath,
		[second, 'refresh', '--profile', 'landing', '--worktree', join(state, 'wrong checkout')],
		{ env, encoding: 'utf8' }
	);
	assert.equal(conflict.status, 1);
	assert.match(conflict.stderr, /operation is already in progress/);
	const result = spawnSync(process.execPath, [second, ...args], { env, encoding: 'utf8' });
	assert.equal(result.status, 1);
	assert.match(result.stderr, /operation is already in progress/);
	child.stdin.end();
	assert.equal((await closed)[0], 1);
	assert.equal(spawnSync(flock, ['-n', join(state, 'services-' + key, 'lock'), 'true']).status, 0);
});

// Exercise the locked CLI with a synthetic target. No runtime override of the
// designated worktree or port is available to the real command.
async function refreshFixture(t) {
	let cleanup;
	t.after(async () => {
		await cleanup?.();
	});
	const state = workspace(t);
	const cwd = workspace(t);
	const cli = cliCheckout(t);
	const port = await freePort();
	const target = { ...frontendTargets.landing, worktree: cwd, cwd, port };
	initWorktree(cwd, target.branch);
	const manager = dirname(dirname(dirname(cli)));
	const script = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).scripts[
		'dev:refresh'
	];
	assert.equal(script, 'node tools/development/services.mjs refresh');
	writeFileSync(
		join(manager, 'package.json'),
		JSON.stringify({ scripts: { 'dev:refresh': script } })
	);
	const copy = readFileSync(cli, 'utf8').replace(
		'const sharedPocketbase =',
		'frontendTargets.landing = ' + JSON.stringify(target) + ';\nconst sharedPocketbase ='
	);
	assert.ok(copy.includes(JSON.stringify(target)));
	writeFileSync(cli, copy);
	const runtime = join(
		state,
		'services-' + createHash('sha256').update('/workspaces/FliHub-3').digest('hex').slice(0, 16)
	);
	const vite = join(cwd, 'node_modules/vite/bin/vite.js');
	mkdirSync(dirname(vite), { recursive: true });
	writeFileSync(join(cwd, 'node_modules/vite/package.json'), JSON.stringify({ type: 'module' }));
	mkdirSync(join(cwd, 'src'));
	const source = join(cwd, 'src/content');
	const manifest = join(cwd, '.svelte-kit/output/server/manifest.js');
	writeFileSync(source, 'first');
	writeFileSync(
		join(cwd, 'package.json'),
		JSON.stringify({ type: 'module', scripts: { build: 'node src/build.mjs' } })
	);
	writeFileSync(
		join(cwd, 'src/build.mjs'),
		`
 import {mkdirSync,readFileSync,writeFileSync,utimesSync} from 'node:fs';
 import {dirname} from 'node:path';
 if(process.env.TYPESAFE_API_KEY || process.env.FLIHUB_DEV_LAUNCH_TOKEN ||
 process.env.POCKETBASE_URL!=='http://127.0.0.1:8090') process.exit(3);
 const mode=readFileSync('src/content','utf8');
 writeFileSync(process.env.FIXTURE_BUILD_MARKER,mode);
 for(const name of ['server/index.js','server/manifest.js','client/_app/version.json']){
 const path='.svelte-kit/output/'+name;
 mkdirSync(dirname(path),{recursive:true});
 writeFileSync(path,mode);
 if(mode==='fail') {
 console.error('Fixture compiler diagnostic');
 process.exit(2);
 }
 if(mode==='stale') utimesSync(path,1,1);
 }
 if(mode==='changed') writeFileSync(process.env.FIXTURE_INPUT,'concurrent edit');
 `
	);
	writeFileSync(
		vite,
		`
 import {createServer} from 'node:http';
 import {readFileSync} from 'node:fs';
 const text=readFileSync('.svelte-kit/output/server/manifest.js','utf8');
 createServer((req,res)=>{
 if(text==='unhealthy') {
 res.end('<title>Wrong app</title>',()=>process.exit(1));
 } else res.end('<title>FG Sports &amp; Media Group Inc.</title>'+text);
 }).listen(${port},'127.0.0.1',()=>console.log('listening'));
 `
	);
	const marker = join(state, 'built');
	const env = {
		...process.env,
		FLIHUB_DEV_STATE_DIR: state,
		FIXTURE_BUILD_MARKER: marker,
		FIXTURE_INPUT: source,
		CODESPACE_NAME: 'fixture',
		GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: 'example.invalid',
		TYPESAFE_API_KEY: 'inert',
		POCKETBASE_URL: 'https://wrong.invalid'
	};
	const run = (...flags) =>
		spawnSync('npm', ['run', 'dev:refresh', '--', ...flags], {
			cwd: manager,
			env,
			encoding: 'utf8',
			timeout: 20000
		});
	const service = {
		name: 'landing',
		entry: 'preview',
		cwd,
		branch: target.branch,
		ports: [port],
		url: 'http://127.0.0.1:' + port,
		command: process.execPath,
		args: [vite, 'preview'],
		path: '/',
		valid: (body) => body.includes('FG Sports')
	};
	cleanup = () => stop(runtime, [service]);
	return {
		run,
		refresh: () => run('--profile', 'landing'),
		runtime,
		service,
		source,
		manifest,
		marker
	};
}

test('Landing refresh builds, replaces only managed Landing, verifies HTTP and prints the preview URL', async (t) => {
	const { refresh, runtime, service, source, manifest } = await refreshFixture(t);
	const admin = await frontendFixture(workspace(t));
	const database = await pocketbaseFixture(workspace(t));
	try {
		await start(runtime, [database, admin], 5000);
		const shared = async () =>
			(await verify(runtime, [database, admin])).services.map((entry) => entry.pid);
		const original = await shared();
		const first = refresh();
		assert.equal(first.status, 0, first.stderr);
		const pid = async () => (await verify(runtime, [service])).services[0].pid;
		const previous = await pid();
		writeFileSync(source, 'second');
		const next = refresh();
		assert.equal(next.status, 0, next.stderr);
		assert.match(next.stdout, /Landing Studio .*ready.*managed/);
		assert.ok(next.stdout.includes('https://fixture-' + service.ports[0] + '.example.invalid'));
		assert.notEqual(await pid(), previous);
		assert.equal(readFileSync(manifest, 'utf8'), 'second');
		assert.match(await (await fetch(service.url)).text(), /second/);
		assert.deepEqual(await shared(), original);
		assert.equal(readFileSync(database.database, 'utf8'), 'synthetic persistent data');
	} finally {
		await stop(runtime, [admin]);
		await stop(runtime, [database], []);
	}
});

test('Landing refresh preserves the serving process and files on failed, stale or racing builds', async (t) => {
	const { refresh, runtime, service, source, manifest } = await refreshFixture(t);
	const first = refresh();
	assert.equal(first.status, 0, first.stderr);
	const [before] = (await verify(runtime, [service])).services;
	for (const [mode, message] of [
		['fail', /build failed/],
		['stale', /preview is stale/],
		['changed', /inputs changed|preview is stale/]
	]) {
		writeFileSync(source, mode);
		const result = refresh();
		assert.equal(result.status, 1, result.stderr);
		assert.match(result.stderr, message);
		if (mode === 'fail') assert.match(result.stderr, /Fixture compiler diagnostic/);
		assert.doesNotMatch(result.stdout, /ready|example.invalid/);
		assert.equal(readFileSync(manifest, 'utf8'), 'first');
		assert.equal((await status(runtime, [service])).services[0].pid, before.pid);
		assert.match(await (await fetch(service.url)).text(), /first/);
	}
});

test('Landing refresh rejects an external preview before building or signalling it', async (t) => {
	const { refresh, service, marker } = await refreshFixture(t);
	landingBuild(service.cwd);
	const child = await external(t, service, service.args, {
		POCKETBASE_URL: 'http://127.0.0.1:8090'
	});
	const result = refresh();
	assert.equal(result.status, 1);
	assert.match(result.stderr, /external or ownership/);
	assert.equal(existsSync(marker), false);
	assert.equal(child.exitCode, null);
	assert.match(await (await fetch(service.url)).text(), /synthetic output/);
});

test('Landing refresh requires explicit profile and matching worktree and branch', async (t) => {
	const { run, refresh, service, marker } = await refreshFixture(t);
	for (const flags of [
		[],
		['--profile', 'both'],
		['--profile', 'admin'],
		['--profile', 'landing', '--mailpit'],
		['--profile', 'both', '--profile', 'landing'],
		['--profile', 'landing', '--worktree', workspace(t)]
	]) {
		const result = run(...flags);
		assert.equal(result.status, 1, result.stderr);
		assert.match(result.stderr, /Refresh requires|requires worktree/);
	}
	git(service.cwd, 'checkout', '-b', 'wrong');
	assert.match(refresh().stderr, /landing requires.*wrong/);
	assert.equal(existsSync(marker), false);
});

test('Landing refresh never announces an unhealthy replacement and retains previous output', async (t) => {
	const { refresh, source, service } = await refreshFixture(t);
	landingBuild(service.cwd);
	writeFileSync(source, 'unhealthy');
	const result = refresh();
	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stderr, /failed readiness/);
	assert.doesNotMatch(result.stdout, /ready|example.invalid/);
	const backup = result.stderr.match(/manual recovery at (.+)/)?.[1];
	assert.ok(backup?.startsWith(join(service.cwd, '.svelte-kit/refresh-')));
	assert.equal(existsSync(join(dirname(backup), 'build')), false);
	assert.equal(readFileSync(join(backup, 'server/manifest.js'), 'utf8'), 'synthetic output');
});

test('Landing refresh serves a disposable SvelteKit production build via Vite preview', async (t) => {
	const { service, refresh } = await refreshFixture(t);
	const { cwd } = service;
	// Use the already installed toolchain with only synthetic source and configuration.
	renameSync(join(cwd, 'node_modules'), join(cwd, 'synthetic-modules'));
	symlinkSync(
		new URL('../node_modules', import.meta.url).pathname,
		join(cwd, 'node_modules'),
		'dir'
	);
	writeFileSync(
		join(cwd, 'package.json'),
		JSON.stringify({
			type: 'module',
			scripts: {
				build:
					"node -e \"if(require('node:fs').existsSync('pocketbase/pb_data')) process.exit(1)\" && vite build"
			}
		})
	);
	writeFileSync(
		join(cwd, 'vite.config.js'),
		"import { sveltekit } from '@sveltejs/kit/vite'; export default { plugins:[sveltekit()] };"
	);
	writeFileSync(
		join(cwd, 'src/app.html'),
		'<!doctype html><html><head>%sveltekit.head%</head><body><div>%sveltekit.body%</div></body></html>'
	);
	mkdirSync(join(cwd, 'pocketbase/pb_hooks'), { recursive: true });
	writeFileSync(
		join(cwd, 'pocketbase/pb_hooks/tee_time_zones.json'),
		JSON.stringify({ label: 'Fixture timezone' })
	);
	writeFileSync(
		join(cwd, 'pocketbase/pb_hooks/title_sponsor_pilot.json'),
		JSON.stringify({ label: 'Fixture sponsor' })
	);
	mkdirSync(join(cwd, 'pocketbase/pb_data'));
	writeFileSync(join(cwd, 'pocketbase/pb_data/data.db'), 'synthetic database');
	mkdirSync(join(cwd, 'src/routes'));
	writeFileSync(
		join(cwd, 'src/routes/+page.svelte'),
		`<script>
    import zones from '../../pocketbase/pb_hooks/tee_time_zones.json';
    import sponsors from '../../pocketbase/pb_hooks/title_sponsor_pilot.json';
</script>
<svelte:head><title>FliHub fixture</title></svelte:head>
<h1>Isolated preview</h1>
<p>{zones.label} {sponsors.label}</p>`
	);
	const result = refresh();
	assert.equal(result.status, 0, result.stderr);
	const html = await (await fetch(service.url)).text();
	assert.match(html, /Isolated preview/);
	assert.match(html, /Fixture timezone/);
	assert.match(html, /Fixture sponsor/);
	const zones = join(cwd, 'pocketbase/pb_hooks/tee_time_zones.json');
	writeFileSync(zones, JSON.stringify({ label: 'Updated timezone' }));
	utimesSync(zones, new Date(), new Date(Date.now() + 60000));
	assert.throws(() => assertLandingPreviewFreshness(cwd), /preview is stale/);

	assert.equal(readFileSync(join(cwd, 'pocketbase/pb_data/data.db'), 'utf8'), 'synthetic database');
});
