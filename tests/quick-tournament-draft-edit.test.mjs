import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { createServer } from 'vite';

const draftModule = await import('../src/lib/tournament-drafts.ts');

const {
	normalizeTournamentDraftSelection,
	normalizeTournamentDraftRecord,
	buildTournamentDraftSentence
} = draftModule;

test('quick tournament draft selection normalizes and preserves planned capacity for edits', () => {
	const result = normalizeTournamentDraftSelection({
		template: 'disc-golf',
		teamCount: '12',
		athletesPerTeam: '2',
		requireBalancedTeams: 'true',
		groupTeams: 'true',
		includePurse: 'true',
		includeFantasy: 'true'
	});

	assert.equal(result.selection.template, 'disc-golf');
	assert.equal(result.selection.teamCount, 12);
	assert.equal(result.selection.athletesPerTeam, 2);
	assert.equal(result.plan.plannedAthleteSlots, 24);
	assert.equal(result.plan.actualRegistrations, 0);
	assert.equal(result.selection.includeFantasy, true);
	assert.equal('includeFantasy' in result.plan, false);
	assert.deepEqual(normalizeTournamentDraftRecord(result).selection, result.selection);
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

const vite = await createServer({
	configFile: false,
	plugins: [svelte()],
	resolve: {
		alias: {
			$lib: fileURLToPath(new URL('../src/lib', import.meta.url)),
			'$app/forms': fileURLToPath(
				new URL('../node_modules/@sveltejs/kit/src/runtime/app/forms/server.js', import.meta.url)
			)
		}
	},
	server: { middlewareMode: true, watch: null, ws: false },
	appType: 'custom'
});
test.after(() => vite.close());

const { default: QuickTournamentSetup, previewFantasyEligibility } = await vite.ssrLoadModule(
	'/src/lib/components/QuickTournamentSetup.svelte'
);

test('fantasy preview evaluates planned capacity and division mix independently of tournament grouping', () => {
	const plan = { teamCount: 12, athletesPerTeam: 2, requireBalancedTeams: true };

	const supported = previewFantasyEligibility(plan);
	assert.equal(supported.status, 'Supported');
	assert.match(supported.reason, /up to 6 fantasy seats/);
	assert.deepEqual(
		previewFantasyEligibility({ ...plan, groupTeams: false, includePurse: true }),
		supported
	);
	assert.match(
		previewFantasyEligibility({ ...plan, teamCount: 4 }).reason,
		/up to 2 fantasy seats/
	);
	assert.match(
		previewFantasyEligibility({ ...plan, teamCount: 64 }).reason,
		/up to 12 fantasy seats/
	);

	const waiting = previewFantasyEligibility({ ...plan, requireBalancedTeams: false });
	assert.equal(waiting.status, 'Waiting on prerequisites');
	assert.match(waiting.reason, /Confirm the MPO and FPO lineup counts/);

	const tooSmall = previewFantasyEligibility({
		teamCount: 7,
		athletesPerTeam: 1,
		requireBalancedTeams: false
	});
	assert.equal(tooSmall.status, 'Incompatible');
	assert.match(tooSmall.reason, /8 distinct athletes \(4 MPO and 4 FPO\)/);

	const invalidComposition = previewFantasyEligibility({ ...plan, athletesPerTeam: 3 });
	assert.equal(invalidComposition.status, 'Incompatible');
	assert.match(invalidComposition.reason, /Balanced team composition is only valid/);
});

test('Quick Setup confirms successful saves and renders the selected draft immediately', async () => {
	const { render } = await vite.ssrLoadModule('svelte/server');
	const saved = normalizeTournamentDraftRecord({
		id: 'saved-draft',
		selection: { teamCount: 8, groupTeams: false, includePurse: true, includeFantasy: true }
	});
	const previous = normalizeTournamentDraftRecord({
		id: saved.id,
		selection: { teamCount: 12 }
	});

	for (const [form, drafts] of [
		[{ draftCreated: true, draft: saved }, []],
		[{ draftUpdated: true, draft: saved }, [previous]]
	]) {
		const { body } = await render(QuickTournamentSetup, { props: { form, drafts } });
		assert.match(body, /role="status" aria-atomic="true"[^>]*>[\s\S]*?Draft saved/);
		assert.match(body, /8 teams[\s\S]*?Editing/);
		assert.match(body, /name="draftId" value="saved-draft"/);
		assert.match(body, /name="teamCount" value="8"/);
		assert.match(body, /name="groupTeams" value="false"/);
		assert.match(body, /name="includePurse" value="true"/);
		assert.match(body, /name="includeFantasy" value="true"/);
		assert.match(body, /up to 4 fantasy seats/);
		assert.doesNotMatch(body, /12 teams/);
	}

	for (const form of [null, { draft: saved }, { draft: null, message: 'Save failed' }]) {
		const { body } = await render(QuickTournamentSetup, { props: { form, drafts: [previous] } });
		assert.doesNotMatch(body, /Draft saved/);
		assert.match(
			body,
			/<legend[^>]*>Fantasy preview<\/legend>\s*<label[^>]*text-lg[^>]*>\s*<input type="checkbox"[^>]*>[\s\S]*?lucide-crown[\s\S]*?Include fantasy\s*<\/label>/
		);
		assert.match(body, /name="includeFantasy" value="false"/);
		assert.doesNotMatch(body, /up to \d+ fantasy seats/);
	}
});
