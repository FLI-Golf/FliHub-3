/// <reference path="../pb_data/types.d.ts" />

migrate(
	(app) => {
		app.save(
			new Collection({
				name: 'platform_admin_grants',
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
					}
				],
				indexes: [
					'CREATE UNIQUE INDEX idx_platform_admin_account ON platform_admin_grants (account)'
				]
			})
		);
		app.save(
			new Collection({
				name: 'platform_admin_audit',
				type: 'base',
				fields: [
					{ name: 'actor', type: 'text', required: true },
					{ name: 'target', type: 'text', required: true },
					{ name: 'action', type: 'select', required: true, values: ['grant', 'revoke'] },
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
		app.delete(app.findCollectionByNameOrId('platform_admin_audit'));
		app.delete(app.findCollectionByNameOrId('platform_admin_grants'));
	}
);
