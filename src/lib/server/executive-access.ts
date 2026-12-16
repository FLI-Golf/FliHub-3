import { ClientResponseError } from 'pocketbase';

export const EXECUTIVE_ACCESS_ROLES = [
	'Executive Leadership',
	'Technology Leadership',
	'executive_access_manager'
] as const;

export type ExecutiveAccessRole = (typeof EXECUTIVE_ACCESS_ROLES)[number];

export function getExecutiveAccessMode(env: NodeJS.ProcessEnv): 'allowlist' | 'roles' {
	return env.FLIHUB_EXECUTIVE_MODE === 'roles' ? 'roles' : 'allowlist';
}

function isSignedInUser(locals: App.Locals): locals is App.Locals & {
	pb: NonNullable<App.Locals['pb']>;
	user: NonNullable<App.Locals['user']>;
} {
	return !!locals.pb && !!locals.user && locals.sessionVerified === true;
}

export async function hasExecutiveAccessRole(
	locals: App.Locals,
	role: ExecutiveAccessRole
): Promise<boolean> {
	if (!isSignedInUser(locals)) return false;
	try {
		const { pb, user } = locals;
		const grants = await pb.collection('executive_access_grants').getList(1, 1, {
			filter: pb.filter('account = {:account} && role = {:role}', {
				account: user.id,
				role
			}),
			skipTotal: true
		});
		return grants.items.length > 0;
	} catch (error) {
		if (error instanceof ClientResponseError) return false;
		throw error;
	}
}

export async function canManageExecutiveAccess(locals: App.Locals): Promise<boolean> {
	return hasExecutiveAccessRole(locals, 'executive_access_manager');
}

export async function hasStudioRole(locals: App.Locals) {
	if (!isSignedInUser(locals) || locals.user.verified !== true) return false;
	return (
		(await hasExecutiveAccessRole(locals, 'Executive Leadership')) ||
		(await hasExecutiveAccessRole(locals, 'Technology Leadership'))
	);
}
