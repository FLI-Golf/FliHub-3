/// <reference path="../pb_data/types.d.ts" />

migrate(
	(app) => {
		app.save(
			new Collection({
				name: 'executive_access_grants',
				type: 'base',
				listRule: '@request.auth.id != "" && account = @request.auth.id',
				fields: [
					{
						name: 'account',
						type: 'relation',
						collectionId: app.findCollectionByNameOrId('users').id,
						maxSelect: 1,
						required: true,
						cascadeDelete: true
					},
					{
						name: 'role',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['Executive Leadership', 'Technology Leadership', 'executive_access_manager']
					}
				],
				indexes: [
					'CREATE UNIQUE INDEX idx_exec_access_account_role ON executive_access_grants (account, role)'
				]
			})
		);
		app.save(
			new Collection({
				name: 'executive_access_audit',
				type: 'base',
				listRule: '@request.auth.id != "" && actor = @request.auth.id',
				fields: [
					{ name: 'actor', type: 'text', required: true },
					{ name: 'target', type: 'text', required: true },
					{ name: 'role', type: 'text', required: true },
					{
						name: 'action',
						type: 'select',
						required: true,
						values: ['grant', 'revoke', 'bootstrap']
					},
					{
						name: 'outcome',
						type: 'select',
						required: true,
						values: ['changed', 'unchanged', 'account_missing']
					},
					{ name: 'created', type: 'autodate', onCreate: true }
				]
			})
		);
	},
	(app) => {
		app.delete(app.findCollectionByNameOrId('executive_access_audit'));
		app.delete(app.findCollectionByNameOrId('executive_access_grants'));
	}
);
