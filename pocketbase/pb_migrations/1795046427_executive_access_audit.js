/// <reference path="../pb_data/types.d.ts" />

// PocketBase records migrations by filename. Editing 1795046426 cannot upgrade an existing DB.
migrate(
	(app) => {
		const audit = app.findCollectionByNameOrId('executive_access_audit');
		for (const [name, required] of [
			['action', ['grant', 'revoke', 'bootstrap']],
			['outcome', ['changed', 'unchanged', 'account_missing']]
		]) {
			const field = audit.fields.getByName(name);
			for (const value of required) {
				if (!field.values.includes(value)) field.values = [...field.values, value];
			}
		}
		const created = audit.fields.getByName('created');
		if (!created) audit.fields.add(new AutodateField({ name: 'created', onCreate: true }));
		else {
			created.onCreate = true;
			created.onUpdate = false;
		}
		// Only the manager endpoint may list audit entries.
		audit.listRule = null;
		app.save(audit);
	},
	() => {
		throw new Error('Refusing to discard executive access audit history.');
	}
);
