import { presentPlan } from '$lib/server/planning/presentation';
import { dev } from '$app/env';
import { workspace } from '$lib/server/planning/studio';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const { actor, plans, persistent, jevOffline } = await workspace(locals, dev, process.env);
	return {
		actor,
		persistent,
		jevOffline,
		hasGuide: Boolean(process.env.FLIHUB_STUDIO_MEDIA_DIR),
		plans: plans.map((plan) => presentPlan(plan, process.env))
	};
};
