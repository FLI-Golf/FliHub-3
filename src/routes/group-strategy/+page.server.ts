import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The application owns / while signed in, so this redirect must remain temporary.
export const load: PageServerLoad = ({ locals }) => {
	redirect(307, locals.user ? '/corporate' : '/');
};
