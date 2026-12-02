/// <reference path="../pb_data/types.d.ts" />

migrate(
	(app) => {
		const member =
			'@request.auth.id != "" && @collection.memberships.organization.id ?= organization.id && @collection.memberships.user.id ?= @request.auth.id';
		const ownerOrAdmin =
			member +
			' && (@collection.memberships.role ?= "owner" || @collection.memberships.role ?= "admin")';

		return app.save(
			new Collection({
				name: 'tournament_drafts',
				type: 'base',
				listRule: member,
				viewRule: member,
				createRule: ownerOrAdmin,
				updateRule: ownerOrAdmin,
				deleteRule: null,
				fields: [
					{
						name: 'organization',
						type: 'relation',
						collectionId: app.findCollectionByNameOrId('organizations').id,
						maxSelect: 1,
						required: true
					},
					{ name: 'template', type: 'text', required: true, max: 32 },
					{ name: 'sentence', type: 'text', required: true, max: 400 },
					{ name: 'selection', type: 'json', required: true },
					{ name: 'plan', type: 'json', required: true },
					{ name: 'status', type: 'select', required: true, maxSelect: 1, values: ['draft'] },
					{ name: 'created', type: 'autodate', onCreate: true },
					{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
				],
				indexes: [
					'CREATE INDEX idx_tournament_drafts_org_created ON tournament_drafts (organization, created)'
				]
			})
		);
	},
	(app) => app.delete(app.findCollectionByNameOrId('tournament_drafts'))
);
