import { error, redirect } from '@sveltejs/kit';
import { canAccessPlatformAdministration } from '$lib/server/platform-admin';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!locals.user) redirect(303, '/login?next=%2Fadmin');
	if (!(await canAccessPlatformAdministration(locals))) {
		error(403, 'Platform Administrator access is required.');
	}
};
