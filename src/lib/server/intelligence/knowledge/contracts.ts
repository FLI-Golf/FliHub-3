import type { ApplicationCapabilityId, ApplicationObjective } from '../application/contracts.ts';
import { getApplicationCapability } from '../application/capabilities.ts';
import { isApplicationObjective } from '../application/validation.ts';

export type KnowledgeScope =
	| { readonly kind: 'platform' }
	| { readonly kind: 'organization'; readonly organizationId: string }
	| { readonly kind: 'activity'; readonly organizationId: string; readonly activityId: string };

export type KnowledgePurpose =
	| { readonly kind: 'development' }
	| {
			readonly kind: 'application';
			readonly objective: ApplicationObjective;
			readonly capability: ApplicationCapabilityId;
	  };

export interface KnowledgeSource {
	readonly kind: 'document' | 'human' | 'system' | 'ai';
	readonly reference: string;
	readonly revision: string;
}

export type KnowledgeReview =
	| { readonly verification: 'unverified'; readonly approval: 'pending'; readonly evidence: null }
	| { readonly verification: 'disputed'; readonly approval: 'rejected'; readonly evidence: string }
	| {
			readonly verification: 'verified';
			readonly approval: 'pending' | 'approved' | 'rejected';
			readonly evidence: string;
	  };

export interface KnowledgeRecord {
	readonly id: string;
	readonly version: number;
	readonly correctsVersion: number | null;
	readonly category: 'fact' | 'rule' | 'guidance';
	readonly statement: string;
	readonly source: KnowledgeSource;
	readonly scope: KnowledgeScope;
	readonly purpose: KnowledgePurpose;
	readonly review: KnowledgeReview;
}

// A review describes the enclosing revision only. Neither review metadata nor
// a requested scope proves anything about the source, actor or access rights.
export interface KnowledgeCandidate {
	readonly trust: 'untrusted';
	readonly record: KnowledgeRecord;
}

// Snapshot own data properties before validation. Never evaluate input getters.
function fields(value: unknown, ...keys: string[]): Record<string, unknown> | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
	const prototype = Object.getPrototypeOf(value);
	if (prototype !== null && prototype !== Object.prototype) return null;
	const descriptors = Object.getOwnPropertyDescriptors(value);
	if (Reflect.ownKeys(descriptors).length !== keys.length) return null;
	const result: Record<string, unknown> = {};
	for (const key of keys) {
		const descriptor = descriptors[key];
		if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return null;
		result[key] = descriptor.value;
	}
	return result;
}

function identifier(value: unknown): value is string {
	return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value);
}

function scopeFrom(value: unknown): KnowledgeScope | null {
	const platform = fields(value, 'kind');
	if (platform?.kind === 'platform') return { kind: 'platform' };
	const organization = fields(value, 'kind', 'organizationId');
	if (organization?.kind === 'organization' && identifier(organization.organizationId))
		return { kind: 'organization', organizationId: organization.organizationId };
	const activity = fields(value, 'kind', 'organizationId', 'activityId');
	if (
		activity?.kind === 'activity' &&
		identifier(activity.organizationId) &&
		identifier(activity.activityId)
	)
		return {
			kind: 'activity',
			organizationId: activity.organizationId,
			activityId: activity.activityId
		};
	return null;
}

function purposeFrom(value: unknown): KnowledgePurpose | null {
	if (fields(value, 'kind')?.kind === 'development') return { kind: 'development' };
	const application = fields(value, 'kind', 'objective', 'capability');
	if (application?.kind !== 'application' || !isApplicationObjective(application.objective))
		return null;
	const capability = getApplicationCapability(application.capability);
	if (!capability?.objectives.includes(application.objective)) return null;
	return { kind: 'application', objective: application.objective, capability: capability.id };
}

function sourceFrom(value: unknown): KnowledgeSource | null {
	const source = fields(value, 'kind', 'reference', 'revision');
	if (!source) return null;
	const { kind, reference, revision } = source;
	if (kind !== 'document' && kind !== 'human' && kind !== 'system' && kind !== 'ai') return null;
	return identifier(reference) && identifier(revision) ? { kind, reference, revision } : null;
}

function reviewFrom(value: unknown, source: KnowledgeSource): KnowledgeReview | null {
	const review = fields(value, 'verification', 'approval', 'evidence');
	if (!review) return null;
	const { verification, approval, evidence } = review;
	if (verification === 'unverified' && approval === 'pending' && evidence === null)
		return { verification, approval, evidence };
	if (!identifier(evidence)) return null;
	if (verification === 'disputed' && approval === 'rejected')
		return { verification, approval, evidence };
	if (
		source.kind !== 'ai' &&
		verification === 'verified' &&
		(approval === 'pending' || approval === 'approved' || approval === 'rejected')
	)
		return { verification, approval, evidence };
	return null;
}

/** Parse metadata only. Correction targets refer to earlier versions of the same ID.
 * Existence, evidence authenticity and authorization require independent server checks.
 */
export function knowledgeCandidateFrom(value: unknown): KnowledgeCandidate | null {
	try {
		const input = fields(
			value,
			'id',
			'version',
			'correctsVersion',
			'category',
			'statement',
			'source',
			'scope',
			'purpose',
			'review'
		);
		if (!input) return null;
		const { id, version, correctsVersion, category, statement } = input;
		if (
			!identifier(id) ||
			typeof version !== 'number' ||
			!Number.isSafeInteger(version) ||
			version < 1
		)
			return null;
		if (
			correctsVersion !== null &&
			(typeof correctsVersion !== 'number' ||
				!Number.isSafeInteger(correctsVersion) ||
				correctsVersion < 1 ||
				correctsVersion >= version)
		)
			return null;
		if (category !== 'fact' && category !== 'rule' && category !== 'guidance') return null;
		if (
			typeof statement !== 'string' ||
			statement.length > 2000 ||
			!statement.trim() ||
			/\p{Cc}/u.test(statement)
		)
			return null;
		const source = sourceFrom(input.source);
		const scope = scopeFrom(input.scope);
		const purpose = purposeFrom(input.purpose);
		if (!source || !scope || !purpose) return null;
		const review = reviewFrom(input.review, source);
		if (!review) return null;
		return {
			trust: 'untrusted',
			record: { id, version, correctsVersion, category, statement, source, scope, purpose, review }
		};
	} catch {
		// Hostile proxies can throw during reflection.
		return null;
	}
}
