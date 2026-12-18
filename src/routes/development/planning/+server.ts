import { presentPlan } from '$lib/server/planning/presentation';
import { dev } from '$app/env';
import { json } from '@sveltejs/kit';
import { isHostedPreview, mutate } from '$lib/server/planning/studio';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ locals, request, url, platform }) =>
	json(
		presentPlan(
			await mutate(locals, dev, process.env, request, url, isHostedPreview(platform)),
			process.env
		),
		{
			headers: { 'cache-control': 'private, no-store' }
		}
	);
