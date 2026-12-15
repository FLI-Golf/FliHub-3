import { error } from '@sveltejs/kit';
import { ClientResponseError } from 'pocketbase';
import type { Plan } from './studio';

const endpoint = '/api/flihub/executive-planning';
type Stored = Pick<
	Plan,
	| 'areaKey'
	| 'objective'
	| 'business'
	| 'technical'
	| 'priority'
	| 'version'
	| 'comments'
	| 'history'
>;

export function persistent(env: NodeJS.ProcessEnv) {
	const mode = env.FLIHUB_PLANNING_STORAGE;
	if (!mode || mode === 'memory') return false;
	if (mode !== 'pocketbase') error(503, 'Invalid planning storage configuration.');
	return true;
}

async function send<T>(locals: App.Locals, body?: Record<string, unknown>) {
	if (!locals.pb) error(503, 'Planning storage unavailable.');
	try {
		return await locals.pb.send<T>(endpoint, body ? { method: 'POST', body } : { method: 'GET' });
	} catch (cause) {
		if (cause instanceof ClientResponseError) {
			if (cause.status === 409) error(409, 'Refresh before saving this objective.');
			if (cause.status === 400) error(400, 'Invalid planning change.');
			if (cause.status === 401 || cause.status === 403)
				error(cause.status, 'Planning access denied.');
		}
		// Never replace an unavailable persistent workspace with the demo singleton.
		error(503, 'Planning storage unavailable. Refresh to confirm changes.');
	}
}
function merge(template: Plan, row: Stored | undefined): Plan {
	if (
		!row ||
		row.areaKey !== template.areaKey ||
		!row.version ||
		!Array.isArray(row.comments) ||
		!Array.isArray(row.history)
	)
		error(503, 'Incomplete planning workspace.');
	const { objective, business, technical, priority, version, comments, history } = row;
	return { ...template, objective, business, technical, priority, version, comments, history };
}
export async function loadPersistent(locals: App.Locals, templates: Plan[]) {
	const rows = await send<Stored[]>(locals);
	if (!Array.isArray(rows) || rows.length !== templates.length)
		error(503, 'Invalid planning workspace.');
	return templates.map((template) =>
		merge(
			template,
			rows.find((row) => row.areaKey === template.areaKey)
		)
	);
}
export async function savePersistent(
	locals: App.Locals,
	template: Plan,
	data: Record<string, unknown>
) {
	const body = { ...data };
	delete body.id;
	return merge(template, await send<Stored>(locals, { ...body, areaKey: template.areaKey }));
}
