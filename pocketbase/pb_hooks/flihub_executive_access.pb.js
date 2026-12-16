onRecordCreateRequest(
	() => {
		throw new ForbiddenError('Use the audited executive access operator endpoint.');
	},
	'executive_access_grants',
	'executive_access_audit'
);

onRecordUpdateRequest(
	() => {
		throw new ForbiddenError('Executive access records cannot be edited directly.');
	},
	'executive_access_grants',
	'executive_access_audit'
);

onRecordDeleteRequest(
	() => {
		throw new ForbiddenError('Use the audited executive access operator endpoint.');
	},
	'executive_access_grants',
	'executive_access_audit'
);

routerAdd(
	'POST',
	'/api/flihub/executive-access/bootstrap/{account}',
	(e) => {
		const account = e.request.pathValue('account');
		if (!/^[A-Za-z0-9_]{15,}$/.test(account)) {
			throw new BadRequestError('Expected an application account ID.');
		}

		let outcome = 'unchanged';
		e.app.runInTransaction((app) => {
			const [target] = app.findRecordsByFilter('users', 'id = {:account}', '', 1, 0, { account });
			const [grant] = app.findRecordsByFilter(
				'executive_access_grants',
				'account = {:account} && role = {:role}',
				'',
				1,
				0,
				{ account, role: 'executive_access_manager' }
			);
			if (!target) {
				outcome = 'account_missing';
			} else if (!grant) {
				const record = new Record(app.findCollectionByNameOrId('executive_access_grants'));
				record.set('account', account);
				record.set('role', 'executive_access_manager');
				app.save(record);
				outcome = 'changed';
			}

			const audit = new Record(app.findCollectionByNameOrId('executive_access_audit'));
			audit.set('actor', e.auth.id);
			audit.set('target', account);
			audit.set('role', 'executive_access_manager');
			audit.set('action', 'bootstrap');
			audit.set('outcome', outcome);
			app.save(audit);
		});

		return e.json(outcome === 'account_missing' ? 404 : 200, { outcome });
	},
	$apis.requireSuperuserAuth()
);

routerAdd(
	'POST',
	'/api/flihub/executive-access/{action}/{role}/{account}',
	(e) => {
		const action = e.request.pathValue('action');
		const role = e.request.pathValue('role');
		const account = e.request.pathValue('account');
		if (!['grant', 'revoke'].includes(action)) {
			throw new BadRequestError('Expected grant or revoke.');
		}
		const validRoles = [
			'Executive Leadership',
			'Technology Leadership',
			'executive_access_manager'
		];
		if (!validRoles.includes(role)) {
			throw new BadRequestError('Unsupported executive role.');
		}
		if (!/^[A-Za-z0-9_]{15,}$/.test(account)) {
			throw new BadRequestError('Expected an application account ID.');
		}
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- PocketBase JSVM
		require(`${__hooks}/executive_access_rules.js`).managerRequired(e);

		let outcome = 'unchanged';
		e.app.runInTransaction((app) => {
			const [target] = app.findRecordsByFilter('users', 'id = {:account}', '', 1, 0, { account });
			const [grant] = app.findRecordsByFilter(
				'executive_access_grants',
				'account = {:account} && role = {:role}',
				'',
				1,
				0,
				{ account, role }
			);
			if (!target) {
				outcome = 'account_missing';
			} else if (action === 'grant' && !grant) {
				const record = new Record(app.findCollectionByNameOrId('executive_access_grants'));
				record.set('account', account);
				record.set('role', role);
				app.save(record);
				outcome = 'changed';
			} else if (action === 'revoke' && grant) {
				app.delete(grant);
				outcome = 'changed';
			}

			const audit = new Record(app.findCollectionByNameOrId('executive_access_audit'));
			audit.set('actor', e.auth.id);
			audit.set('target', account);
			audit.set('role', role);
			audit.set('action', action);
			audit.set('outcome', outcome);
			app.save(audit);
		});

		return e.json(outcome === 'account_missing' ? 404 : 200, { outcome });
	},
	$apis.requireAuth('users')
);

routerAdd(
	'GET',
	'/api/flihub/executive-access',
	(e) => {
		e.response.header().set('Cache-Control', 'private, no-store');
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- PocketBase JSVM
		require(`${__hooks}/executive_access_rules.js`).managerRequired(e);
		const records = e.app.findRecordsByFilter(
			'executive_access_grants',
			'',
			'role,account',
			250,
			0
		);
		return e.json(
			200,
			records.map((record) => ({
				account: record.getString('account'),
				role: record.getString('role')
			}))
		);
	},
	$apis.requireAuth('users')
);

routerAdd(
	'GET',
	'/api/flihub/executive-access/audit',
	(e) => {
		e.response.header().set('Cache-Control', 'private, no-store');
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- PocketBase JSVM
		require(`${__hooks}/executive_access_rules.js`).managerRequired(e);
		const records = e.app.findRecordsByFilter('executive_access_audit', '', '-created', 250, 0);
		return e.json(
			200,
			records.map((record) => ({
				id: record.id,
				actor: record.getString('actor'),
				target: record.getString('target'),
				role: record.getString('role'),
				action: record.getString('action'),
				outcome: record.getString('outcome'),
				created: record.getString('created')
			}))
		);
	},
	$apis.requireAuth('users')
);
