import { dev } from '$app/env';
import { canAccessStudio, isHostedPreview } from '$lib/server/planning/studio';
import { canAccessPlatformAdministration } from '$lib/server/platform-admin';
import { guideConfigured } from '$lib/server/planning/guide';
import { hasStudioRole, canManageExecutiveAccess } from '$lib/server/executive-access';
import type { LayoutServerLoad } from './$types';
import { getPocketBaseUrl } from '$lib/server/pocketbase';
import { listMyMemberships, resolveActiveOrgId, toUserDTO } from '$lib/server/auth';

export const load: LayoutServerLoad = async ({ locals, cookies, route, platform }) => {
	const landing =
		route.id === '/' ||
		route.id === '/corporate' ||
		route.id === '/flihub' ||
		route.id === '/group-strategy';
	const url = landing && !locals.user ? null : getPocketBaseUrl();

	let user = null;
	let memberships = null;
	let activeOrgId = null;
	if (locals.pb && locals.user) {
		user = toUserDTO(locals.user);
		memberships = await listMyMemberships(locals.pb, locals.user.id);
		activeOrgId = resolveActiveOrgId(cookies, memberships);
	}

	return {
		showGuide: !dev && guideConfigured(dev, process.env) && (await hasStudioRole(locals)),
		showExecutiveStudio: await canAccessStudio(locals, dev, process.env, isHostedPreview(platform)),
		pocketbase: {
			/** Whether a PocketBase instance URL is configured on the server. */
			configured: url !== null,
			/** The configured URL, surfaced deliberately for setup help. */
			url
		},
		/** The signed-in user, or null when signed out. */
		user,
		/** The user's organization memberships (empty array when signed in with none). */
		memberships,
		/** The active organization id, validated against memberships. */
		activeOrgId,
		platformAdmin: await canAccessPlatformAdministration(locals),
		executiveAccessManager: await canManageExecutiveAccess(locals)
	};
};
