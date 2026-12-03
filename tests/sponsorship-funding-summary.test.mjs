import assert from 'node:assert/strict';
import test from 'node:test';
import {
	summarizeAgreementFunding,
	summarizeSponsorshipFunding
} from '../src/lib/sponsorships/funding-summary.ts';

test('sponsorship funding keeps agreements and currencies separate across a receipt reversal', () => {
	const asOf = '2026-12-03';
	const conditions = new Map();
	const agreements = [
		{ id: 'a', sponsor: 'sponsor-1', currency: 'USD', amountCents: 100_000 },
		{ id: 'b', sponsor: 'sponsor-1', currency: 'USD', amountCents: 250_000 },
		{ id: 'c', sponsor: 'sponsor-1', currency: 'EUR', amountCents: 80_000 }
	];
	const installments = agreements.map(({ id, amountCents }) => ({
		id: `${id}-installment`,
		agreement: id,
		kind: 'installment',
		amountCents,
		entryDate: asOf
	}));
	const receipt = (id, agreement, amountCents) => ({
		id,
		agreement,
		kind: 'payment',
		amountCents,
		entryDate: '2026-12-01'
	});
	const receiptA1 = receipt('a-receipt-1', 'a', 40_000);
	const receiptA2 = receipt('a-receipt-2', 'a', 10_000);
	const receiptC = receipt('c-receipt-1', 'c', 20_000);
	const entries = [...installments, receiptA1, receiptA2, receiptC];

	const agreementBalance = (fundingEntries, id) =>
		summarizeAgreementFunding(
			fundingEntries.filter((entry) => entry.agreement === id),
			conditions.get(id),
			asOf
		);
	const totals = (currency, committed, received, due) => ({
		currency,
		committed,
		scheduled: committed,
		received,
		outstanding: due,
		dueNow: due,
		overdue: 0
	});

	const a = agreementBalance(entries, 'a');
	const b = agreementBalance(entries, 'b');
	assert.equal(a.received, 50_000);
	assert.equal(a.dueNow, 50_000);
	assert.equal(b.received, 0);
	assert.equal(b.dueNow, 250_000);

	const eur = totals('EUR', 80_000, 20_000, 60_000);
	assert.deepEqual(summarizeSponsorshipFunding(agreements, entries, conditions, asOf), [
		eur,
		totals('USD', 350_000, 50_000, 300_000)
	]);
	const partial = summarizeSponsorshipFunding(agreements, entries, conditions, asOf, 'partial');
	assert.deepEqual(
		partial.find(({ currency }) => currency === 'USD'),
		totals('USD', 100_000, 50_000, 50_000)
	);

	const reversal = {
		reason: 'Fixture receipt correction',
		recordedByName: 'Fixture operator',
		recordedBy: 'operator-1',
		created: '2026-12-02T12:00:00.000Z'
	};
	const reversedEntries = entries.map((entry) =>
		entry.id === receiptA1.id ? { ...entry, reversal: { ...reversal } } : entry
	);
	const adjustedA = agreementBalance(reversedEntries, 'a');
	assert.deepEqual(adjustedA.payments, [{ ...receiptA1, reversal }, receiptA2]);
	assert.equal(adjustedA.received, 10_000);
	assert.equal(adjustedA.dueNow, 90_000);
	assert.deepEqual(agreementBalance(reversedEntries, 'b'), b);
	assert.deepEqual(summarizeSponsorshipFunding(agreements, reversedEntries, conditions, asOf), [
		eur,
		totals('USD', 350_000, 10_000, 340_000)
	]);
});
