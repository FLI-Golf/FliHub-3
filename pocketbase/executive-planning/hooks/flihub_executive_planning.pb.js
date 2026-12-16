// These handlers are staged outside pb_hooks until separate owner activation.
routerAdd(
	'GET',
	'/api/flihub/executive-planning',
	(e) => {
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- PocketBase JSVM
		return require(`${__hooks}/executive_planning_rules.js`).handle(e, false);
	},
	$apis.requireAuth('users')
);
routerAdd(
	'POST',
	'/api/flihub/executive-planning',
	(e) => {
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- PocketBase JSVM
		return require(`${__hooks}/executive_planning_rules.js`).handle(e, true);
	},
	$apis.requireAuth('users')
);
