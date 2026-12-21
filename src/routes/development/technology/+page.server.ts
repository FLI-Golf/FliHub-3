import { dev } from '$app/env';
import { loadTechnology } from '$lib/server/planning/technology';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	return loadTechnology(locals, dev, process.env);
};
