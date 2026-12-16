import { error, fail, redirect } from '@sveltejs/kit';
import { ClientResponseError } from 'pocketbase';
import { canManageExecutiveAccess, EXECUTIVE_ACCESS_ROLES } from '$lib/server/executive-access';
import type { Actions, PageServerLoad } from './$types';

const endpoint = '/api/flihub/executive-access';
type Grant = { account: string; role: string };
type Entry = {
	id: string;
	actor: string;
	target: string;
	role: string;
	action: string;
	outcome: string;
	created: string;
};

async function manager(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login?next=%2Fadmin%2Fexecutive-access');
	if (!locals.pb || !(await canManageExecutiveAccess(locals)))
		error(403, 'Executive Access management is required.');
	return locals.pb;
}

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const pb = await manager(locals);
	const [grants, audit] = await Promise.all([
		pb.send<Grant[]>(endpoint, { method: 'GET' }),
		pb.send<Entry[]>(endpoint + '/audit', { method: 'GET' })
	]);
	return { grants, audit, roles: EXECUTIVE_ACCESS_ROLES };
};

export const actions: Actions = {
	default: async ({ locals, request }) => {
		const pb = await manager(locals);
		const data = await request.formData();
		const action = data.get('action');
		const role = EXECUTIVE_ACCESS_ROLES.find((value) => value === data.get('role'));
		const account = String(data.get('account') ?? '').trim();
		if (
			!role ||
			(action !== 'grant' && action !== 'revoke') ||
			!/^[a-zA-Z0-9_]{15,}$/.test(account)
		)
			return fail(400, { message: 'Choose a role and enter a valid account ID.' });
		try {
			const result = await pb.send<{ outcome: string }>(
				endpoint + '/' + action + '/' + encodeURIComponent(role) + '/' + account,
				{ method: 'POST' }
			);
			return {
				message:
					result.outcome === 'changed' ? 'Access updated.' : 'Access already matched your request.'
			};
		} catch (cause) {
			if (cause instanceof ClientResponseError) {
				if (cause.status === 404)
					return fail(404, { message: 'Account or access service unavailable.' });
				if (cause.status === 403) error(403);
			}
			return fail(503, {
				message: 'Unable to confirm the change. Review the audit trail before retrying.'
			});
		}
	}
};
