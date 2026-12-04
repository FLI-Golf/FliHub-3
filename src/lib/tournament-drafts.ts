export const TOURNAMENT_DRAFT_TEMPLATE = 'disc-golf';

export type TournamentDraftSelection = {
	template: 'disc-golf';
	teamCount: number;
	athletesPerTeam: number;
	requireBalancedTeams: boolean;
	groupTeams: boolean;
	includePurse: boolean;
	includeFantasy: boolean;
};

export type TournamentDraftPlan = {
	template: 'disc-golf';
	activity: 'disc-golf';
	teamCount: number;
	athletesPerTeam: number;
	plannedAthleteSlots: number;
	requireBalancedTeams: boolean;
	groupTeams: boolean;
	includePurse: boolean;
	actualRegistrations: number;
	plannedCapacitySeparateFromRegistrations: true;
};

export type TournamentDraftRecord = {
	id: string;
	created?: string;
	sentence: string;
	template: string;
	selection: TournamentDraftSelection;
	plan: TournamentDraftPlan;
};

export function buildTournamentDraftSentence(selection: {
	template: string;
	teamCount: number;
	athletesPerTeam: number;
	requireBalancedTeams: boolean;
	groupTeams: boolean;
	includePurse: boolean;
}) {
	const article = /^8|^18|^80|^81|^88|^89$/.test(String(selection.teamCount)) ? 'an' : 'a';
	const slotCount = selection.teamCount * selection.athletesPerTeam;
	const athleteLabel = selection.athletesPerTeam === 1 ? 'athlete' : 'athletes';
	const slotLabel = slotCount === 1 ? 'athlete slot' : 'athlete slots';
	const clauses: string[] = [
		`Plan ${article} ${selection.teamCount}-team tournament`,
		`with ${selection.athletesPerTeam} ${athleteLabel} per team`,
		`for ${slotCount} planned ${slotLabel}`
	];
	if (selection.groupTeams && selection.teamCount > 1) {
		const groupCount = Math.max(1, Math.round(selection.teamCount / 2));
		const groupLabel = groupCount === 1 ? 'group of two teams' : 'groups of two teams';
		clauses.push(`across ${groupCount} ${groupLabel}`);
	}
	if (selection.requireBalancedTeams && selection.athletesPerTeam === 2) {
		clauses.push('with one male and one female athlete per team');
	}
	if (selection.includePurse) {
		clauses.push('and include a prize purse');
	}
	return `${clauses.join(' ')}.`;
}

export function normalizeTournamentDraftSelection(input: Record<string, unknown>) {
	const template = String(input.template ?? TOURNAMENT_DRAFT_TEMPLATE);
	if (template !== TOURNAMENT_DRAFT_TEMPLATE) {
		throw new Error(
			'Only the disc-golf template is currently supported for quick tournament drafts.'
		);
	}
	const teamCount = Number(input.teamCount ?? 12);
	const athletesPerTeam = Number(input.athletesPerTeam ?? 2);
	const requireBalancedTeams = String(input.requireBalancedTeams ?? 'true') === 'true';
	const groupTeams = String(input.groupTeams ?? 'true') === 'true';
	const includePurse = String(input.includePurse ?? 'false') === 'true';
	const includeFantasy = String(input.includeFantasy ?? 'false') === 'true';
	if (!Number.isInteger(teamCount) || teamCount < 1 || teamCount > 64) {
		throw new Error('Use 1–64 teams for the quick tournament draft.');
	}
	if (!Number.isInteger(athletesPerTeam) || athletesPerTeam < 1 || athletesPerTeam > 12) {
		throw new Error('Use 1–12 athletes per team for the quick tournament draft.');
	}
	if (requireBalancedTeams && athletesPerTeam !== 2) {
		throw new Error(
			'Balanced team composition is only valid for the two-athlete disc-golf template.'
		);
	}
	const selection: TournamentDraftSelection = {
		template: TOURNAMENT_DRAFT_TEMPLATE,
		teamCount,
		athletesPerTeam,
		requireBalancedTeams,
		groupTeams,
		includePurse,
		includeFantasy
	};
	const plan: TournamentDraftPlan = {
		template: TOURNAMENT_DRAFT_TEMPLATE,
		activity: 'disc-golf',
		teamCount,
		athletesPerTeam,
		plannedAthleteSlots: teamCount * athletesPerTeam,
		requireBalancedTeams,
		groupTeams,
		includePurse,
		actualRegistrations: 0,
		plannedCapacitySeparateFromRegistrations: true
	};
	const sentence = buildTournamentDraftSentence(selection);
	return { selection, plan, sentence };
}

export function normalizeTournamentDraftRecord(
	record: Record<string, unknown> | null | undefined
): TournamentDraftRecord {
	const selection =
		typeof record?.selection === 'object' && record?.selection
			? (record.selection as Record<string, unknown>)
			: {};
	const plan =
		typeof record?.plan === 'object' && record?.plan
			? (record.plan as Record<string, unknown>)
			: {};
	const normalized = normalizeTournamentDraftSelection({
		template: String(selection.template ?? record?.template ?? TOURNAMENT_DRAFT_TEMPLATE),
		teamCount: Number(selection.teamCount ?? plan.teamCount ?? 12),
		athletesPerTeam: Number(selection.athletesPerTeam ?? plan.athletesPerTeam ?? 2),
		requireBalancedTeams:
			String(selection.requireBalancedTeams ?? plan.requireBalancedTeams ?? 'true') === 'true',
		groupTeams: String(selection.groupTeams ?? plan.groupTeams ?? 'true') === 'true',
		includePurse: String(selection.includePurse ?? plan.includePurse ?? 'false') === 'true',
		includeFantasy: selection.includeFantasy
	});
	return {
		id: String(record?.id ?? ''),
		created: String(record?.created ?? ''),
		template: String(record?.template ?? normalized.selection.template),
		sentence: String(record?.sentence ?? normalized.sentence),
		selection: normalized.selection,
		plan: normalized.plan
	};
}
