import { persistent, loadPersistent, savePersistent } from './repository.ts';
import { error, isHttpError } from '@sveltejs/kit';
import { hasStudioRole, getExecutiveAccessMode } from '../executive-access.ts';

export function isHostedPreview(platform: Readonly<App.Platform> | undefined) {
	const deploy = platform?.context?.deploy;
	return deploy?.context === 'deploy-preview' && deploy.published === false;
}

export async function executive(
	locals: App.Locals,
	dev: boolean,
	env: NodeJS.ProcessEnv,
	preview = false
) {
	if (
		env.FLIHUB_PLANNING_ENABLED !== 'true' ||
		(!dev &&
			(!preview ||
				env.FLIHUB_STUDIO_HOSTED_ENABLED !== 'true' ||
				env.FLIHUB_EXECUTIVE_MODE !== 'roles' ||
				env.FLIHUB_PLANNING_STORAGE !== 'pocketbase' ||
				env.FLIHUB_PLANNING_JEV_MODE !== 'offline'))
	)
		error(404);
	const mode = getExecutiveAccessMode(env);
	if (mode === 'roles') {
		if (!(await hasStudioRole(locals))) error(403);
		const user = locals.user;
		if (!locals.sessionVerified || !user?.id || user.verified !== true) error(401);
		return String(user.name || 'Executive').slice(0, 60) + ' · ' + user.id;
	}
	const user = locals.user;
	if (!locals.sessionVerified || !user?.id || user.verified !== true) error(401);
	const ids =
		env.FLIHUB_PLANNING_IDS?.split(',')
			.map((id) => id.trim())
			.filter(Boolean) ?? [];
	if (ids.length > 2 || !ids.includes(user.id)) error(403);
	return String(user.name || 'Executive').slice(0, 60) + ' · ' + user.id;
}

export async function canAccessStudio(
	locals: App.Locals,
	dev: boolean,
	env: NodeJS.ProcessEnv,
	preview = false
) {
	try {
		await executive(locals, dev, env, preview);
		return true;
	} catch (cause) {
		if (isHttpError(cause)) return false;
		throw cause;
	}
}

const areas = [
	[
		'league-operations',
		'League operations',
		'Coordinate the disc golf season',
		'Connect teams to a league schedule.',
		'Check season membership before publishing fixtures.',
		['leagues-seasons', 'teams'],
		'Disc golf season rules',
		'Disc golf scoring'
	],
	[
		'professional-athletes',
		'Professional athletes',
		'Represent the athlete support network',
		'Link professional athletes to managers and caddies.',
		'Define visibility for each relationship.',
		['athletes'],
		'Managers and caddies',
		'Professional status verification'
	],
	[
		'teams',
		'Teams',
		'Plan team participation',
		'Coordinate rosters across league events.',
		'Validate roster eligibility for each event.',
		['teams'],
		'Team participation agreements',
		'Cross-event eligibility'
	],
	[
		'events-tournaments',
		'Events & tournaments',
		'Publish a tournament calendar',
		'Show event dates and tournament formats.',
		'Distinguish provisional and official results.',
		['events'],
		'Tournament prizes and awards',
		'Disc golf tournament formats'
	],
	[
		'sponsorships',
		'Sponsorships',
		'Organize sponsor inventory',
		'Track league, team and hole sponsorships separately.',
		'Identify the property covered by each agreement.',
		['sponsorships'],
		'League, team and hole packages',
		'Placement availability'
	],
	[
		'ticketing',
		'Ticketing',
		'Plan spectator admission',
		'Define admission options for each event.',
		'Separate spectators from registered athletes.',
		[],
		'Ticketing and admission',
		'Ticket validation'
	],
	[
		'merchandise',
		'Merchandise',
		'Connect teams to commerce',
		'Feature FLI Golf Apparel collections for each team.',
		'Map products to team storefronts.',
		[],
		'Merchandise and commerce',
		'Inventory integration'
	],
	[
		'fan-engagement',
		'Fan engagement',
		'Grow the league audience',
		'Plan marketing around published events.',
		'Respect communication preferences for campaigns.',
		['events'],
		'Marketing and fan engagement',
		'Campaign analytics'
	],
	[
		'fantasy',
		'Fantasy',
		'Connect fans to official results',
		'Keep Fantasy rewards separate from tournament prizes and athlete pay.',
		'Use only confirmed results for Fantasy standings.',
		['fantasy'],
		'Fantasy rewards',
		'Disc golf Fantasy eligibility'
	],
	[
		'athlete-contracts',
		'Athlete contracts',
		'Document professional compensation',
		'Keep contractual athlete pay independent of tournament awards and Fantasy rewards.',
		'Record contract versions separately from competition results.',
		['athletes'],
		'Athlete contracts and compensation',
		'Contract approval workflow'
	],
	[
		'team-payments',
		'Team payments',
		'Review compensation distribution',
		'Identify team payment obligations without assuming distribution rules.',
		'Review leagueDiagram before specifying payment flows.',
		['teams'],
		'Team payments and compensation distribution',
		'Distribution rules'
	],
	[
		'accounting',
		'Accounting',
		'Reconcile commercial activity',
		'Distinguish contract pay, tournament awards and Fantasy rewards.',
		'Trace each reconciliation item to its source record.',
		[],
		'Accounting and financial reconciliation',
		'Ledger integration'
	]
] as const;

type Entry = {
	actor: string;
	at: string;
	detail: string;
	tone?: 'blue' | 'green' | 'neutral' | 'lavender';
};
export function createStudio() {
	const plans = areas.map(
		([areaKey, title, objective, business, technical, catalog, planned, unverified], id) => ({
			id,
			areaKey,
			title,
			catalog,
			planned,
			unverified,
			objective: String(objective),
			business: String(business),
			technical: String(technical),
			priority: id === 0 ? 'High' : 'Medium',
			version: crypto.randomUUID(),
			comments: [] as Entry[],
			history: [] as Entry[]
		})
	);
	function update(actor: string, input: unknown) {
		const { data, plan, editing, fields } = operation(input, plans);
		if (plan.version !== data.version)
			error(409, 'This plan changed. Copy your draft and refresh before trying again.');
		function read(key: string, max: number) {
			const value = data[key];
			if (typeof value !== 'string' || !value.trim() || value.length > max)
				error(400, 'Check required fields and length limits.');
			return value.trim();
		}
		const at = new Date().toISOString();
		let detail = 'Added a comment';
		if (editing) {
			const next = {
				objective: read('objective', 180),
				business: read('business', 1200),
				technical: read('technical', 1200),
				priority: read('priority', 10)
			};
			if (!['High', 'Medium', 'Low'].includes(next.priority)) error(400);
			detail = fields
				.filter((k) => next[k] !== plan[k])
				.map((k) => k + ' · ' + plan[k] + ' → ' + next[k])
				.join('\n');
			if (!detail) error(400, 'No changes to save.');
			Object.assign(plan, next);
		} else {
			plan.comments = [{ actor, at, detail: read('comment', 600) }, ...plan.comments].slice(0, 30);
		}
		plan.history = [{ actor, at, detail }, ...plan.history].slice(0, 50);
		plan.version = crypto.randomUUID();
		return structuredClone(plan);
	}
	return { snapshot: () => structuredClone(plans), update };
}
export type Plan = ReturnType<ReturnType<typeof createStudio>['snapshot']>[number];
function operation(input: unknown, plans: Plan[], offline = false) {
	if (!input || typeof input !== 'object' || Array.isArray(input)) error(400);
	const data = input as Record<string, unknown>;
	const plan = plans.find((p) => p.id === data.id);
	const editing = data.kind === 'edit';
	const fields = ['objective', 'business', 'technical', 'priority'] as const;
	const ask = offline && data.kind === 'ask';
	if (
		ask &&
		(typeof data.comment !== 'string' ||
			!data.comment.trim() ||
			data.comment.length > 600 ||
			typeof data.version !== 'string' ||
			data.version.length !== 48 ||
			typeof data.requestId !== 'string' ||
			!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(data.requestId))
	)
		error(400);
	const keys = [
		'id',
		'version',
		'kind',
		...(ask ? ['requestId'] : []),
		...(editing ? fields : ['comment'])
	];
	if (
		!plan ||
		(!editing && !ask && data.kind !== 'comment') ||
		Object.keys(data).some((k) => !keys.includes(k))
	)
		error(400);

	return { data, plan, editing, fields };
}
export const studio = createStudio();
export async function workspace(
	locals: App.Locals,
	dev: boolean,
	env: NodeJS.ProcessEnv,
	preview = false
) {
	const actor = await executive(locals, dev, env, preview);
	const stored = persistent(env);
	const plans = stored
		? await loadPersistent(locals, createStudio().snapshot())
		: studio.snapshot();
	return {
		actor,
		plans,
		persistent: stored,
		jevOffline: stored && env.FLIHUB_PLANNING_JEV_MODE === 'offline'
	};
}

export async function mutate(
	locals: App.Locals,
	dev: boolean,
	env: NodeJS.ProcessEnv,
	request: Request,
	url: URL,
	preview = false
) {
	const actor = await executive(locals, dev, env, preview);
	if (
		request.headers.get('origin') !== url.origin ||
		request.headers.get('content-type') !== 'application/json'
	)
		error(403);
	const reader = request.body?.getReader();
	if (!reader) error(400);
	const decoder = new TextDecoder();
	let body = '';
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		body += decoder.decode(value, { stream: true });
		if (body.length > 20000) {
			await reader.cancel();
			error(413);
		}
	}
	let input: unknown;
	try {
		input = JSON.parse(body + decoder.decode());
	} catch {
		error(400);
	}
	if (persistent(env)) {
		const { plan, data } = operation(
			input,
			createStudio().snapshot(),
			env.FLIHUB_PLANNING_JEV_MODE === 'offline'
		);
		return savePersistent(locals, plan, data);
	}
	return studio.update(actor, input);
}
