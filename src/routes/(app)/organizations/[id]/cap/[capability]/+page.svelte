<script lang="ts">
	import { tick } from 'svelte';
	import type { SubmitFunction } from '$app/forms';
	import {
		ChevronDown as OperationsChevron,
		SlidersHorizontal as OperationsIcon
	} from 'lucide-svelte';
	import { resolve } from '$app/paths';
	import { Clock, Layers, Lock, Minus, Plus, ToggleRight } from 'lucide-svelte';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import * as Card from '$lib/components/ui/card/index.js';
	import ExpensesManager from '$lib/components/ExpensesManager.svelte';
	import SponsorsManager from '$lib/components/SponsorsManager.svelte';
	import SponsorshipDemoTools from '$lib/components/SponsorshipDemoTools.svelte';
	import AthletesManager from '$lib/components/AthletesManager.svelte';
	import TeamsManager from '$lib/components/TeamsManager.svelte';
	import RostersManager from '$lib/components/RostersManager.svelte';
	import CompetitionsManager from '$lib/components/CompetitionsManager.svelte';
	import EventsManager from '$lib/components/EventsManager.svelte';
	import AdvancedEventCreation from '$lib/components/AdvancedEventCreation.svelte';
	import QuickTournamentSetup, {
		savedTournamentDraft
	} from '$lib/components/QuickTournamentSetup.svelte';
	import GuidedEventSetup from '$lib/components/GuidedEventSetup.svelte';
	import EventOpsManager from '$lib/components/EventOpsManager.svelte';
	import CoursesManager from '$lib/components/CoursesManager.svelte';
	import ScoringManager from '$lib/components/ScoringManager.svelte';
	import StandingsTables from '$lib/components/StandingsTables.svelte';
	import FantasyManager from '$lib/components/FantasyManager.svelte';
	import { availabilityMeta } from '$lib/capabilities/catalog';
	import { getParticipantTerminology } from '$lib/organizations/profiles';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const meta = $derived(availabilityMeta[data.capability.availability]);

	const capabilityLabel = $derived(
		data.capability.id === 'athletes'
			? getParticipantTerminology(data.organization.profile).plural
			: data.capability.label
	);

	let eventView = $state<'current' | 'past'>('current');
	const pastSeasonIds = $derived(
		new Set(
			(data.eventsData?.seasons ?? [])
				.filter((season) => season.status === 'completed' || season.status === 'archived')
				.map((season) => season.id)
		)
	);
	const pastEvents = $derived((data.eventsData?.events ?? []).filter(isPastEvent));
	const currentEvents = $derived(
		(data.eventsData?.events ?? []).filter((event) => !isPastEvent(event))
	);
	const visibleEvents = $derived(eventView === 'current' ? currentEvents : pastEvents);

	const preserveDraftSaveScroll: SubmitFunction = () => {
		return async ({ result, update }) => {
			if (result.type !== 'success' || !savedTournamentDraft(result.data)) {
				await update();
				return;
			}

			const { scrollX: left, scrollY: top } = window;
			await update({ reset: false });
			await tick();
			window.scrollTo({ left, top, behavior: 'instant' });
		};
	};

	function isPastEvent(event: { status: string; season?: string | null }) {
		return event.status === 'archived' || Boolean(event.season && pastSeasonIds.has(event.season));
	}
</script>

<svelte:head>
	<title>{capabilityLabel} — {data.organization.name} — FliHub</title>
</svelte:head>

<section class="flex flex-col gap-6 py-4">
	{#if data.enabled && data.capability.id === 'sponsorships' && data.sponsors && data.canSeedSponsorships}
		<SponsorshipDemoTools
			targets={data.sponsorshipTargets}
			seedAgreementCount={data.seedAgreementCount}
			{form}
		/>
	{/if}
	<div class="flex flex-col gap-2">
		<h1 class="text-2xl font-semibold tracking-tight">
			{data.organization.name} — {capabilityLabel}
		</h1>
	</div>

	{#if !data.enabled}
		<Alert.Root>
			<ToggleRight class="size-4" />
			<Alert.Title>{capabilityLabel} is not enabled</Alert.Title>
			<Alert.Description>
				This capability is disabled for {data.organization.name}, so its workflows are hidden.
				{#if data.organization.profile === 'charity-run-walk'}
					This capability is not currently available for charity run / walk organizations. Available
					workflows are listed on your organization overview.
				{:else if data.canManage}
					Enable it in organization settings — nothing is created until the software exists.
				{:else}
					Ask an Owner or Admin to enable it. Your role ({data.myRole}) cannot change configuration.
				{/if}
			</Alert.Description>
		</Alert.Root>
		{#if data.organization.profile === 'charity-run-walk'}
			<div>
				<Button
					href={resolve('/(app)/organizations/[id]', {
						id: data.organization.id
					})}
				>
					Return to overview
				</Button>
			</div>
		{:else if data.canManage}
			<div>
				<Button
					href={resolve('/(app)/organizations/[id]/settings', {
						id: data.organization.id
					})}
				>
					Open settings
				</Button>
			</div>
		{/if}
	{:else if data.expenses && data.expenseUserId}
		<ExpensesManager
			expenses={data.expenses}
			organizationId={data.organization.id}
			userId={data.expenseUserId}
			canManage={data.canManage}
			{form}
		/>
	{:else if data.capability.id === 'sponsorships'}
		{#if data.sponsors}
			<SponsorsManager
				sponsors={data.sponsors}
				agreements={data.sponsorshipAgreements}
				quotes={data.sponsorshipQuotes}
				funding={data.sponsorshipFunding}
				conditions={data.sponsorshipConditions}
				asOf={data.sponsorshipAsOf}
				seasons={data.sponsorshipSeasons}
				events={data.sponsorshipEvents}
				targets={data.sponsorshipTargets}
				{form}
			/>
		{:else}
			<Alert.Root>
				<Lock class="size-4" />
				<Alert.Title>Owner or Admin access required</Alert.Title>
			</Alert.Root>
		{/if}
	{:else if data.capability.id === 'athletes' && data.capability.availability === 'available' && data.athletes}
		{#key `${data.organization.id}:${data.canManage}`}
			<AthletesManager
				athletes={data.athletes}
				profile={data.organization.profile}
				canManage={data.canManage}
				myRole={data.myRole}
				{form}
			/>
		{/key}
	{:else if data.capability.id === 'teams' && data.capability.availability === 'available' && data.teams && data.rosters}
		<TeamsManager teams={data.teams} canManage={data.canManage} myRole={data.myRole} {form} />
		<RostersManager
			seasons={data.rosters.seasons}
			entries={data.rosters.entries}
			athletes={data.rosters.athletes}
			memberships={data.rosters.memberships}
			pools={data.rosters.pools}
			reserves={data.rosters.reserves}
			substitutions={data.rosters.substitutions}
			events={data.rosters.events}
			canManage={data.canManage}
			{form}
		/>
	{:else if data.capability.id === 'leagues-seasons' && data.capability.availability === 'available' && data.competition}
		<CompetitionsManager
			leagues={data.competition.leagues}
			seasons={data.competition.seasons}
			divisions={data.competition.divisions}
			entries={data.competition.entries}
			teams={data.competition.teams}
			canManage={data.canManage}
			myRole={data.myRole}
			{form}
		/>
	{:else if data.capability.id === 'events' && data.capability.availability === 'available' && data.eventsData}
		{#if data.canManage}
			<details
				class="group/create rounded-xl border-2 border-blue-200 bg-blue-50/50 p-4"
				open={Boolean(
					form?.demoSeasonEventsError || form?.demoSeasonEvents || savedTournamentDraft(form)
				)}
			>
				<summary
					class="flex cursor-pointer list-none items-center gap-3 font-semibold text-blue-950 focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden"
				>
					<span
						class="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-green-700 bg-green-600 text-white"
					>
						<Plus class="size-5 group-open/create:hidden" aria-hidden="true" />
						<Minus class="hidden size-5 group-open/create:block" aria-hidden="true" />
					</span>
					<span>
						{currentEvents.length > 0
							? 'Create another event'
							: 'Set up your first current or upcoming event'}
					</span>
				</summary>
				<div class="pt-4">
					<div class="mb-5">
						<QuickTournamentSetup
							drafts={data.tournamentDrafts ?? []}
							{form}
							onDraftSubmit={preserveDraftSaveScroll}
						/>
					</div>
					<details class="mb-6 rounded-md border-2 border-slate-200 bg-slate-50 text-slate-900">
						<summary
							class="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md p-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
						>
							<span class="flex flex-col items-start gap-0.5">
								<span>Advanced setup</span>
								<span class="text-xs font-medium text-slate-600">Event setup · Step 1 of 6</span>
							</span>
						</summary>
						<div class="space-y-4 px-4 pb-4">
							<GuidedEventSetup
								seasons={data.eventsData.seasons}
								courses={data.eventsData.courses}
								entries={data.eventsData.entries}
								roster={data.eventsData.rosterMemberships}
								members={data.eventsData.members}
								currentUserId={data.eventsData.currentUserId}
								capabilities={data.organization.capabilities}
								loadError={data.eventsData.setupLoadError}
								{form}
							/>
						</div>
					</details>
					{#if import.meta.env.DEV}
						<details
							class="mb-6 rounded-md border-2 border-amber-300 bg-amber-50 text-amber-950"
							open={Boolean(form?.demoSeasonEventsError || form?.demoSeasonEvents)}
						>
							<summary
								class="cursor-pointer rounded-md p-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
							>
								<Layers class="mr-1 inline-block size-5 align-middle" aria-hidden="true" />
								Demo testing — create season events
							</summary>
							<div class="space-y-4 px-4 pb-4">
								{#if form?.demoSeasonEventsError}
									<p role="alert" class="text-sm text-red-800">{form.demoSeasonEventsError}</p>
								{/if}
								{#if form?.demoSeasonEvents}
									<p role="status" class="text-sm text-green-800">
										{form.demoSeasonEvents.created} events created · {form.demoSeasonEvents.skipped} skipped
										·
										{form.demoSeasonEvents.copiedTeams} team entries copied ·
										{form.demoSeasonEvents.scheduledRounds} round tee schedules saved
									</p>
								{/if}
								<form method="POST" action="?/seedDemoSeasonEvents" class="grid gap-3">
									<p class="text-sm text-muted-foreground">
										Create planned events from a completed season. An empty destination also gets
										its active teams and rosters.
									</p>
									<div class="grid gap-3 sm:grid-cols-2">
										<label class="grid gap-1 text-sm font-medium">
											Template season
											<select
												name="sourceSeason"
												required
												class="rounded-md border bg-background px-3 py-2"
											>
												{#each data.eventsData.seasons.filter((season) => season.status === 'completed') as season (season.id)}
													<option value={season.id}>{season.name}</option>
												{/each}
											</select>
										</label>
										<label class="grid gap-1 text-sm font-medium">
											Destination season
											<select
												name="destinationSeason"
												required
												class="rounded-md border bg-background px-3 py-2"
											>
												{#each data.eventsData.seasons.filter((season) => season.status === 'planned') as season (season.id)}
													<option value={season.id}>{season.name}</option>
												{/each}
											</select>
										</label>
									</div>
									<label class="grid w-fit gap-1 text-sm font-medium">
										First-round tee time (Arizona)
										<input
											type="time"
											name="demoTeeTime"
											value="15:00"
											required
											class="rounded-md border bg-background px-3 py-2"
										/>
									</label>
									<label class="grid w-fit gap-1 text-sm font-medium">
										Second-round tee time (Arizona)
										<input
											type="time"
											name="demoSecondTeeTime"
											value="17:00"
											required
											class="rounded-md border bg-background px-3 py-2"
										/>
									</label>
									<p class="text-sm">
										Groups start 10 minutes apart. Round 3 and later start two hours apart after
										Round 2.
									</p>
									<Button
										type="submit"
										class="w-fit bg-green-700 text-white hover:bg-green-800"
										disabled={!data.eventsData.seasons.some((s) => s.status === 'completed') ||
											!data.eventsData.seasons.some((s) => s.status === 'planned')}
									>
										Create demo events / fill tee times
									</Button>
								</form>
							</div>
						</details>
					{/if}
					<div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
						<h3 class="text-sm font-semibold tracking-wide text-slate-700 uppercase">
							Independent event entry
						</h3>
						<p class="mt-1 text-sm text-slate-600">
							Create a single event without using the six-step setup guide.
						</p>
						<div class="mt-3">
							<AdvancedEventCreation seasons={data.eventsData.seasons} {form} />
						</div>
					</div>
				</div>
			</details>
		{/if}
		<div class="flex flex-wrap gap-2" role="group" aria-label="Event view">
			<Button
				type="button"
				size="sm"
				variant={eventView === 'current' ? 'default' : 'outline'}
				aria-pressed={eventView === 'current'}
				onclick={() => (eventView = 'current')}
			>
				Current &amp; upcoming ({currentEvents.length})
			</Button>
			<Button
				type="button"
				size="sm"
				variant={eventView === 'past' ? 'default' : 'outline'}
				aria-pressed={eventView === 'past'}
				onclick={() => (eventView = 'past')}
			>
				Past events ({pastEvents.length})
			</Button>
		</div>
		{#if visibleEvents.length === 0}
			<p class="text-sm text-muted-foreground">
				{eventView === 'current' ? 'No current or upcoming events yet.' : 'No past events yet.'}
			</p>
		{:else}
			{#key eventView}
				<EventsManager
					setupData={data.eventsData}
					events={visibleEvents}
					seasons={data.eventsData.seasons}
					canManage={data.canManage}
					myRole={data.myRole}
					{form}
				/>
				<details
					id="event-operations-panel"
					class="group/operations rounded-xl border bg-card"
					open={Boolean(form)}
				>
					<summary
						class="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
					>
						<OperationsIcon
							class="size-5 shrink-0 text-blue-700 dark:text-blue-300"
							aria-hidden="true"
						/>
						<span>{data.canManage ? 'Manage event setup' : 'View event setup'}</span>
						<OperationsChevron
							class="ml-auto size-4 shrink-0 transition-transform group-open/operations:rotate-180"
							aria-hidden="true"
						/>
					</summary>
					<div class="border-t p-4">
						<EventOpsManager
							events={visibleEvents}
							rounds={data.eventsData.rounds}
							groups={data.eventsData.groups}
							groupTeams={data.eventsData.groupTeams}
							groupAthletes={data.eventsData.groupAthletes}
							entries={data.eventsData.entries}
							rosterMemberships={data.eventsData.rosterMemberships}
							substitutions={data.eventsData.substitutions}
							members={data.eventsData.members}
							courses={data.eventsData.courses}
							canManage={data.canManage}
							{form}
						/>
					</div>
				</details>
			{/key}
		{/if}
	{:else if data.capability.id === 'venues-courses' && data.capability.availability === 'available' && data.coursesData}
		<CoursesManager
			courses={data.coursesData.courses}
			holes={data.coursesData.holes}
			positions={data.coursesData.positions}
			canManage={data.canManage}
			myRole={data.myRole}
			{form}
		/>
	{:else if data.capability.id === 'scoring-results' && data.capability.availability === 'available' && data.scoringData}
		<ScoringManager
			organizationId={data.organization.id}
			events={data.scoringData.events}
			scorekeepers={data.scoringData.scorekeeperDirectory}
			pendingInvitations={data.scoringData.scorekeeperInvitations}
			canScore={data.scoringData.canScore}
			myRole={data.myRole}
			{form}
		/>
	{:else if data.capability.id === 'standings' && data.capability.availability === 'available' && data.standingsData}
		<div class="flex flex-col gap-4" data-testid="member-standings">
			<p class="text-sm text-muted-foreground">
				Standings use only published official results (D16): seasons sum total strokes across their
				events with a published result — lowest total leads, teams and athletes are ranked only
				after a result in every counted event (others show Unranked with their strokes), and equal
				totals among ranked rows share a position. Pending corrections never count until
				republished.
			</p>
			<StandingsTables
				standings={data.standingsData.standings}
				testid="member-standings"
				canAdjustPayouts={data.myRole === 'owner'}
			/>
		</div>
	{:else if data.capability.id === 'fantasy' && data.capability.availability === 'available' && data.fantasyData}
		<FantasyManager
			organizationId={data.organization.id}
			leagues={data.fantasyData.leagues}
			{form}
		/>
	{:else}
		<Card.Root class="max-w-2xl">
			<Card.Header>
				<div class="flex items-center justify-between gap-2">
					<Card.Title class="text-base">{capabilityLabel}</Card.Title>
					<Badge variant="secondary" class={meta.badgeClass}>
						{meta.label}
					</Badge>
				</div>
				<Card.Description>{data.capability.description}</Card.Description>
			</Card.Header>
			<Card.Content class="flex flex-col gap-3">
				<p class="text-sm text-muted-foreground">
					{#if data.capability.availability === 'planned'}
						This capability is enabled for {data.organization.name} and will appear here when it is implemented
						({data.capability.milestone}). It is selected for planning and navigation — nothing on
						this screen is functional yet.
					{:else}
						This area is deferred to a later phase ({data.capability.milestone}) and is shown for
						planning visibility only.
					{/if}
				</p>
				{#if data.myRole === 'viewer' || data.myRole === 'scorekeeper'}
					<p class="flex items-center gap-2 text-sm text-muted-foreground">
						<Lock class="size-4" />
						Your role ({data.myRole}) is read-oriented here regardless of capability selection.
					</p>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}

	<p class="flex items-center gap-2 text-xs text-muted-foreground">
		<Clock class="size-3.5" />
		Membership, organization switching, and settings stay available regardless of capability selection.
	</p>
</section>
