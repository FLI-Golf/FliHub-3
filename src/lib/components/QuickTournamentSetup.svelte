<script lang="ts">
	import { CheckCircle2, Sparkles, UserRoundPlus, Users } from 'lucide-svelte';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import {
		TOURNAMENT_DRAFT_TEMPLATE,
		buildTournamentDraftSentence,
		type TournamentDraftRecord,
		type TournamentDraftSelection
	} from '$lib/tournament-drafts';

	let { form, drafts = [] } = $props();

	const defaultSelection: TournamentDraftSelection = {
		template: TOURNAMENT_DRAFT_TEMPLATE,
		teamCount: 12,
		athletesPerTeam: 2,
		requireBalancedTeams: true,
		groupTeams: true,
		includePurse: false
	};
	const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

	let draftsList = $derived(Array.isArray(drafts) ? (drafts as TournamentDraftRecord[]) : []);
	let teamCount = $state(defaultSelection.teamCount);
	let athletesPerTeam = $state(defaultSelection.athletesPerTeam);
	let requireBalancedTeams = $state(defaultSelection.requireBalancedTeams);
	let groupTeams = $state(defaultSelection.groupTeams);
	let includePurse = $state(defaultSelection.includePurse);
	let editingDraftId = $state<string | null>(null);

	const safeTeamCount = $derived(clamp(Number.isFinite(teamCount) ? teamCount : 12, 1, 64));
	const safeAthletesPerTeam = $derived(
		clamp(Number.isFinite(athletesPerTeam) ? athletesPerTeam : 2, 1, 12)
	);
	const plannedAthleteSlots = $derived(safeTeamCount * safeAthletesPerTeam);
	const sentence = $derived.by(() =>
		buildTournamentDraftSentence({
			template: TOURNAMENT_DRAFT_TEMPLATE,
			teamCount: safeTeamCount,
			athletesPerTeam: safeAthletesPerTeam,
			requireBalancedTeams,
			groupTeams,
			includePurse
		})
	);

	const savedDraft = $derived.by(() => {
		if (!form || typeof form !== 'object' || !('draft' in form)) return null;
		const draft = form.draft;
		return draft && typeof draft === 'object' ? (draft as TournamentDraftRecord) : null;
	});

	function applyDraftSelection(draft: TournamentDraftRecord | null | undefined) {
		if (!draft?.selection) return;
		teamCount = Number(draft.selection.teamCount ?? defaultSelection.teamCount);
		athletesPerTeam = Number(draft.selection.athletesPerTeam ?? defaultSelection.athletesPerTeam);
		requireBalancedTeams = Boolean(draft.selection.requireBalancedTeams ?? true);
		groupTeams = Boolean(draft.selection.groupTeams ?? true);
		includePurse = Boolean(draft.selection.includePurse ?? false);
		editingDraftId = draft.id ?? null;
	}

	function openDraft(draft: TournamentDraftRecord) {
		applyDraftSelection(draft);
	}

	function resetDraftForm() {
		editingDraftId = null;
		teamCount = defaultSelection.teamCount;
		athletesPerTeam = defaultSelection.athletesPerTeam;
		requireBalancedTeams = defaultSelection.requireBalancedTeams;
		groupTeams = defaultSelection.groupTeams;
		includePurse = defaultSelection.includePurse;
	}

	$effect(() => {
		if (savedDraft) {
			applyDraftSelection(savedDraft);
			return;
		}
		if (!editingDraftId && draftsList.length > 0) {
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

	<form
		method="POST"
		action={editingDraftId ? '?/updateTournamentDraft' : '?/createTournamentDraft'}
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
		<input type="hidden" name="sentence" value={sentence} />
		<Button type="submit" class="w-fit bg-amber-700 text-white hover:bg-amber-800">
			<CheckCircle2 class="mr-2 size-4" aria-hidden="true" />
			{editingDraftId ? 'Save changes' : 'Create tournament draft'}
		</Button>
	</form>

	{#if savedDraft}
		<div class="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
			<div class="flex items-center justify-between gap-3">
				<h4 class="font-semibold">Saved draft</h4>
				<Badge variant="secondary" class="border-emerald-300 bg-emerald-100 text-emerald-900">
					Open
				</Badge>
			</div>
			<p class="mt-2 text-sm leading-relaxed">{savedDraft.sentence}</p>
			<dl class="mt-3 grid gap-2 text-sm sm:grid-cols-2">
				<div>
					<dt class="text-emerald-700">Template</dt>
					<dd class="font-medium">{savedDraft.template}</dd>
				</div>
				<div>
					<dt class="text-emerald-700">Teams</dt>
					<dd class="font-medium">{savedDraft.selection.teamCount}</dd>
				</div>
				<div>
					<dt class="text-emerald-700">Athletes per team</dt>
					<dd class="font-medium">{savedDraft.selection.athletesPerTeam}</dd>
				</div>
				<div>
					<dt class="text-emerald-700">Planned slots</dt>
					<dd class="font-medium">{savedDraft.plan.plannedAthleteSlots}</dd>
				</div>
			</dl>
		</div>
	{/if}
</section>
