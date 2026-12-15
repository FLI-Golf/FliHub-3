import { redirect } from '@sveltejs/kit';
import { loadPlatformOrganizationDirectory } from '$lib/server/platform-organization-directory';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	return loadPlatformOrganizationDirectory(locals, url);
};
