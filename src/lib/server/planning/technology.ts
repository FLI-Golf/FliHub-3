import { error } from '@sveltejs/kit';
import { hasExecutiveAccessRole } from '../executive-access.ts';

export async function technologyAccess(locals: App.Locals, dev: boolean, env: NodeJS.ProcessEnv) {
	if (!dev || env.FLIHUB_PLANNING_ENABLED !== 'true') return 404;
	if (
		!locals.pb ||
		!locals.user?.id ||
		locals.sessionVerified !== true ||
		locals.user.verified !== true
	)
		return 401;
	try {
		return (await hasExecutiveAccessRole(locals, 'Technology Leadership')) ? 200 : 403;
	} catch {
		return 403;
	}
}

export async function loadTechnology(locals: App.Locals, dev: boolean, env: NodeJS.ProcessEnv) {
	const status = await technologyAccess(locals, dev, env);
	if (status !== 200) error(status);
	return {
		examples: [
			{
				question: 'How should I test access?',
				keywords: ['access', 'role', 'grant'],
				reply:
					'Try the same protected URL with a granted account and an ordinary account. Revoke the test grant in a disposable fixture and repeat the request.'
			},
			{
				question: 'How can I reproduce a bug?',
				keywords: ['bug', 'debug', 'reproduce'],
				reply:
					'Start with synthetic data. Record the shortest steps that trigger the problem, then compare expected and actual results.'
			},
			{
				question: 'What should a regression test cover?',
				keywords: ['test', 'regression'],
				reply:
					'Write a small example that fails before the fix. Check the corrected result and one nearby case that should stay unchanged.'
			}
		],
		fallback:
			'I can only show sample guidance about access, debugging and tests. Try one of the suggested questions.'
	};
}
