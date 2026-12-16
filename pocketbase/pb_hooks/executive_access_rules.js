function managerRequired(e) {
	const [grant] = e.app.findRecordsByFilter(
		'executive_access_grants',
		'account = {:account} && role = {:role}',
		'',
		1,
		0,
		{ account: e.auth.id, role: 'executive_access_manager' }
	);
	if (!grant) throw new ForbiddenError('Executive Access management is required.');
}

module.exports = { managerRequired };
