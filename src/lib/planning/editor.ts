export const limits = { objective: 180, business: 1200, technical: 1200, comment: 600 };
export const priorities = ['High', 'Medium', 'Low'];
const prompts = {
	objective: 'Describe the outcome you want to achieve.',
	business: 'Explain what the business needs.',
	technical: 'Describe the technical requirement.',
	comment: 'Write a comment to join the discussion.'
};
type Field = keyof typeof limits;
type Objective = Record<Exclude<Field, 'comment'> | 'priority', string>;
export function fieldHint(field: Field, value: string) {
	if (!value.trim()) return prompts[field];
	const excess = value.length - limits[field];
	if (excess > 0)
		return 'Remove ' + excess + ' extra ' + (excess === 1 ? 'character.' : 'characters.');
	return '';
}
export function changed(draft: Objective, saved: Objective) {
	return (['objective', 'business', 'technical', 'priority'] as const).some(
		(key) => draft[key].trim() !== saved[key]
	);
}
export function editHint(draft: Objective, saved: Objective) {
	return (
		fieldHint('objective', draft.objective) ||
		(!priorities.includes(draft.priority) ? 'Select a priority.' : '') ||
		fieldHint('business', draft.business) ||
		fieldHint('technical', draft.technical) ||
		(!changed(draft, saved) ? 'Edit a requirement, objective or priority to enable saving.' : '')
	);
}
