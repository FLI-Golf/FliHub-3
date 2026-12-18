const fields = ['objective', 'business', 'technical', 'priority'];
function authorize(e) {
	const preview = $os.getenv('FLIHUB_PLANNING_HOSTED_PREVIEW') === 'true';
	if (
		$os.getenv('FLIHUB_PLANNING_STORAGE') !== 'pocketbase' ||
		$os.getenv('FLIHUB_PLANNING_ENABLED') !== 'true' ||
		(preview
			? $os.getenv('FLIHUB_EXECUTIVE_MODE') !== 'roles' ||
				$os.getenv('FLIHUB_PLANNING_JEV_MODE') !== 'offline' ||
				$os.getenv('FLIHUB_PLANNING_DEVELOPMENT') === 'true'
			: $os.getenv('FLIHUB_PLANNING_DEVELOPMENT') !== 'true')
	)
		throw new NotFoundError();

	if ($os.getenv('FLIHUB_EXECUTIVE_MODE') === 'roles') {
		if (!e.auth || !e.auth.getBool('verified')) throw new ForbiddenError();
		const [grant] = e.app.findRecordsByFilter(
			'executive_access_grants',
			'account = {:account} && (role = "Executive Leadership" || role = "Technology Leadership")',
			'',
			1,
			0,
			{ account: e.auth.id }
		);
		if (!grant) throw new ForbiddenError();
		return 'blue';
	}

	const ids = ($os.getenv('FLIHUB_PLANNING_IDS') || '').split(',').map((id) => id.trim());
	if (
		ids.length > 2 ||
		!ids.every((id) => /^[a-zA-Z0-9_]{15}$/.test(id)) ||
		new Set(ids).size !== ids.length
	)
		throw new NotFoundError();
	const slot = ids.indexOf(e.auth.id);
	if (!e.auth.getBool('verified') || slot === -1) throw new ForbiddenError();
	return slot === 0 ? 'blue' : 'green';
}
function validate(data) {
	const ask = data.kind === 'ask';
	if (ask && $os.getenv('FLIHUB_PLANNING_JEV_MODE') !== 'offline') throw new ForbiddenError();
	const comment = ask || data.kind === 'comment';
	const keys = [
		'areaKey',
		'version',
		'kind',
		...(comment ? ['comment'] : fields),
		...(ask ? ['requestId'] : [])
	];
	if (
		(!comment && data.kind !== 'edit') ||
		Object.keys(data).length !== keys.length ||
		keys.some((key) => typeof data[key] !== 'string' || !data[key].trim()) ||
		!/^[a-z-]{1,48}$/.test(data.areaKey) ||
		data.version.length !== 48 ||
		(ask && !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(data.requestId))
	)
		throw new BadRequestError('Invalid planning operation');
	if (
		comment
			? data.comment.length > 600
			: data.objective.length > 180 ||
				data.business.length > 1200 ||
				data.technical.length > 1200 ||
				!['High', 'Medium', 'Low'].includes(data.priority)
	)
		throw new BadRequestError('Invalid planning fields');
}
function snapshot(app, plan) {
	const entries = (comments) =>
		app
			.findRecordsByFilter(
				'executive_activity',
				'objective = {:plan}' + (comments ? ' && (kind = "comment" || kind = "jev_reply")' : ''),
				'-sequence',
				comments ? 30 : 50,
				0,
				{ plan: plan.id }
			)
			.map((row) => {
				const actor =
					row.getString('authorNameSnapshot') + ' · ' + row.getString('authorIdSnapshot');
				const at = row.getString('created').replace(' ', 'T');
				if (comments)
					return {
						actor,
						at,
						detail: row.getString('comment'),
						tone: row.getString('participantTone')
					};
				let detail =
					row.getString('kind') === 'jev_reply' ? 'Offline Jev reply' : 'Added a comment';
				if (row.getString('kind') === 'edit') {
					const changes = JSON.parse(String(row.get('changes')));
					detail = fields
						.filter((key) => changes[key])
						.map((key) => key + ' · ' + changes[key].before + ' → ' + changes[key].after)
						.join('\n');
				}
				return { actor, at, detail };
			});
	const result = {
		areaKey: plan.getString('areaKey'),
		version: plan.getString('versionToken'),
		comments: entries(true),
		history: entries(false)
	};
	for (const key of fields) result[key] = plan.getString(key);
	return result;
}
// Only fixed prompts can become output. Saved prose is data, never instructions.
function offlineReply(app, plan, question) {
	const recent = app.findRecordsByFilter(
		'executive_activity',
		'objective = {:id} && kind = "comment"',
		'-sequence',
		6,
		0,
		{ id: plan.id }
	);
	const context = [
		question,
		plan.getString('objective'),
		plan.getString('business'),
		plan.getString('technical'),
		...recent.map((row) => row.getString('comment'))
	];
	const topic =
		context.find((text) => /broadcast|compensation|payment|sponsor|ticket/i.test(text)) || '';
	const focus = /broadcast/i.test(topic)
		? 'Which broadcast duties and delivery evidence should qualify for compensation?'
		: /compensation|payment/i.test(topic)
			? 'Who approves compensation and verifies the supporting evidence?'
			: /sponsor/i.test(topic)
				? 'Which sponsorship deliverables need proof of fulfillment?'
				: /ticket/i.test(topic)
					? 'How should refunds affect ticket reconciliation?'
					: 'What measurable outcome would demonstrate success?';
	const check = /audit|history|logg/i.test(context[3])
		? 'Test whether each change records the actor, time and previous value.'
		: 'Define one passing case and one rejection case for the technical requirement.';
	return (
		'Offline demonstration · No live research\n' +
		focus +
		' Agree on an owner and acceptance evidence for the business requirement. ' +
		check +
		'\nContext: saved objective, both requirements and ' +
		recent.length +
		' recent human comments.'
	);
}
function write(app, plan, data, auth, tone) {
	const sequence = plan.getInt('revision') + 1;
	const event = new Record(app.findCollectionByNameOrId('executive_activity'));
	event.set('objective', plan.id);
	event.set('sequence', sequence);
	const ask = data.kind === 'ask';
	const reply = ask ? offlineReply(app, plan, data.comment) : '';
	event.set('kind', ask ? 'comment' : data.kind);
	if (ask) event.set('requestId', data.requestId);
	event.set('author', auth.id);
	event.set('authorIdSnapshot', auth.id);
	event.set('authorNameSnapshot', (auth.getString('name').trim() || 'Executive').slice(0, 60));
	event.set('participantTone', tone);
	if (ask || data.kind === 'comment') event.set('comment', data.comment.trim());
	else {
		const changes = {};
		for (const key of fields) {
			const before = plan.getString(key),
				after = data[key].trim();
			if (before !== after) {
				changes[key] = { before, after };
				plan.set(key, after);
			}
		}
		if (!Object.keys(changes).length) throw new BadRequestError('No changes');
		event.set('changes', changes);
		plan.set('updatedBy', auth.id);
	}
	// The unique (objective, sequence) index also guards competing writers.
	app.save(event);
	if (ask) {
		const bot = new Record(app.findCollectionByNameOrId('executive_activity'));
		bot.set('objective', plan.id);
		bot.set('sequence', sequence + 1);
		bot.set('kind', 'jev_reply');
		bot.set('participantTone', 'lavender');
		bot.set('authorIdSnapshot', 'system:jev');
		bot.set('authorNameSnapshot', 'Jev');
		bot.set('requestId', data.requestId);
		bot.set('comment', reply);
		app.save(bot);
	}
	plan.set('revision', ask ? sequence + 1 : sequence);
	plan.set('versionToken', $security.randomString(48));
	app.save(plan);
}
module.exports.handle = (e, mutation) => {
	e.response.header().set('Cache-Control', 'private, no-store');
	const tone = authorize(e);
	const data = mutation ? e.requestInfo().body || {} : null;
	if (mutation) validate(data);
	let result,
		conflict = false;
	e.app.runInTransaction((app) => {
		if (!mutation) {
			result = app
				.findRecordsByFilter('executive_objectives', '', 'areaKey', 13, 0)
				.map((plan) => snapshot(app, plan));
			return;
		}
		const [plan] = app.findRecordsByFilter('executive_objectives', 'areaKey = {:area}', '', 1, 0, {
			area: data.areaKey
		});
		if (!plan) throw new BadRequestError('Unknown planning area');
		if (data.kind === 'ask') {
			const [prior] = app.findRecordsByFilter(
				'executive_activity',
				'objective = {:id} && requestId = {:key} && kind = "comment"',
				'',
				1,
				0,
				{ id: plan.id, key: data.requestId }
			);
			if (prior) {
				if (
					prior.getString('authorIdSnapshot') !== e.auth.id ||
					prior.getString('comment') !== data.comment.trim()
				)
					conflict = true;
				else result = snapshot(app, plan);
				return;
			}
		}
		if (plan.getString('versionToken') !== data.version) {
			conflict = true;
			return;
		}
		write(app, plan, data, e.auth, tone);
		result = snapshot(app, plan);
	});
	if (conflict) return e.json(409, { message: 'Refresh before saving this objective.' });
	return e.json(200, result);
};
