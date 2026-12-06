/// <reference path="../pb_data/types.d.ts" />

onRecordCreateRequest(
	() => {
		throw new ForbiddenError('Use the audited platform administration operator endpoint.');
	},
	'platform_admin_grants',
	'platform_admin_audit'
);

onRecordUpdateRequest(
	() => {
		throw new ForbiddenError('Platform administration records cannot be edited directly.');
	},
	'platform_admin_grants',
	'platform_admin_audit'
);

onRecordDeleteRequest(
	() => {
		throw new ForbiddenError('Use the audited platform administration operator endpoint.');
	},
	'platform_admin_grants',
	'platform_admin_audit'
);

routerAdd(
	'POST',
	'/api/flihub/platform-admin/{action}/{account}',
	(e) => {
		const action = e.request.pathValue('action');
		const account = e.request.pathValue('account');
		if (!['grant', 'revoke'].includes(action) || !/^[a-z0-9]{15}$/.test(account)) {
			throw new BadRequestError('Expected grant or revoke and an application account ID.');
		}

		let outcome = 'unchanged';
		e.app.runInTransaction((app) => {
			const [target] = app.findRecordsByFilter('users', 'id = {:account}', '', 1, 0, { account });
			const [grant] = app.findRecordsByFilter(
				'platform_admin_grants',
				'account = {:account}',
				'',
				1,
				0,
				{ account }
			);
			if (!target) {
				outcome = 'account_missing';
			} else if (action === 'grant' && !grant) {
				const record = new Record(app.findCollectionByNameOrId('platform_admin_grants'));
				record.set('account', account);
				app.save(record);
				outcome = 'changed';
			} else if (action === 'revoke' && grant) {
				app.delete(grant);
				outcome = 'changed';
			}

			const audit = new Record(app.findCollectionByNameOrId('platform_admin_audit'));
			audit.set('actor', e.auth.id);
			audit.set('target', account);
			audit.set('action', action);
			audit.set('outcome', outcome);
			app.save(audit);
		});

		return e.json(outcome === 'account_missing' ? 404 : 200, { outcome });
	},
	$apis.requireSuperuserAuth()
);
