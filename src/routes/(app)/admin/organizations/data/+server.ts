import { json } from '@sveltejs/kit';
import { loadPlatformOrganizationDirectory } from '$lib/server/platform-organization-directory';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	if (!locals.user) return json({ message: 'Sign in is required.' }, { status: 401 });
	return json(await loadPlatformOrganizationDirectory(locals, url));
};
