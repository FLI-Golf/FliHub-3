import { ClientResponseError } from 'pocketbase';

export async function canAccessPlatformAdministration(locals: App.Locals): Promise<boolean> {
	const { pb, user, sessionVerified } = locals;
	if (!pb || !user || !sessionVerified) return false;

	try {
		const grants = await pb.collection('platform_admin_grants').getList(1, 1, {
			filter: pb.filter('account = {:account}', { account: user.id }),
			skipTotal: true
		});
		return grants.items.length > 0;
	} catch (error) {
		if (error instanceof ClientResponseError) return false;
		throw error;
	}
}
