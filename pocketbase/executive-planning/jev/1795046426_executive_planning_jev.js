migrate(
	(app) => {
		if ($os.getenv('FLIHUB_PLANNING_JEV_MIGRATE') !== 'up')
			throw new Error('Explicit Jev migration approval required');
		const c = app.findCollectionByNameOrId('executive_activity');
		for (const [field, value] of [
			['kind', 'jev_reply'],
			['participantTone', 'lavender']
		]) {
			const f = c.fields.getByName(field);
			f.values = [...f.values, value];
		}
		c.fields.add(new TextField({ name: 'requestId', max: 36 }));
		c.addIndex('idx_exec_jev_request', true, 'objective, requestId, kind', "requestId != ''");
		app.save(c);
	},
	(app) => {
		if (
			$os.getenv('FLIHUB_PLANNING_JEV_MIGRATE') !== 'down-empty' ||
			app.findRecordsByFilter(
				'executive_activity',
				'requestId != "" || kind = "jev_reply"',
				'',
				1,
				0
			).length
		)
			throw new Error('Refusing to remove planning history');
		const c = app.findCollectionByNameOrId('executive_activity');
		c.removeIndex('idx_exec_jev_request');
		c.fields.removeByName('requestId');
		c.fields.getByName('kind').values = ['comment', 'edit'];
		c.fields.getByName('participantTone').values = ['blue', 'green', 'neutral'];
		app.save(c);
	}
);
