import test from 'node:test';
import assert from 'node:assert/strict';

const draftModule = await import('../src/lib/tournament-drafts.ts');

const { normalizeTournamentDraftSelection, buildTournamentDraftSentence } = draftModule;

test('quick tournament draft selection normalizes and preserves planned capacity for edits', () => {
	const result = normalizeTournamentDraftSelection({
		template: 'disc-golf',
		teamCount: '12',
		athletesPerTeam: '2',
		requireBalancedTeams: 'true',
		groupTeams: 'true',
		includePurse: 'true'
	});

	assert.equal(result.selection.template, 'disc-golf');
	assert.equal(result.selection.teamCount, 12);
	assert.equal(result.selection.athletesPerTeam, 2);
	assert.equal(result.plan.plannedAthleteSlots, 24);
	assert.equal(result.plan.actualRegistrations, 0);
	assert.match(result.sentence, /Plan a 12-team tournament/);
	assert.match(result.sentence, /include a prize purse/);
	assert.equal(
		buildTournamentDraftSentence({
			template: 'disc-golf',
			teamCount: 8,
			athletesPerTeam: 2,
			requireBalancedTeams: true,
			groupTeams: true,
			includePurse: false
		}),
		'Plan an 8-team tournament with 2 athletes per team for 16 planned athlete slots across 4 groups of two teams with one male and one female athlete per team.'
	);
	assert.equal(
		buildTournamentDraftSentence({
			template: 'disc-golf',
			teamCount: 1,
			athletesPerTeam: 1,
			requireBalancedTeams: false,
			groupTeams: false,
			includePurse: false
		}),
		'Plan a 1-team tournament with 1 athlete per team for 1 planned athlete slot.'
	);
});
