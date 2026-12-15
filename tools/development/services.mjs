import { spawn, spawnSync } from 'node:child_process';
import { createConnection } from 'node:net';
import {
	closeSync,
	cpSync,
	mkdtempSync,
	rmSync,
	symlinkSync,
	lstatSync,
	mkdirSync,
	openSync,
	readFileSync,
	readlinkSync,
	readdirSync,
	realpathSync,
	statSync,
	renameSync,
	writeFileSync
} from 'node:fs';
import { fileURLToPath } from 'node:url';
import { accessSync, constants } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { workflowSummary } from '../intelligence/orchestration/store.ts';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const home = join(homedir(), '.flihub-dev-guardrail');
const serviceState = process.env.FLIHUB_DEV_STATE_DIR ?? home;
const uid = process.getuid?.();
export const sharedPocketBaseRoot = '/workspaces/FliHub-3';
const sharedKey = createHash('sha256').update(sharedPocketBaseRoot).digest('hex').slice(0, 16);
export const runtime = join(serviceState, 'services-' + sharedKey);
const loopback = 'http://127.0.0.1:';
const pocketbaseUrl = loopback + '8090';
const launchTokenKey = 'FLIHUB_DEV_LAUNCH_TOKEN';
const frontendPorts = [5173, 4174, 5174];
const canonicalDatabase = join(sharedPocketBaseRoot, 'pocketbase/pb_data/data.db');
export const frontendTargets = {
	landing: {
		worktree: '/workspaces/FliHub-3-97-landing-page',
		branch: 'feature/97-customer-landing-page',
		port: 4174,
		name: 'landing',
		entry: 'preview',
		cwd: '/workspaces/FliHub-3-97-landing-page',
		summary: 'Landing Studio'
	},
	admin: {
		worktree: '/workspaces/FliHub-3-admin-organizations',
		branch: 'feature/admin-organizations',
		port: 5174,
		name: 'admin',
		entry: 'dev',
		cwd: '/workspaces/FliHub-3-admin-organizations',
		summary: 'Admin client'
	},
	'executive-studio': {
		worktree: '/workspaces/FliHub-3-124-executive-planning',
		branch: 'feature/124-executive-planning-studio',
		port: 5174,
		name: 'executive-studio',
		entry: 'dev',
		cwd: '/workspaces/FliHub-3-124-executive-planning',
		summary: 'Executive Studio'
	}
};

const sharedPocketbase = {
	name: 'pocketbase',
	ports: [8090],
	url: pocketbaseUrl,
	database: canonicalDatabase,
	executable: join(sharedPocketBaseRoot, 'pocketbase/pocketbase'),
	databaseProbe: '/api/collections/users/records?perPage=1&fields=id&skipTotal=true',
	path: '/api/health',
	valid: (body) => JSON.parse(body).code === 200,
	command: '/bin/sh',
	args: [join(sharedPocketBaseRoot, 'pocketbase/serve-dev.sh')],
	cwd: sharedPocketBaseRoot
};

const defaultVite = {
	name: 'vite',
	entry: 'dev',
	ports: [5173],
	url: loopback + '5173',
	path: '/@vite/client',
	valid: (body) => body.includes('createHotContext'),
	page: '/',
	command: process.execPath,
	args: [
		join(root, 'node_modules/vite/bin/vite.js'),
		'dev',
		'--host',
		'127.0.0.1',
		'--port',
		'5173',
		'--strictPort'
	],
	cwd: root
};

const mailpit = {
	name: 'mailpit',
	ports: [8025, 1025],
	url: loopback + '8025',
	path: '/api/v1/messages',
	valid: (body) => Array.isArray(JSON.parse(body).messages),
	command: join(sharedPocketBaseRoot, 'pocketbase/mailpit'),
	executable: join(sharedPocketBaseRoot, 'pocketbase/mailpit'),
	args: ['--listen', '127.0.0.1:8025', '--smtp', '127.0.0.1:1025'],
	cwd: sharedPocketBaseRoot
};

export const services = [mailpit, sharedPocketbase, defaultVite];

function gitFor(cwd, ...args) {
	const env = { ...process.env, GIT_NO_LAZY_FETCH: '1' };
	// Resolve Git state from the target directory, even inside a Git hook.
	for (const key of [
		'GIT_DIR',
		'GIT_WORK_TREE',
		'GIT_COMMON_DIR',
		'GIT_INDEX_FILE',
		'GIT_NAMESPACE'
	]) {
		delete env[key];
	}
	return spawnSync('git', ['--no-optional-locks', ...args], { cwd, env, encoding: 'utf8' });
}

function compareMain(cwd, sha) {
	if (!sha) return 'unknown';
	const result = gitFor(
		cwd,
		'rev-list',
		'--left-right',
		'--count',
		sha + '...refs/remotes/origin/main'
	);
	if (result.status !== 0) return 'unknown';
	const counts = result.stdout.trim().match(/^(\d+)\s+(\d+)$/);
	if (!counts) return 'unknown';
	if (counts[1] !== '0') return counts[2] !== '0' ? 'diverged' : 'ahead';
	return counts[2] !== '0' ? 'behind' : 'current';
}

function checkWorktree(cwd, expectedBranch) {
	const top = gitFor(cwd, 'rev-parse', '--show-toplevel');
	const branch = gitFor(cwd, 'symbolic-ref', '--quiet', 'HEAD');
	const head = gitFor(cwd, 'rev-parse', '--verify', 'HEAD^{commit}');
	const commit = head.status === 0 ? head.stdout.trim() : undefined;
	const ref = branch.status === 0 ? branch.stdout.trim() : '';
	const actualBranch = ref.startsWith('refs/heads/') ? ref.slice('refs/heads/'.length) : undefined;
	try {
		if (
			top.status === 0 &&
			realpathSync(top.stdout.trim()) === realpathSync(cwd) &&
			head.status === 0 &&
			actualBranch &&
			(!expectedBranch || actualBranch === expectedBranch)
		) {
			return { cwd, branch: actualBranch, commit, expectedBranch, verified: true };
		}
	} catch {
		// Missing paths and Git failures are unverified.
	}
	return { cwd, branch: actualBranch, commit, expectedBranch, verified: false };
}

function assertWorktree(service) {
	const result = checkWorktree(service.cwd, service.branch);
	if (!result.verified) {
		throw new Error(
			service.name +
				' requires ' +
				(service.branch ?? 'an attached branch') +
				' in Git worktree ' +
				service.cwd +
				'; found ' +
				(result.branch ?? 'no verified branch') +
				'.'
		);
	}
	return result.commit;
}

function frontendService(target) {
	return {
		name: target.name,
		ports: [target.port],
		url: loopback + target.port,
		path: target.entry === 'dev' ? '/@vite/client' : '/',
		valid: (body) =>
			target.entry === 'dev'
				? body.includes('createHotContext')
				: /<title[^>]*>[^<]*(?:FliHub|FG Sports (?:&amp;|&) Media Group Inc\.)/.test(body),
		page: target.entry === 'dev' ? '/' : undefined,
		entry: target.entry,
		branch: target.branch,
		command: process.execPath,
		args: [
			join(target.cwd, 'node_modules/vite/bin/vite.js'),
			target.entry,
			'--host',
			'127.0.0.1',
			'--port',
			String(target.port),
			'--strictPort'
		],
		cwd: target.cwd,
		summary: target.summary
	};
}

function landingInputs(cwd) {
	const inputs = readdirSync(cwd).filter(
		(name) =>
			/^(src|static|package(-lock)?\.json|npm-shrinkwrap\.json|\.npmrc)$/.test(name) ||
			/^(\.env($|\.)|(vite|svelte|postcss|tailwind)\.config\.|(ts|js)config.*\.json$)/.test(name)
	);
	for (const name of [
		'pocketbase/pb_hooks/tee_time_zones.json',
		'pocketbase/pb_hooks/title_sponsor_pilot.json'
	]) {
		if (lstatSync(join(cwd, name), { throwIfNoEntry: false })) inputs.push(name);
	}
	return inputs;
}

export function assertLandingPreviewFreshness(cwd, outputRoot = cwd) {
	// SvelteKit's Vite preview imports these modules and serves the client output.
	const output = join(outputRoot, '.svelte-kit/output');
	const artifacts = ['server/index.js', 'server/manifest.js', 'client/_app/version.json'];
	const rebuild = ' Rebuild the Landing worktree manually with npm run build.';
	let oldestArtifact;
	try {
		oldestArtifact = Math.min(
			...artifacts.map((name) => {
				const file = join(output, name);
				if (realpathSync(file) !== resolve(file)) throw new Error('Linked preview output.');
				const info = statSync(file);
				if (!info.isFile() || !info.size) throw new Error('Invalid preview artifact.');
				return info.mtimeMs;
			})
		);
	} catch {
		throw new Error(
			'Landing Studio requires complete SvelteKit preview output in ' + cwd + '.' + rebuild
		);
	}

	function newestInput(path) {
		const info = lstatSync(path);
		if (info.isSymbolicLink()) {
			throw new Error('Cannot verify symlinked Landing build input ' + path + '.');
		}
		return info.isDirectory()
			? readdirSync(path).reduce(
					(latest, name) => Math.max(latest, newestInput(join(path, name))),
					info.mtimeMs
				)
			: info.mtimeMs;
	}

	const inputs = landingInputs(cwd);
	if (
		!inputs.includes('src') ||
		inputs.some((name) => newestInput(join(cwd, name)) > oldestArtifact)
	) {
		throw new Error('Landing Studio preview is stale in ' + cwd + '.' + rebuild);
	}
}

export function startupSummary(profile, report) {
	const lines = ['FLIHUB DEVELOPMENT ENVIRONMENT', `Profile: ${profile}`];
	const labels = {
		pocketbase: 'PocketBase',
		landing: 'Landing Studio',
		admin: 'Admin client',
		vite: 'Vite dev',
		mailpit: 'Mailpit'
	};
	for (const entry of report.services) {
		lines.push(
			`${labels[entry.service] ?? entry.service} ${entry.url} — ${entry.ready ? 'ready' : entry.state}` +
				(entry.ownership ? ` (${entry.ownership}, PID ${entry.pid})` : '')
		);
		if (entry.worktree) {
			const { cwd, branch, expectedBranch, verified, shortSha, originMain } = entry.worktree;
			lines.push(
				`  ${cwd} — ${branch ?? 'branch unavailable'} @ ${shortSha ?? 'unknown'} (${verified ? 'verified' : 'unverified'})` +
					(!verified && expectedBranch ? `; expected ${expectedBranch}` : '')
			);
			lines.push(`  Local origin/main: ${originMain} (informational)`);
		}
		if (entry.issue) lines.push('  ' + entry.issue);
		if (entry.ready && entry.preview) lines.push('  ' + entry.preview);
	}
	if (!report.services.some((entry) => entry.service === 'mailpit')) {
		lines.push('Mailpit — optional, not selected (unchecked)');
	}
	if (report.database) {
		const { path, device, inode } = report.database;
		lines.push(
			`Persistent database: ${path} — ${report.persistentDatabase}` +
				(inode === undefined ? '' : ` (device ${device}, inode ${inode})`)
		);
	}
	return lines.join('\n');
}

export function normalizeProfile(profile) {
	const normalized = String(profile ?? 'default')
		.trim()
		.toLowerCase();
	return normalized === '' ? 'default' : normalized;
}

export function parseProfileArgs(argv) {
	const parsed = { profile: 'default', worktree: undefined, mailpit: undefined };
	for (let index = 0; index < argv.length; index += 1) {
		const option = argv[index];
		if (option === '--profile' || option === '--worktree') {
			const value = argv[++index];
			if (!value || value.startsWith('--')) throw new Error('Missing value for ' + option);
			if (option === '--profile') parsed.profile = normalizeProfile(value);
			else parsed.worktree = value;
		} else if (option === '--mailpit') {
			const value = argv[index + 1];
			parsed.mailpit = value !== 'false';
			if (value === 'false' || value === 'true') index += 1;
		} else if (option === '--no-mailpit') {
			parsed.mailpit = false;
		} else {
			throw new Error('Unknown startup option: ' + option);
		}
	}
	if (
		parsed.profile !== 'default' &&
		parsed.profile !== 'both' &&
		!Object.hasOwn(frontendTargets, parsed.profile)
	) {
		throw new Error('Unsupported startup profile: ' + parsed.profile);
	}
	return parsed;
}

export function resolveServiceProfile(profile, options = {}) {
	const requested = normalizeProfile(profile);
	const includeMailpit = options.mailpit ?? requested === 'default';
	if (
		requested !== 'default' &&
		requested !== 'both' &&
		!Object.hasOwn(frontendTargets, requested)
	) {
		throw new Error('Unsupported startup profile: ' + profile);
	}
	const frontends =
		requested === 'default'
			? [defaultVite]
			: (requested === 'both'
					? [frontendTargets.landing, frontendTargets.admin]
					: [frontendTargets[requested]]
				).map(frontendService);
	if (options.worktree) {
		const worktree = resolve(options.worktree);
		const matches = frontends.some((service) => {
			if (resolve(service.cwd) === worktree) return true;
			try {
				return realpathSync(service.cwd) === realpathSync(worktree);
			} catch {
				return false;
			}
		});
		if (!matches)
			throw new Error(
				'Profile ' +
					requested +
					' requires worktree ' +
					frontends.map((service) => service.cwd).join(' or ') +
					'; received ' +
					options.worktree
			);
	}
	return {
		profile: requested,
		mailpit: includeMailpit,
		worktree: frontends.length === 1 ? frontends[0].cwd : undefined,
		definitions: [...(includeMailpit ? [mailpit] : []), sharedPocketbase, ...frontends]
	};
}

function managerConfigurationPath() {
	return join(homedir(), '.flihub-dev-guardrail', 'executive-studio.env');
}

function normalizeExecutivePlanningIds(raw) {
	if (!raw) {
		throw new Error(
			'Missing Executive Studio authorization IDs in ~/.flihub-dev-guardrail/executive-studio.env. Add FLIHUB_PLANNING_IDS=<id>,<id> with the operator-approved executive grants, then retry.'
		);
	}
	const ids = raw.split(',').map((value) => value.trim());
	if (
		ids.some((id) => !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) ||
		new Set(ids).size !== ids.length
	) {
		throw new Error(
			'Malformed or duplicate Executive Studio authorization IDs in ~/.flihub-dev-guardrail/executive-studio.env. Use a unique comma-separated list of plain account IDs only.'
		);
	}
	return ids.join(',');
}

const executiveConfigurationValues = {
	POCKETBASE_URL: 'http://127.0.0.1:8090',
	FLIHUB_PLANNING_DEVELOPMENT: 'true',
	FLIHUB_PLANNING_ENABLED: 'true',
	FLIHUB_PLANNING_STORAGE: 'pocketbase',
	FLIHUB_PLANNING_JEV_MODE: 'offline'
};
const executiveConfigurationKeys = new Set([
	...Object.keys(executiveConfigurationValues),
	'FLIHUB_PLANNING_IDS'
]);

export function loadExecutiveStudioConfiguration(
	path = managerConfigurationPath(),
	inherited = process.env
) {
	let info;
	try {
		info = lstatSync(path);
	} catch (error) {
		if (error.code === 'ENOENT') {
			throw new Error(
				'Executive Studio authorization is missing. Create ~/.flihub-dev-guardrail/executive-studio.env with the operator-approved FLIHUB_PLANNING_* values and retry.',
				{ cause: error }
			);
		}
		throw new Error(
			'Executive Studio authorization file cannot be accessed. Check its operator ownership and permissions.',
			{ cause: error }
		);
	}
	if (!info.isFile()) {
		throw new Error(
			'Executive Studio authorization must be a regular file at ~/.flihub-dev-guardrail/executive-studio.env.'
		);
	}
	if (uid === undefined || info.uid !== uid) {
		throw new Error(
			'Executive Studio authorization file is not owned by the current operator. Fix the file ownership before startup.'
		);
	}
	if ((info.mode & 0o777) !== 0o600) {
		throw new Error(
			'Executive Studio authorization file must remain mode 0600 at ~/.flihub-dev-guardrail/executive-studio.env for trusted local operator configuration.'
		);
	}
	let contents;
	try {
		contents = readFileSync(path, 'utf8');
	} catch (error) {
		throw new Error(
			'Executive Studio authorization file cannot be read. Check its operator ownership and permissions.',
			{ cause: error }
		);
	}
	const env = {};
	for (const line of contents.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;
		const index = line.indexOf('=');
		if (index === -1) {
			throw new Error(
				'Malformed Executive Studio authorization entry in ~/.flihub-dev-guardrail/executive-studio.env.'
			);
		}
		const key = line.slice(0, index).trim();
		const value = line.slice(index + 1).trim();
		if (!key || !value || !executiveConfigurationKeys.has(key)) {
			throw new Error(
				'Unexpected or empty Executive Studio authorization key or value in ~/.flihub-dev-guardrail/executive-studio.env.'
			);
		}
		if (Object.hasOwn(env, key)) {
			throw new Error(
				'Duplicate Executive Studio authorization key in ~/.flihub-dev-guardrail/executive-studio.env.'
			);
		}
		env[key] = value;
	}
	for (const [key, expected] of Object.entries(executiveConfigurationValues)) {
		if (env[key] !== expected) {
			throw new Error(
				'Executive Studio authorization config is missing or invalid for ' +
					key +
					'. Check the local PocketBase URL and offline configuration.'
			);
		}
	}
	if (!env.FLIHUB_PLANNING_IDS) {
		throw new Error(
			'Executive Studio authorization config is missing FLIHUB_PLANNING_IDS. Set the approved executive grants in ~/.flihub-dev-guardrail/executive-studio.env.'
		);
	}
	env.FLIHUB_PLANNING_IDS = normalizeExecutivePlanningIds(env.FLIHUB_PLANNING_IDS);
	for (const key of executiveConfigurationKeys) {
		if (inherited[key] !== undefined && inherited[key] !== env[key]) {
			throw new Error(
				'An inherited ' +
					key +
					' conflicts with the private Executive Studio authorization config. Remove the inherited value and use the private config instead.'
			);
		}
	}
	return env;
}

function privateDirectory(path, create) {
	if (create)
		try {
			mkdirSync(path, { mode: 0o700 });
		} catch (error) {
			if (error.code !== 'EEXIST') throw error;
		}
	const info = lstatSync(path, { throwIfNoEntry: false });
	if (!info) return false;
	if (
		uid === undefined ||
		!info.isDirectory() ||
		info.uid !== uid ||
		(info.mode & 0o777) !== 0o700
	) {
		throw new Error('Development state directory must be operator-owned with mode 0700.');
	}
	return true;
}

const boot = () => readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
function activeCodespacePreview(port) {
	const { CODESPACE_NAME: codespaceName, GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: domain } =
		process.env;
	if (!codespaceName || !domain) return undefined;
	return `https://${codespaceName}-${port}.${domain}`;
}
function identify(pid) {
	if (!Number.isSafeInteger(pid) || pid < 2) return;
	try {
		const stat = readFileSync('/proc/' + pid + '/stat', 'utf8');
		const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
		if (fields[0] !== 'Z') return { pid, start: fields[19], boot: boot() };
	} catch {
		/* It exited. */
	}
}

function sameProcess(record) {
	const current = identify(record?.pid);
	return Boolean(current && current.start === record.start && current.boot === record.boot);
}

function processEnv(pid) {
	return readFileSync('/proc/' + pid + '/environ', 'utf8').split('\0');
}

function isManagerLaunch(record) {
	if (!record?.launchToken || !sameProcess(record)) return false;
	try {
		return processEnv(record.pid).includes(launchTokenKey + '=' + record.launchToken);
	} catch {
		return false;
	}
}

function isManaged(record, service) {
	return (
		record?.scope === (service.entry ? resolve(service.cwd) : service.name) &&
		isManagerLaunch(record)
	);
}

function listeningSockets() {
	return ['/proc/net/tcp', '/proc/net/tcp6'].flatMap((file) =>
		readFileSync(file, 'utf8')
			.trim()
			.split('\n')
			.slice(1)
			.flatMap((line) => {
				const fields = line.trim().split(/\s+/);
				if (fields[3] !== '0A') return [];
				return [{ port: parseInt(fields[1].split(':')[1], 16), inode: fields[9] }];
			})
	);
}

function descriptors(pid) {
	const directory = '/proc/' + pid + '/fd';
	return readdirSync(directory).flatMap((name) => {
		const path = join(directory, name);
		try {
			return [{ path, target: readlinkSync(path) }];
		} catch {
			return [];
		}
	});
}

function listener(service) {
	const sockets = listeningSockets();
	const bindings = service.ports.map((port) => sockets.filter((socket) => socket.port === port));
	if (bindings.every((matches) => matches.length === 0)) return { occupied: false };
	// Refuse ambiguous bindings, including wildcard and IPv6 competitors.
	if (bindings.some((matches) => matches.length !== 1)) return { occupied: true };
	const endpoints = bindings.map(([socket]) => 'socket:[' + socket.inode + ']');
	let identity;
	for (const entry of readdirSync('/proc')) {
		if (!/^\d+$/.test(entry)) continue;
		const process = identify(Number(entry));
		if (!process) continue;
		try {
			const targets = descriptors(process.pid).map(({ target }) => target);
			if (!endpoints.some((endpoint) => targets.includes(endpoint))) continue;
			if (identity || !endpoints.every((endpoint) => targets.includes(endpoint))) {
				return { occupied: true };
			}
			identity = process;
		} catch {
			// An exiting or inaccessible process cannot establish identity.
		}
	}
	return { occupied: true, identity, endpoints };
}

function databaseIdentity(record, path) {
	const expected = realpathSync(path);
	const info = statSync(expected);
	if (!info.isFile()) return;
	for (const fd of descriptors(record.pid)) {
		if (fd.target !== expected) continue;
		try {
			const actual = statSync(fd.path);
			if (actual.dev === info.dev && actual.ino === info.ino) {
				return { path: expected, device: info.dev, inode: info.ino };
			}
		} catch {
			// The descriptor may have closed since it was listed.
		}
	}
}

function databaseInUse(path) {
	if (!lstatSync(path, { throwIfNoEntry: false })) return false;
	return readdirSync('/proc').some((entry) => {
		if (!/^\d+$/.test(entry)) return false;
		const identity = identify(Number(entry));
		if (!identity) return false;
		try {
			return databaseIdentity(identity, path) && sameProcess(identity);
		} catch (error) {
			if (['ENOENT', 'ESRCH', 'EACCES', 'EPERM'].includes(error.code)) return false;
			throw error;
		}
	});
}

function validateListener(service, record) {
	if (
		service.executable &&
		realpathSync('/proc/' + record.pid + '/exe') !== realpathSync(service.executable)
	) {
		throw new Error('Listener does not run the expected service executable.');
	}
	if (!service.entry) return;
	const proc = '/proc/' + record.pid;
	const cwd = realpathSync(proc + '/cwd');
	if (cwd !== realpathSync(service.cwd)) throw new Error('Listener is in a different worktree.');
	const [, script, mode, ...flags] = readFileSync(proc + '/cmdline', 'utf8')
		.split('\0')
		.slice(0, -1);
	const allowed = /^(--host(?:=[\w.:]+)?|--port(?:=\d+)?|--strictPort|[\w.:]+)$/;
	// Permit only the launch mode and network flags. A positional root or a
	// config/mode override could serve a different app from the same cwd.
	let validFlags = true;
	for (let index = 0; index < flags.length; index += 1) {
		const flag = flags[index];
		if (!flag.startsWith('--') || !allowed.test(flag)) validFlags = false;
		if (
			flag === '--port' ||
			(flag === '--host' && flags[index + 1] && !flags[index + 1].startsWith('--'))
		) {
			if (!allowed.test(flags[++index]) || flags[index].startsWith('--')) validFlags = false;
		}
	}
	if (
		!['node', 'nodejs'].includes(basename(realpathSync(proc + '/exe'))) ||
		!script ||
		realpathSync(resolve(cwd, script)) !== realpathSync(service.args[0]) ||
		(mode !== service.entry && !(service.entry === 'dev' && mode === undefined)) ||
		!validFlags
	)
		throw new Error('Listener does not run the expected Vite command.');
	const settings = processEnv(record.pid).filter((entry) => entry.startsWith('POCKETBASE_URL='));
	if (settings.length !== 1 || settings[0] !== 'POCKETBASE_URL=' + pocketbaseUrl) {
		throw new Error('Listener does not use the shared PocketBase URL.');
	}
}

async function inspect(service, metadata) {
	const worktree = service.entry ? checkWorktree(service.cwd, service.branch) : undefined;
	const entry = {
		service: service.name,
		url: service.url,
		ready: false,
		owned: false,
		validated: false,
		state: 'unverified',
		worktree,
		preview: activeCodespacePreview(service.ports[0])
	};
	try {
		const { occupied, identity, endpoints } = listener(service);
		entry.state = occupied ? 'unverified listener' : 'inactive';
		if (identity) {
			entry.pid = identity.pid;
			const managed =
				isManagerLaunch(metadata) &&
				metadata.pid === identity.pid &&
				metadata.start === identity.start &&
				metadata.boot === identity.boot;
			entry.owned = managed && isManaged(metadata, service);
			entry.ownership = managed ? 'managed' : 'external';
		}
		if (worktree && !worktree.verified)
			throw new Error('Expected Git worktree or branch could not be verified.');
		if (service.entry === 'preview') assertLandingPreviewFreshness(service.cwd);
		if (!occupied) {
			if (service.database && databaseInUse(service.database)) {
				throw new Error('The canonical database is already open without the expected listener.');
			}
			return entry;
		}
		if (!identity) throw new Error('Listener ownership could not be established.');
		validateListener(service, identity);
		if (!(await health(service))) throw new Error('HTTP or service health check failed.');
		if (
			service.database &&
			!databaseIdentity(identity, service.database) &&
			service.databaseProbe
		) {
			// PocketBase can close idle SQLite connections. Wake the authorized
			// listener's read pool with an unauthenticated GET and discard the body.
			const response = await fetch(service.url + service.databaseProbe, {
				signal: AbortSignal.timeout(2000),
				redirect: 'error'
			});
			await response.body?.cancel();
		}
		const current = listener(service);
		if (
			!sameProcess(identity) ||
			current.identity?.pid !== identity.pid ||
			current.identity?.start !== identity.start ||
			current.endpoints?.join() !== endpoints.join()
		) {
			throw new Error('Listener identity changed during health checks.');
		}
		validateListener(service, identity);
		if (service.database) {
			entry.database = databaseIdentity(identity, service.database);
			if (!entry.database)
				throw new Error('Listener does not hold the canonical database descriptor.');
		}
		entry.ready = entry.validated = true;
		entry.state = 'ready';
	} catch (error) {
		entry.issue = error.message;
	}
	return entry;
}

function records(directory) {
	if (!privateDirectory(directory, false)) return {};
	try {
		const record = JSON.parse(readFileSync(join(directory, 'services.json'), 'utf8'));
		if (!record || Array.isArray(record) || typeof record !== 'object')
			throw new Error('Invalid service records.');
		return record;
	} catch (error) {
		if (error.code === 'ENOENT') return {};
		throw error;
	}
}

function persist(directory, record) {
	const temporary = join(directory, 'services.new');
	writeFileSync(temporary, JSON.stringify(record), { mode: 0o600 });
	renameSync(temporary, join(directory, 'services.json'));
}

function connected(port) {
	return new Promise((resolve) => {
		const socket = createConnection({ host: '127.0.0.1', port });
		const finish = (result) => {
			socket.destroy();
			resolve(result);
		};
		socket.once('connect', () => finish(true));
		socket.once('error', () => finish(false));
		socket.setTimeout(500, () => finish(false));
	});
}

function appShellLooksHealthy(body) {
	return /<title[^>]*>[^<]*(?:FliHub|FG Sports (?:&amp;|&) Media Group Inc\.)/.test(body);
}

async function health(service) {
	try {
		const response = await fetch(service.url + service.path, {
			signal: AbortSignal.timeout(1000),
			redirect: 'error'
		});
		const primary = await response.text();
		if (!response.ok || !service.valid(primary)) return false;
		if (service.page) {
			const app = await fetch(service.url + service.page, {
				signal: AbortSignal.timeout(15000),
				redirect: 'error'
			});
			const html = await app.text();
			const protectedShell = [401, 403].includes(app.status);
			if ((!app.ok && (!protectedShell || !service.entry)) || !appShellLooksHealthy(html)) {
				return false;
			}
		}
		return service.ports.length === 1 || (await connected(service.ports[1]));
	} catch {
		return false;
	}
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function status(directory = runtime, definitions = services) {
	const metadata = records(directory);
	const local = await Promise.all(
		definitions.map((service) => inspect(service, metadata[service.name]))
	);
	for (const { worktree } of local) {
		if (!worktree) continue;
		worktree.shortSha = worktree.commit?.slice(0, 8);
		worktree.originMain = compareMain(worktree.cwd, worktree.commit);
	}
	const codex = (process.env.PATH ?? '').split(':').some((path) => {
		try {
			accessSync(join(path, 'codex'), constants.X_OK);
			return true;
		} catch {
			return false;
		}
	});
	const tree = gitFor(root, 'status', '--porcelain');
	const pocketbase = definitions.find((service) => service.database);
	const database = local.find((entry) => entry.database)?.database;
	return {
		services: local,
		codespacesApp: activeCodespacePreview(5173),
		codespacesLanding: activeCodespacePreview(4174),
		codespacesAdmin: activeCodespacePreview(5174),
		branch: gitFor(root, 'branch', '--show-current').stdout?.trim(),
		workingTree:
			tree.status !== 0 ? 'unavailable' : tree.stdout?.trim() ? 'changes present' : 'clean',
		codex: codex ? 'available on PATH' : 'unavailable',
		jevKeyPresent: Boolean(process.env.TYPESAFE_API_KEY),
		intelligencePolicy:
			'Explicit objective and authorization required. Service commands never run workflows.',
		workflowStorage: workflowSummary(process.env.FLIHUB_GUARDRAIL_AUDIT_DIR ?? home),
		persistentDatabase: pocketbase ? (database ? 'Verified' : 'Unverified') : 'Not applicable',
		database: pocketbase ? (database ?? { path: pocketbase.database }) : undefined,
		worktreeVerified: local.every((entry) => entry.worktree?.verified ?? true)
	};
}

function preflight(definitions) {
	for (const service of definitions) {
		if (service.entry) assertWorktree(service);
		if (service.entry === 'preview') assertLandingPreviewFreshness(service.cwd);
	}
}

export function serviceEnvironment(service) {
	const env = { ...process.env };
	delete env.TYPESAFE_API_KEY;
	delete env[launchTokenKey];
	for (const key of Object.keys(env)) {
		if (key.startsWith('FLIHUB_PLANNING_')) delete env[key];
	}
	if (service.name !== 'pocketbase' && service.name !== 'mailpit') {
		env.POCKETBASE_URL = pocketbaseUrl;
	}
	if (service.name === 'executive-studio') {
		Object.assign(env, loadExecutiveStudioConfiguration());
	}
	return env;
}

export async function start(directory = runtime, definitions = services, readinessMs = 45_000) {
	if (definitions.some((service) => service.name === 'executive-studio')) {
		loadExecutiveStudioConfiguration();
	}
	preflight(definitions);
	const metadata = records(directory);
	const existing = await Promise.all(
		definitions.map((service) => inspect(service, metadata[service.name]))
	);
	for (const [index, service] of definitions.entries()) {
		const entry = existing[index];
		if (entry.ready) continue;
		if (entry.issue || entry.state !== 'inactive') {
			throw new Error(service.name + ' cannot be reused: ' + (entry.issue ?? entry.state));
		}
		if (isManaged(metadata[service.name], service)) {
			throw new Error(service.name + ' is managed but unhealthy. Inspect its log or stop it.');
		}
	}
	privateDirectory(directory, true);
	for (const [index, service] of definitions.entries()) {
		if (existing[index].ready) continue;
		if (listener(service).occupied) throw new Error(service.name + ' port became occupied.');
		if (service.database && databaseInUse(service.database)) {
			throw new Error(service.name + ' database is already in use.');
		}
		const logPath = join(directory, service.name + '.log');
		const log = openSync(logPath, 'a', 0o600);
		const launchToken = randomUUID();
		const env = serviceEnvironment(service);
		env[launchTokenKey] = launchToken;

		let child;
		try {
			child = spawn(service.command, service.args, {
				cwd: service.cwd ?? root,
				env,
				detached: true,
				stdio: ['ignore', log, log]
			});
		} finally {
			closeSync(log);
		}
		const launched = await new Promise((resolve) => {
			child.once('spawn', () => resolve(true));
			child.once('error', () => resolve(false));
		});
		const identity = launched && identify(child.pid);
		const record = identity && {
			...identity,
			launchToken,
			scope: service.entry ? resolve(service.cwd) : service.name
		};
		if (record) {
			metadata[service.name] = record;
			persist(directory, metadata);
		}
		child.unref();
		const deadline = Date.now() + readinessMs;
		let ready = false;
		while (sameProcess(record) && Date.now() < deadline) {
			const entry = await inspect(service, record);
			if (entry.ready && entry.owned) {
				ready = true;
				break;
			}
			await delay(150);
		}
		if (!ready) throw new Error(service.name + ' failed readiness. See ' + logPath);
	}
}

export async function verify(directory = runtime, definitions = services) {
	const report = await status(directory, definitions);
	const failed = report.services.filter((service) => !service.ready);
	if (failed.length) {
		throw new Error(
			'Development verification failed: ' +
				failed.map((entry) => entry.service + ' — ' + (entry.issue ?? entry.state)).join('; ')
		);
	}
	return report;
}

const terminate = `
import os, signal, sys
pid, start, boot = sys.argv[1:]
try:
    fd = os.pidfd_open(int(pid))
    with open('/proc/'+pid+'/stat') as f:
        fields = f.read().rsplit(')',1)[1].split()
    with open('/proc/sys/kernel/random/boot_id') as f:
        matches = f.read().strip() == boot
    with open('/proc/'+pid+'/environ', 'rb') as f:
        launched = b'FLIHUB_DEV_LAUNCH_TOKEN=' + sys.stdin.buffer.read() in f.read().split(b'\\0')
    if matches and fields[19] == start and launched:
        signal.pidfd_send_signal(fd, signal.SIGTERM)
except (ProcessLookupError, FileNotFoundError):
    pass
`;

export async function stop(
	directory = runtime,
	definitions = services,
	dependentPorts = frontendPorts
) {
	const metadata = records(directory);
	const named = definitions.some(
		(service) => service.name === 'landing' || service.name === 'admin'
	);
	const shared = definitions.find((service) => service.name === 'pocketbase');
	const candidates = definitions.filter((service) => service !== shared).reverse();
	if (shared && !named) candidates.push(shared);

	const stopped = [];
	for (const service of candidates) {
		const record = metadata[service.name];
		if (!isManaged(record, service)) continue;
		// Check after stopping the selected frontend. An unknown listener on
		// any frontend port is treated as a possible dependency.
		if (
			service === shared &&
			(listeningSockets().some(({ port }) => dependentPorts.includes(port)) ||
				['vite', 'landing', 'admin'].some((name) => isManagerLaunch(metadata[name])))
		)
			continue;
		let sockets = new Set();
		try {
			sockets = new Set(descriptors(record.pid).map(({ target }) => target));
		} catch (error) {
			if (sameProcess(record)) throw error;
		}
		const result = spawnSync(
			'python3',
			['-c', terminate, String(record.pid), record.start, record.boot],
			{ input: record.launchToken }
		);
		if (result.status !== 0) throw new Error(service.name + ' could not be signalled safely.');
		const end = Date.now() + 8000;
		while (sameProcess(record) && Date.now() < end) await delay(100);
		if (sameProcess(record)) throw new Error(service.name + ' did not stop after SIGTERM.');
		// The TCP table can still show the exited process's socket while the
		// kernel releases it. Wait for that inode, without touching a new listener.
		const socketDeadline = Date.now() + 2000;
		while (
			listeningSockets().some(
				({ port, inode }) => service.ports.includes(port) && sockets.has('socket:[' + inode + ']')
			)
		) {
			if (Date.now() >= socketDeadline) {
				throw new Error(service.name + ' listener did not clear after SIGTERM.');
			}
			await delay(100);
		}
		delete metadata[service.name];
		persist(directory, metadata);
		stopped.push(service);
	}
	return stopped;
}

export async function restart(
	directory = runtime,
	definitions = services,
	dependentPorts = frontendPorts
) {
	preflight(definitions);
	const stopped = await stop(directory, definitions, dependentPorts);
	for (const service of stopped) {
		if (listener(service).occupied) {
			throw new Error(service.name + ' still has an active listener. Restart stopped safely.');
		}
	}
	await start(directory, definitions);
	return verify(directory, definitions);
}

// A stale build is a reason to refresh, never a reason to relax ownership checks.
function landingOwner(directory, service) {
	const record = records(directory).landing;
	const { occupied, identity } = listener(service);
	if (!occupied && !sameProcess(record)) return undefined;
	if (!identity || record?.pid !== identity.pid || !isManaged(record, service)) {
		throw new Error('Landing Studio is external or ownership is uncertain. No refresh authorized.');
	}
	validateListener(service, identity);
	return record.launchToken;
}

// Check the live inputs before and after staging, including uncommitted changes
// made while the compiler runs. Do not copy other worktrees or service data.
function landingSnapshot(cwd) {
	const digest = createHash('sha256');
	function visit(path) {
		const info = lstatSync(path, { bigint: true });
		if (!info.isDirectory() && !info.isFile())
			throw new Error('Unsupported Landing build input: ' + path);
		digest.update(
			JSON.stringify([path, String(info.ino), String(info.ctimeNs), String(info.mtimeNs)])
		);
		if (info.isDirectory()) for (const name of readdirSync(path)) visit(join(path, name));
	}
	const inputs = landingInputs(cwd);
	if (!inputs.includes('src') || !inputs.includes('package.json'))
		throw new Error('Missing Landing build inputs.');
	for (const name of inputs) visit(join(cwd, name));
	return { inputs, hash: digest.digest('hex') };
}

async function refreshLanding(directory, service) {
	const { cwd } = service;
	const commit = assertWorktree(service);
	if (realpathSync(cwd) !== cwd) throw new Error('Expected the designated Landing worktree.');
	const owner = landingOwner(directory, service);
	const snapshot = landingSnapshot(cwd);
	const kit = join(cwd, '.svelte-kit');
	mkdirSync(kit, { recursive: true });
	if (!lstatSync(kit).isDirectory()) throw new Error('Unsafe Landing output directory.');
	const output = join(kit, 'output');
	const previous = lstatSync(output, { throwIfNoEntry: false });
	if (previous && !previous.isDirectory()) throw new Error('Unsafe Landing preview output.');
	const temporary = mkdtempSync(join(kit, 'refresh-'));
	const stage = join(temporary, 'build');
	const backup = join(temporary, 'previous');
	let retain = false;
	try {
		mkdirSync(stage, { mode: 0o700 });
		for (const name of snapshot.inputs) {
			mkdirSync(join(stage, name, '..'), { recursive: true });
			cpSync(join(cwd, name), join(stage, name), { recursive: true });
		}
		symlinkSync(join(cwd, 'node_modules'), join(stage, 'node_modules'), 'dir');
		const build = spawnSync('npm', ['run', 'build'], {
			cwd: stage,
			env: serviceEnvironment(service),
			stdio: 'inherit'
		});
		if (build.status !== 0)
			throw new Error('Landing build failed. Preview and current output left untouched.');
		assertLandingPreviewFreshness(cwd, stage);
		if (assertWorktree(service) !== commit || landingSnapshot(cwd).hash !== snapshot.hash)
			throw new Error('Landing inputs changed during build. Refresh cancelled.');
		const current = lstatSync(output, { throwIfNoEntry: false });
		if (
			realpathSync(kit) !== kit ||
			current?.ino !== previous?.ino ||
			current?.dev !== previous?.dev
		)
			throw new Error('Landing output directory changed during build.');
		if (landingOwner(directory, service) !== owner)
			throw new Error('Landing ownership changed during build.');
		if (owner && !(await stop(directory, [service])).includes(service))
			throw new Error('Landing ownership could not be confirmed at shutdown.');
		if (listener(service).occupied)
			throw new Error('Landing port became occupied. Refresh stopped safely.');

		if (previous) {
			renameSync(output, backup);
			retain = true;
		}
		try {
			renameSync(join(stage, '.svelte-kit/output'), output);
			await start(directory, [service]);
			const report = await verify(directory, [service]);
			if (!report.services[0].owned) throw new Error('Replacement preview is not manager-owned.');
			retain = false;
			return report;
		} catch (error) {
			if (retain)
				throw new Error(
					error.message + ' Previous output retained for manual recovery at ' + backup,
					{ cause: error }
				);
			throw error;
		}
	} finally {
		// Never retain the input copy (which may include local environment files).
		rmSync(retain ? stage : temporary, { recursive: true, force: true });
	}
}

function render(profile, report) {
	const summary = startupSummary(profile, report);
	// Preserve the legacy JSON status shape, while named profiles show the
	// same checks as human-readable output with standalone preview links.
	console.log(
		profile === 'default' ? JSON.stringify({ ...report, profile, summary }, null, 2) : summary
	);
}

export async function runServiceAction(argv) {
	const [action, ...flags] = argv;
	const settings = parseProfileArgs(flags);
	const { definitions, profile } = resolveServiceProfile(settings.profile, settings);
	let report;
	if (action === 'refresh') {
		if (
			profile !== 'landing' ||
			settings.mailpit !== undefined ||
			flags.filter((flag) => flag === '--profile').length !== 1 ||
			flags.filter((flag) => flag === '--worktree').length > 1
		)
			throw new Error(
				'Refresh requires --profile landing and only accepts an optional --worktree assertion.'
			);
		report = await refreshLanding(
			runtime,
			definitions.find((service) => service.name === 'landing')
		);
	} else if (action === 'verify') {
		report = await verify(runtime, definitions);
	} else if (action === 'restart') {
		report = await restart(runtime, definitions);
	} else {
		if (action === 'start') await start(runtime, definitions);
		if (action === 'stop') await stop(runtime, definitions);
		report = await status(runtime, definitions);
	}
	render(profile, report);
}

if (import.meta.main) {
	try {
		const argv = process.argv.slice(2);
		const [action, ...flags] = argv;
		if (!['start', 'status', 'stop', 'restart', 'refresh', 'verify'].includes(action)) {
			throw new Error('Expected start, status, stop, restart, refresh or verify.');
		}
		parseProfileArgs(flags);
		if (action === 'status' || action === 'verify') {
			await runServiceAction(argv);
		} else {
			privateDirectory(serviceState, true);
			privateDirectory(runtime, true);
			// flock execs the child with the lock held. No user-supplied flag
			// can skip acquisition, and the original argument vector is unchanged.
			const result = spawnSync(
				'flock',
				[
					'--no-fork',
					'-n',
					'-E',
					'75',
					join(runtime, 'lock'),
					process.execPath,
					'--input-type=module',
					'-e',
					'try { await (await import(process.argv[1])).runServiceAction(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }',
					'--',
					import.meta.url,
					...argv
				],
				{ stdio: 'inherit' }
			);
			if (result.status === 75)
				throw new Error('A managed service operation is already in progress.');
			if (result.error) throw result.error;
			process.exitCode = result.status ?? 1;
		}
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
