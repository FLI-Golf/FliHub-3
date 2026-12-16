// Staged separately. Never register a skipped migration as successful.
migrate(
	(app) => {
		if ($os.getenv('FLIHUB_PLANNING_MIGRATE') !== 'up')
			throw new Error('Planning migration requires explicit opt-in');
		const locked = {
			type: 'base',
			listRule: null,
			viewRule: null,
			createRule: null,
			updateRule: null,
			deleteRule: null
		};
		const users = app.findCollectionByNameOrId('users').id;
		const text = (name, max, required = true) => ({ name, type: 'text', required, max });
		const number = (name) => ({
			name,
			type: 'number',
			required: true,
			onlyInt: true,
			min: 1,
			max: 9007199254740991
		});
		const select = (name, values) => ({
			name,
			type: 'select',
			values,
			required: true,
			maxSelect: 1
		});
		const user = (name) => ({
			name,
			type: 'relation',
			collectionId: users,
			maxSelect: 1,
			cascadeDelete: false
		});
		const objectives = new Collection({
			...locked,
			name: 'executive_objectives',
			fields: [
				text('areaKey', 48),
				text('objective', 180),
				text('business', 1200),
				text('technical', 1200),
				select('priority', ['High', 'Medium', 'Low']),
				number('revision'),
				text('versionToken', 48),
				user('updatedBy'),
				{ name: 'created', type: 'autodate', onCreate: true },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: ['CREATE UNIQUE INDEX idx_exec_objectives_area ON executive_objectives (areaKey)']
		});
		app.save(objectives);
		app.save(
			new Collection({
				...locked,
				name: 'executive_activity',
				fields: [
					{
						name: 'objective',
						type: 'relation',
						collectionId: objectives.id,
						maxSelect: 1,
						required: true,
						cascadeDelete: false
					},
					number('sequence'),
					select('kind', ['comment', 'edit']),
					user('author'),
					text('authorIdSnapshot', 64),
					text('authorNameSnapshot', 60),
					select('participantTone', ['blue', 'green', 'neutral']),
					text('comment', 600, false),
					{ name: 'changes', type: 'json', maxSize: 65536 },
					{ name: 'created', type: 'autodate', onCreate: true }
				],
				indexes: [
					'CREATE UNIQUE INDEX idx_exec_activity_sequence ON executive_activity (objective, sequence)',
					'CREATE INDEX idx_exec_activity_kind_sequence ON executive_activity (objective, kind, sequence DESC)'
				]
			})
		);
		const defaults = [
			{
				areaKey: 'league-operations',
				objective: 'Coordinate the disc golf season',
				business: 'Connect teams to a league schedule.',
				technical: 'Check season membership before publishing fixtures.',
				priority: 'High'
			},
			{
				areaKey: 'professional-athletes',
				objective: 'Represent the athlete support network',
				business: 'Link professional athletes to managers and caddies.',
				technical: 'Define visibility for each relationship.',
				priority: 'Medium'
			},
			{
				areaKey: 'teams',
				objective: 'Plan team participation',
				business: 'Coordinate rosters across league events.',
				technical: 'Validate roster eligibility for each event.',
				priority: 'Medium'
			},
			{
				areaKey: 'events-tournaments',
				objective: 'Publish a tournament calendar',
				business: 'Show event dates and tournament formats.',
				technical: 'Distinguish provisional and official results.',
				priority: 'Medium'
			},
			{
				areaKey: 'sponsorships',
				objective: 'Organize sponsor inventory',
				business: 'Track league, team and hole sponsorships separately.',
				technical: 'Identify the property covered by each agreement.',
				priority: 'Medium'
			},
			{
				areaKey: 'ticketing',
				objective: 'Plan spectator admission',
				business: 'Define admission options for each event.',
				technical: 'Separate spectators from registered athletes.',
				priority: 'Medium'
			},
			{
				areaKey: 'merchandise',
				objective: 'Connect teams to commerce',
				business: 'Feature FLI Golf Apparel collections for each team.',
				technical: 'Map products to team storefronts.',
				priority: 'Medium'
			},
			{
				areaKey: 'fan-engagement',
				objective: 'Grow the league audience',
				business: 'Plan marketing around published events.',
				technical: 'Respect communication preferences for campaigns.',
				priority: 'Medium'
			},
			{
				areaKey: 'fantasy',
				objective: 'Connect fans to official results',
				business: 'Keep Fantasy rewards separate from tournament prizes and athlete pay.',
				technical: 'Use only confirmed results for Fantasy standings.',
				priority: 'Medium'
			},
			{
				areaKey: 'athlete-contracts',
				objective: 'Document professional compensation',
				business:
					'Keep contractual athlete pay independent of tournament awards and Fantasy rewards.',
				technical: 'Record contract versions separately from competition results.',
				priority: 'Medium'
			},
			{
				areaKey: 'team-payments',
				objective: 'Review compensation distribution',
				business: 'Identify team payment obligations without assuming distribution rules.',
				technical: 'Review leagueDiagram before specifying payment flows.',
				priority: 'Medium'
			},
			{
				areaKey: 'accounting',
				objective: 'Reconcile commercial activity',
				business: 'Distinguish contract pay, tournament awards and Fantasy rewards.',
				technical: 'Trace each reconciliation item to its source record.',
				priority: 'Medium'
			}
		];
		for (const seed of defaults) {
			const record = new Record(objectives);
			for (const key of Object.keys(seed)) record.set(key, seed[key]);
			record.set('revision', 1);
			record.set('versionToken', $security.randomString(48));
			app.save(record);
		}
	},
	(app) => {
		if (
			$os.getenv('FLIHUB_PLANNING_MIGRATE') !== 'down-empty' ||
			app.countRecords('executive_activity') !== 0
		)
			throw new Error('Refusing to remove planning history');
		app.delete(app.findCollectionByNameOrId('executive_activity'));
		app.delete(app.findCollectionByNameOrId('executive_objectives'));
	}
);
