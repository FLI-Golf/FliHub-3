export function preview(plan: {
	title: string;
	objective: string;
	priority: string;
	business: string;
	technical: string;
}) {
	return [
		plan.title + ' · ' + plan.priority + ' priority',
		plan.objective,
		'Business requirement — ' + plan.business,
		'Technical requirement — ' + plan.technical,
		'Review — demonstrate both requirements with synthetic data and attach test evidence.'
	].join('\n\n');
}
