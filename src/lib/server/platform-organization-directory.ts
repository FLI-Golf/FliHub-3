import { error } from '@sveltejs/kit';
import { ClientResponseError } from 'pocketbase';
import { canAccessPlatformAdministration } from './platform-admin';

type DirectoryPage = {
	page: number;
	hasNext: boolean;
	organizations: {
		name: string | null;
		type: string | null;
		setupStatus: 'Complete' | 'Incomplete';
	}[];
};

export async function loadPlatformOrganizationDirectory(locals: App.Locals, url: URL) {
	const { pb } = locals;
	if (!pb || !(await canAccessPlatformAdministration(locals))) {
		error(403, 'Platform Administrator access is required.');
	}

	try {
		return await pb.send<DirectoryPage>('/api/flihub/platform-admin/organizations', {
			query: { page: url.searchParams.get('page') ?? '1' }
		});
	} catch (cause) {
		if (cause instanceof ClientResponseError) {
			if (cause.status === 400) error(400, 'Expected a positive page number.');
			if (cause.status === 401 || cause.status === 403) {
				error(403, 'Platform Administrator access is required.');
			}
		}
		error(503, 'The organization directory is unavailable.');
	}
}
