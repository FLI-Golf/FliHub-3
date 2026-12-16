import { dev } from '$app/env';
import { authorizeGuide, guideFile } from '$lib/server/planning/guide';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
	await authorizeGuide(locals, dev, process.env);
	setHeaders({ 'cache-control': 'private, no-store' });
	const clips = await Promise.all(
		['tour', 'voice'].map(async (id) => ({
			id,
			transcript: await guideFile(id + '.txt', dev, process.env).then((file) => file.text())
		}))
	);
	return { clips, studioAvailable: dev };
};
