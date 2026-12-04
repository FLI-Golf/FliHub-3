<script module lang="ts">
	import {
		normalizeTournamentDraftSelection,
		type TournamentDraftRecord
	} from '$lib/tournament-drafts';

	export function savedTournamentDraft(form: unknown) {
		if (!form || typeof form !== 'object' || !('draft' in form) || !form.draft) return null;
		if (
			('draftCreated' in form && form.draftCreated === true) ||
			('draftUpdated' in form && form.draftUpdated === true)
		) {
			return form.draft as TournamentDraftRecord;
		}
		return null;
	}

	// PocketBase's fantasy creation rules allow 2–12 seats and require two
	// distinct athletes of each division per approved participant.
	const minimumFantasySeats = 2;
	const maximumFantasySeats = 12;
	const athletesPerDivisionPerSeat = 2;
	const minimumDivisionSlots = minimumFantasySeats * athletesPerDivisionPerSeat;
	const minimumAthleteSlots = minimumDivisionSlots * 2;

	export function previewFantasyEligibility(input: Record<string, unknown>) {
		let tournament;
		try {
			tournament = normalizeTournamentDraftSelection(input);
		} catch (error) {
			if (!(error instanceof Error)) throw error;
			return { status: 'Incompatible', reason: error.message };
		}

		const { selection, plan } = tournament;
		if (plan.plannedAthleteSlots < minimumAthleteSlots) {
			return {
				status: 'Incompatible',
				reason: `This plan has ${plan.plannedAthleteSlots} athlete slots. The smallest fantasy draft needs ${minimumAthleteSlots} distinct athletes (${minimumDivisionSlots} MPO and ${minimumDivisionSlots} FPO) for ${minimumFantasySeats} seats.`
			};
		}

		if (!selection.requireBalancedTeams) {
			return {
				status: 'Waiting on prerequisites',
				reason: `Confirm the MPO and FPO lineup counts. Even a ${minimumFantasySeats}-seat draft needs at least ${minimumDivisionSlots} eligible athletes in each division.`
			};
		}

		const supportedSeats = Math.min(
			maximumFantasySeats,
			Math.floor(selection.teamCount / athletesPerDivisionPerSeat)
		);
		return {
			status: 'Supported',
			reason: `If the planned balanced teams are filled and assigned to active event groups, their division mix can supply up to ${supportedSeats} fantasy seats.`
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import { CheckCircle2, Crown, Sparkles, UserRoundPlus, Users } from 'lucide-svelte';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import {
		TOURNAMENT_DRAFT_TEMPLATE,
		buildTournamentDraftSentence,
		type TournamentDraftSelection
	} from '$lib/tournament-drafts';

	let {
		form,
		drafts = [],
		onDraftSubmit
	}: { form: unknown; drafts?: TournamentDraftRecord[]; onDraftSubmit?: SubmitFunction } = $props();

	const defaultSelection: TournamentDraftSelection = {
		template: TOURNAMENT_DRAFT_TEMPLATE,
		teamCount: 12,
		athletesPerTeam: 2,
		requireBalancedTeams: true,
		groupTeams: true,
		includePurse: false,
		includeFantasy: false
	};
	const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

	const savedDraft = $derived(savedTournamentDraft(form));
	const draftsList = $derived.by(() => {
		const records = Array.isArray(drafts) ? (drafts as TournamentDraftRecord[]) : [];
		if (!savedDraft) return records;
		if (records.some((draft) => draft.id === savedDraft.id)) {
			return records.map((draft) => (draft.id === savedDraft.id ? savedDraft : draft));
		}
		return [savedDraft, ...records];
	});
	const initialDraft = untrack(() => savedDraft ?? draftsList[0]);
	const initialSelection = initialDraft?.selection ?? defaultSelection;
	let teamCount = $state(initialSelection.teamCount);
	let athletesPerTeam = $state(initialSelection.athletesPerTeam);
	let requireBalancedTeams = $state(initialSelection.requireBalancedTeams);
	let groupTeams = $state(initialSelection.groupTeams);
	let includePurse = $state(initialSelection.includePurse);
	let includeFantasy = $state(initialSelection.includeFantasy);
	let editingDraftId = $state<string | null>(initialDraft?.id ?? null);
	let dismissedSave = $state.raw<TournamentDraftRecord | null>(null);
	const confirmedDraft = $derived(savedDraft !== dismissedSave ? savedDraft : null);

	const safeTeamCount = $derived(clamp(Number.isFinite(teamCount) ? teamCount : 12, 1, 64));
	const safeAthletesPerTeam = $derived(
		clamp(Number.isFinite(athletesPerTeam) ? athletesPerTeam : 2, 1, 12)
	);
	const plannedAthleteSlots = $derived(safeTeamCount * safeAthletesPerTeam);
	const selection = $derived({
		template: TOURNAMENT_DRAFT_TEMPLATE,
		teamCount: safeTeamCount,
		athletesPerTeam: safeAthletesPerTeam,
		requireBalancedTeams,
		groupTeams,
		includePurse
	});
	const sentence = $derived(buildTournamentDraftSentence(selection));
	const fantasyPreview = $derived(includeFantasy ? previewFantasyEligibility(selection) : null);

	function applyDraftSelection(draft: TournamentDraftRecord | null | undefined) {
		if (!draft?.selection) return;
		teamCount = Number(draft.selection.teamCount ?? defaultSelection.teamCount);
		athletesPerTeam = Number(draft.selection.athletesPerTeam ?? defaultSelection.athletesPerTeam);
		requireBalancedTeams = Boolean(draft.selection.requireBalancedTeams ?? true);
		groupTeams = Boolean(draft.selection.groupTeams ?? true);
		includePurse = Boolean(draft.selection.includePurse ?? false);
		includeFantasy = draft.selection.includeFantasy ?? defaultSelection.includeFantasy;
		editingDraftId = draft.id ?? null;
	}

	function openDraft(draft: TournamentDraftRecord) {
		if (draft.id !== editingDraftId) dismissedSave = savedDraft;
		applyDraftSelection(draft);
	}

	function resetDraftForm() {
		dismissedSave = savedDraft;
		editingDraftId = null;
		teamCount = defaultSelection.teamCount;
		athletesPerTeam = defaultSelection.athletesPerTeam;
		requireBalancedTeams = defaultSelection.requireBalancedTeams;
		groupTeams = defaultSelection.groupTeams;
		includePurse = defaultSelection.includePurse;
		includeFantasy = defaultSelection.includeFantasy;
	}

	$effect(() => {
		if (savedDraft) {
			applyDraftSelection(savedDraft);
			return;
		}
		if (!untrack(() => editingDraftId) && draftsList.length > 0) {
			const first = draftsList[0];
			if (first?.selection) {
				applyDraftSelection(first);
			}
		}
	});
</script>

<section
	class="rounded-xl border-2 border-amber-200 bg-amber-50/60 p-4 text-amber-950 shadow-sm"
	aria-label="Quick tournament setup"
>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2">
			<Sparkles class="size-5 shrink-0" aria-hidden="true" />
			<h3 class="text-lg font-semibold">Quick tournament setup</h3>
		</div>
		<Badge variant="secondary" class="border-amber-300 bg-amber-100 text-amber-900">
			Preview + draft
		</Badge>
	</div>

	<p class="mt-3 text-sm text-amber-900/80">
		This disc golf draft keeps the planned capacity separate from actual registrations and does not
		create teams, athletes, registrations, or event assignments.
	</p>

	<div class="mt-5 rounded-xl border border-amber-200 bg-white/70 p-4 shadow-sm">
		<p class="text-lg leading-relaxed font-medium">{sentence}</p>
	</div>

	{#if draftsList.length > 0}
		<div class="mt-5 rounded-lg border border-amber-200 bg-white/70 p-4">
			<div class="flex items-center justify-between gap-3">
				<h4 class="text-sm font-semibold tracking-wide text-amber-800 uppercase">Saved drafts</h4>
				<button
					type="button"
					class="text-sm font-medium text-amber-800 underline-offset-2 hover:underline"
					onclick={resetDraftForm}
				>
					New plan
				</button>
			</div>
			<div class="mt-3 grid gap-2">
				{#each draftsList as draft (draft.id)}
					<button
						type="button"
						class="rounded-md border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-950 transition hover:border-amber-300 hover:bg-amber-100"
						onclick={() => openDraft(draft)}
					>
						<div class="flex items-center justify-between gap-2">
							<span class="font-medium">{draft.selection.teamCount} teams</span>
							{#if editingDraftId === draft.id}
								<span
									class="rounded-full bg-amber-700 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase"
								>
									Editing
								</span>
							{/if}
						</div>
						<p class="mt-2 leading-relaxed text-amber-900/80">{draft.sentence}</p>
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<div class="mt-5 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
		<div class="grid gap-3 sm:grid-cols-2">
			<label class="grid gap-1.5 text-sm font-medium">
				<span>Teams</span>
				<Input
					type="number"
					min={1}
					max={64}
					value={safeTeamCount}
					oninput={(event) => {
						const value = Number(event.currentTarget.value);
						teamCount = clamp(Number.isFinite(value) ? value : 12, 1, 64);
					}}
					class="min-h-11"
				/>
			</label>
			<label class="grid gap-1.5 text-sm font-medium">
				<span>Athletes per team</span>
				<Input
					type="number"
					min={1}
					max={12}
					value={safeAthletesPerTeam}
					oninput={(event) => {
						const value = Number(event.currentTarget.value);
						athletesPerTeam = clamp(Number.isFinite(value) ? value : 2, 1, 12);
					}}
					class="min-h-11"
				/>
			</label>
		</div>

		<div class="grid gap-3">
			<label
				class="flex items-center gap-3 rounded-md border border-amber-200 bg-white/75 px-3 py-2 text-sm font-medium"
			>
				<input
					type="checkbox"
					bind:checked={requireBalancedTeams}
					class="size-4 accent-amber-700"
				/>
				Require one male and one female athlete per team
			</label>
			<label
				class="flex items-center gap-3 rounded-md border border-amber-200 bg-white/75 px-3 py-2 text-sm font-medium"
			>
				<input type="checkbox" bind:checked={groupTeams} class="size-4 accent-amber-700" />
				Organize the tournament into groups of two teams
			</label>
			<label
				class="flex items-center gap-3 rounded-md border border-amber-200 bg-white/75 px-3 py-2 text-sm font-medium"
			>
				<input type="checkbox" bind:checked={includePurse} class="size-4 accent-amber-700" />
				Include a prize purse
			</label>
		</div>
	</div>

	<div class="mt-5 grid gap-3 sm:grid-cols-2">
		<div class="rounded-lg border border-amber-200 bg-amber-100/60 p-3">
			<div class="flex items-center gap-2 text-sm font-medium text-amber-900">
				<Users class="size-4" aria-hidden="true" />
				Planned athlete slots
			</div>
			<p class="mt-2 text-2xl font-semibold text-amber-950">{plannedAthleteSlots}</p>
		</div>
		<div class="rounded-lg border border-slate-200 bg-slate-100/80 p-3">
			<div class="flex items-center gap-2 text-sm font-medium text-slate-700">
				<UserRoundPlus class="size-4" aria-hidden="true" />
				Actual registrations
			</div>
			<p class="mt-2 text-2xl font-semibold text-slate-900">Not yet set</p>
		</div>
	</div>

	<fieldset class="mt-4 rounded-lg border border-amber-200 bg-white/75 px-3 pb-3">
		<legend class="px-1 text-sm font-semibold">Fantasy preview</legend>
		<label class="flex min-h-11 items-center gap-3 text-lg font-semibold">
			<input type="checkbox" bind:checked={includeFantasy} class="size-4 accent-amber-700" />
			<Crown class="size-5 shrink-0 text-amber-700" aria-hidden="true" />
			Include fantasy
		</label>
		<div role="status" aria-atomic="true">
			{#if fantasyPreview}
				<div class="space-y-1 border-t border-amber-200 pt-2 text-sm">
					<p class="font-semibold">{fantasyPreview.status}</p>
					<p>{fantasyPreview.reason}</p>
					<p>
						Each fantasy participant drafts a roster of 2 MPO and 2 FPO athletes. Draft readiness
						requires an eligible event, enough active group athletes in each division, and approval
						for every seat in the fantasy league.
					</p>
				</div>
			{/if}
		</div>
	</fieldset>

	<form
		method="POST"
		action={editingDraftId ? '?/updateTournamentDraft' : '?/createTournamentDraft'}
		use:enhance={onDraftSubmit}
		class="mt-5"
	>
		{#if editingDraftId}
			<input type="hidden" name="draftId" value={editingDraftId} />
		{/if}
		<input type="hidden" name="template" value={TOURNAMENT_DRAFT_TEMPLATE} />
		<input type="hidden" name="teamCount" value={safeTeamCount} />
		<input type="hidden" name="athletesPerTeam" value={safeAthletesPerTeam} />
		<input type="hidden" name="requireBalancedTeams" value={String(requireBalancedTeams)} />
		<input type="hidden" name="groupTeams" value={String(groupTeams)} />
		<input type="hidden" name="includePurse" value={String(includePurse)} />
		<input type="hidden" name="includeFantasy" value={String(includeFantasy)} />
		<input type="hidden" name="sentence" value={sentence} />
		<Button type="submit" class="w-fit bg-amber-700 text-white hover:bg-amber-800">
			<CheckCircle2 class="mr-2 size-4" aria-hidden="true" />
			{editingDraftId ? 'Save changes' : 'Create tournament draft'}
		</Button>
	</form>

	{#if confirmedDraft}
		<div class="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
			<div role="status" aria-atomic="true">
				<h4 class="flex items-center gap-2 font-semibold">
					<CheckCircle2 class="size-5 shrink-0" aria-hidden="true" />
					Draft saved
				</h4>
				<p class="mt-2 text-sm leading-relaxed">{confirmedDraft.sentence}</p>
			</div>
			<dl class="mt-3 grid gap-2 text-sm sm:grid-cols-2">
				<div>
					<dt class="text-emerald-700">Template</dt>
					<dd class="font-medium">{confirmedDraft.template}</dd>
				</div>
				<div>
					<dt class="text-emerald-700">Teams</dt>
					<dd class="font-medium">{confirmedDraft.selection.teamCount}</dd>
				</div>
				<div>
					<dt class="text-emerald-700">Athletes per team</dt>
					<dd class="font-medium">{confirmedDraft.selection.athletesPerTeam}</dd>
				</div>
				<div>
					<dt class="text-emerald-700">Planned slots</dt>
					<dd class="font-medium">{confirmedDraft.plan.plannedAthleteSlots}</dd>
				</div>
			</dl>
		</div>
	{/if}
</section>
