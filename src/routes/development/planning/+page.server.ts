import { presentPlan } from '$lib/server/planning/presentation';
import { dev } from '$app/env';
import { isHostedPreview, workspace } from '$lib/server/planning/studio';
import { guideConfigured } from '$lib/server/planning/guide';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = async ({ locals, setHeaders, platform }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const { actor, plans, persistent, jevOffline } = await workspace(
		locals,
		dev,
		process.env,
		isHostedPreview(platform)
	);
	return {
		actor,
		persistent,
		jevOffline,
		hasGuide: guideConfigured(dev, process.env),
		plans: plans.map((plan) => presentPlan(plan, process.env))
	};
};
