import assert from 'node:assert/strict';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createOrg, registerVerifiedUser, superuserClient, uniqueEmail } from './helpers.mjs';

async function createPledgeFixture(admin, name) {
	const owner = await registerVerifiedUser(uniqueEmail('pledge-owner'), name);
	const { id: organization } = await createOrg(owner, name);
	// Enable the planned capability only on the two disposable fixtures.
	await admin.collection('organizations').update(organization, {
		capabilities: ['donations-pledges']
	});
	const pledge = await owner.collection('funding_pledges').create({
		organization,
		contributor: 'Integration test contributor',
		amountCents: 10_000,
		currency: 'USD',
		pledgedOn: '2026-11-01'
	});
	return { owner, organization, pledge };
}

test('pledge payments preserve balances when a write exceeds the ceiling or crosses organizations', async () => {
	const admin = await superuserClient();
	const local = await createPledgeFixture(admin, 'Local pledge organization');
	const foreign = await createPledgeFixture(admin, 'Other pledge organization');

	const dataDir = process.env.FLIHUB_TEST_PB_DATA_DIR;
	assert.ok(dataDir && /^flihub-pbtest-/.test(path.basename(dataDir)));
	const db = new DatabaseSync(path.join(dataDir, 'data.db'));
	try {
		const balance = db.prepare(`
			SELECT amountCents - COALESCE((
				SELECT SUM(amountCents) FROM funding_pledge_payments WHERE pledge = funding_pledges.id
			), 0) AS outstanding
			FROM funding_pledges WHERE id = ?
		`);
		const assertBalances = (localOutstanding, foreignOutstanding) => {
			assert.equal(balance.get(local.pledge.id).outstanding, localOutstanding);
			assert.equal(balance.get(foreign.pledge.id).outstanding, foreignOutstanding);
		};

		const payments = local.owner.collection('funding_pledge_payments');
		const payment = {
			organization: local.organization,
			pledge: local.pledge.id,
			amountCents: 4_000,
			method: 'check',
			receivedOn: '2026-11-02'
		};

		assertBalances(10_000, 10_000);
		const saved = await payments.create(payment);
		assert.equal(saved.organization, local.organization);
		assert.equal(saved.pledge, local.pledge.id);
		assert.equal(saved.amountCents, 4_000);
		assertBalances(6_000, 10_000);

		await assert.rejects(payments.create({ ...payment, amountCents: 6_001 }), {
			status: 400,
			message: 'Pledge payments cannot exceed the pledged amount.'
		});
		assertBalances(6_000, 10_000);

		await assert.rejects(payments.create({ ...payment, pledge: foreign.pledge.id }), {
			status: 400,
			message: 'Choose a pledge in this organization.'
		});
		assertBalances(6_000, 10_000);

		// Exercise the migrated database constraints without the request hook.
		// Roll back even if a regression allows an insert.
		const insert = db.prepare(`
			INSERT INTO funding_pledge_payments
				(id, organization, pledge, recordedBy, amountCents, method, receivedOn)
			VALUES (?, ?, ?, ?, ?, ?, ?)
		`);
		db.exec('BEGIN');
		try {
			const insertPayment = (pledge, amountCents) =>
				insert.run(
					'fixturepayment1',
					local.organization,
					pledge,
					saved.recordedBy,
					amountCents,
					payment.method,
					payment.receivedOn
				);

			assert.throws(
				() => insertPayment(local.pledge.id, 6_001),
				/Pledge payments cannot exceed the pledged amount/
			);
			assertBalances(6_000, 10_000);

			assert.throws(
				() => insertPayment(foreign.pledge.id, 4_000),
				/Pledge payment must belong to the same organization as its pledge/
			);
			assertBalances(6_000, 10_000);
		} finally {
			db.exec('ROLLBACK');
		}
	} finally {
		db.close();
	}
});
