import { knowledgeCandidateFrom, type KnowledgeRecord } from './contracts.ts';

type Action = 'submit' | 'verify' | 'approve' | 'reject' | 'correct';

export interface KnowledgeDecision {
	readonly action: Action;
	readonly actorId: string;
	readonly record: KnowledgeRecord;
}

export interface KnowledgeState {
	readonly history: readonly KnowledgeDecision[];
	readonly latest: KnowledgeRecord;
	readonly approved: KnowledgeRecord | null;
	readonly superseded: readonly KnowledgeRecord[];
}

// Server dependencies only. Resolve current identity and authorize this action
// against the complete record on every call. Null denies access.
export interface KnowledgeBoundary {
	authorize(
		action: Action,
		record: KnowledgeRecord
	): {
		actorId: string;
		kind: 'human' | 'ai' | 'system';
	} | null;
	evidence(action: 'verify' | 'reject', record: KnowledgeRecord): string | null;
}

function snapshot(input: unknown): KnowledgeRecord {
	const record = knowledgeCandidateFrom(input)?.record;
	if (!record) throw new Error('Invalid knowledge record');
	Object.freeze(record.source);
	Object.freeze(record.scope);
	Object.freeze(record.purpose);
	Object.freeze(record.review);
	return Object.freeze(record);
}

/** One ephemeral revision chain. Only server-held snapshot identities can advance it. */
export function createKnowledgeLifecycle(boundary: KnowledgeBoundary) {
	let current: KnowledgeState | null = null;

	function commit(
		action: Action,
		expected: KnowledgeState | null,
		target: KnowledgeRecord,
		reviewed?: () => KnowledgeRecord
	) {
		const actor = boundary.authorize(action, target);
		if (
			!actor ||
			actor.kind !== 'human' ||
			typeof actor.actorId !== 'string' ||
			!actor.actorId.trim()
		)
			throw new Error('Knowledge action denied');

		const record = reviewed ? reviewed() : target;
		const decision = Object.freeze({ action, actorId: actor.actorId, record });
		const approved = expected?.approved ?? null;
		const superseded = expected?.superseded ?? [];
		const next: KnowledgeState = Object.freeze({
			history: Object.freeze([...(expected?.history ?? []), decision]),
			latest: record,
			approved: action === 'approve' ? record : approved,
			superseded: Object.freeze(
				action === 'approve' && approved ? [...superseded, approved] : superseded
			)
		});
		// Recheck after all external callbacks, including reentrant calls.
		if (expected !== current) throw new Error('Stale knowledge decision');
		current = next;
		return next;
	}

	function candidate(input: unknown) {
		const record = snapshot(input);
		if (record.review.verification !== 'unverified') throw new Error('Review claims prohibited');
		return record;
	}

	function requireCurrent(expected: KnowledgeState) {
		if (!current || expected !== current) throw new Error('Stale knowledge decision');
		return current.latest;
	}

	function pending(expected: KnowledgeState) {
		const record = requireCurrent(expected);
		if (record.review.approval !== 'pending') throw new Error('Review closed');
		return record;
	}

	return {
		submit(input: unknown) {
			const record = candidate(input);
			if (record.version !== 1 || record.correctsVersion !== null)
				throw new Error('Invalid initial version');
			return commit('submit', null, record);
		},
		verify(expected: KnowledgeState) {
			const record = pending(expected);
			if (record.review.verification !== 'unverified' || record.source.kind === 'ai')
				throw new Error('Cannot verify this source or review');

			return commit('verify', expected, record, () =>
				snapshot({
					...record,
					review: {
						verification: 'verified',
						approval: 'pending',
						evidence: boundary.evidence('verify', record)
					}
				})
			);
		},
		approve(expected: KnowledgeState) {
			const record = pending(expected);
			if (record.review.verification !== 'verified') throw new Error('Verification required');
			return commit('approve', expected, record, () =>
				snapshot({
					...record,
					review: { ...record.review, approval: 'approved' }
				})
			);
		},
		reject(expected: KnowledgeState) {
			const record = pending(expected);
			return commit('reject', expected, record, () => {
				const review =
					record.review.verification === 'verified'
						? { ...record.review, approval: 'rejected' }
						: {
								verification: 'disputed',
								approval: 'rejected',
								evidence: boundary.evidence('reject', record)
							};
				return snapshot({ ...record, review });
			});
		},
		correct(expected: KnowledgeState, input: unknown) {
			const prior = requireCurrent(expected);
			const record = candidate(input);
			if (
				prior.review.approval === 'pending' ||
				record.id !== prior.id ||
				record.version !== prior.version + 1 ||
				record.correctsVersion !== (expected.approved ?? prior).version ||
				record.category !== prior.category ||
				JSON.stringify(record.scope) !== JSON.stringify(prior.scope) ||
				JSON.stringify(record.purpose) !== JSON.stringify(prior.purpose)
			)
				throw new Error('Conflicting knowledge correction');
			return commit('correct', expected, record);
		}
	};
}
