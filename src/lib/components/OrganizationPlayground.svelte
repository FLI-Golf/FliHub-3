<script lang="ts">
	import { untrack } from 'svelte';

	type DemoAvailability = 'Available setup' | 'Exploratory' | 'Planned';

	type DemoPreset = {
		/** teams: planned spots = primary × secondary; participants: narrative target. */
		kind: 'teams' | 'participants';
		label: string;
		availability: DemoAvailability;
		organizationName: string;
		tournamentName: string;
		primaryLabel: string;
		secondaryLabel: string;
		primaryDefault: number;
		secondaryDefault: number;
		maxPrimary: number;
		maxSecondary: number;
		/** Secondary value is a whole-dollar amount (e.g. fundraising goal). */
		secondaryCurrency?: boolean;
		/** Noun for the computed spots, e.g. 'athlete spots'. */
		spotsNoun?: string;
	};

	/**
	 * Forecast presets for every catalog activity. Available-setup entries
	 * mirror built flows; Exploratory and Planned entries are illustrative
	 * placeholders that let us sketch the app structure before building it.
	 */
	const presets: Record<string, DemoPreset> = {
		'disc-golf': {
			kind: 'teams',
			label: 'Disc golf',
			availability: 'Available setup',
			organizationName: 'Sunset Disc Golf Club',
			tournamentName: 'Harbor Open',
			primaryLabel: 'Teams',
			secondaryLabel: 'Athletes per team',
			primaryDefault: 8,
			secondaryDefault: 2,
			maxPrimary: 64,
			maxSecondary: 12,
			spotsNoun: 'athlete spots'
		},
		'charity-run-walk': {
			kind: 'participants',
			label: 'Charity run / walk',
			availability: 'Available setup',
			organizationName: 'Riverbend Community Foundation',
			tournamentName: 'Riverbend 5K Run & Walk',
			primaryLabel: 'Participants',
			secondaryLabel: 'Fundraising goal',
			primaryDefault: 150,
			secondaryDefault: 5000,
			maxPrimary: 5000,
			maxSecondary: 10000000,
			secondaryCurrency: true
		},
		golf: {
			kind: 'teams',
			label: 'Golf',
			availability: 'Exploratory',
			organizationName: 'Fairway Golf Association',
			tournamentName: 'Links Classic',
			primaryLabel: 'Teams',
			secondaryLabel: 'Athletes per team',
			primaryDefault: 12,
			secondaryDefault: 4,
			maxPrimary: 64,
			maxSecondary: 12,
			spotsNoun: 'athlete spots'
		},
		baseball: {
			kind: 'teams',
			label: 'Baseball',
			availability: 'Exploratory',
			organizationName: 'Harborside Baseball League',
			tournamentName: 'Summer Series',
			primaryLabel: 'Teams',
			secondaryLabel: 'Roster size',
			primaryDefault: 8,
			secondaryDefault: 12,
			maxPrimary: 64,
			maxSecondary: 40,
			spotsNoun: 'roster spots'
		},
		basketball: {
			kind: 'teams',
			label: 'Basketball',
			availability: 'Exploratory',
			organizationName: 'Downtown Hoops League',
			tournamentName: 'Winter Bracket',
			primaryLabel: 'Teams',
			secondaryLabel: 'Players per team',
			primaryDefault: 10,
			secondaryDefault: 8,
			maxPrimary: 64,
			maxSecondary: 15,
			spotsNoun: 'player spots'
		},
		bowling: {
			kind: 'teams',
			label: 'Bowling',
			availability: 'Exploratory',
			organizationName: 'Pinside Lanes League',
			tournamentName: 'League Night Classic',
			primaryLabel: 'Teams',
			secondaryLabel: 'Bowlers per team',
			primaryDefault: 12,
			secondaryDefault: 4,
			maxPrimary: 64,
			maxSecondary: 8,
			spotsNoun: 'bowler spots'
		},
		running: {
			kind: 'participants',
			label: 'Running / race',
			availability: 'Exploratory',
			organizationName: 'Lakeside Running Club',
			tournamentName: 'Harbor 10K',
			primaryLabel: 'Participants',
			secondaryLabel: 'Start waves',
			primaryDefault: 300,
			secondaryDefault: 6,
			maxPrimary: 5000,
			maxSecondary: 20
		},
		pickleball: {
			kind: 'teams',
			label: 'Pickleball',
			availability: 'Exploratory',
			organizationName: 'Riverside Pickleball Club',
			tournamentName: 'Paddle Open',
			primaryLabel: 'Teams',
			secondaryLabel: 'Players per team',
			primaryDefault: 16,
			secondaryDefault: 2,
			maxPrimary: 64,
			maxSecondary: 4,
			spotsNoun: 'player spots'
		},
		darts: {
			kind: 'teams',
			label: 'Darts',
			availability: 'Exploratory',
			organizationName: 'Corner Pocket Darts League',
			tournamentName: 'Autumn Fixtures',
			primaryLabel: 'Teams',
			secondaryLabel: 'Players per team',
			primaryDefault: 8,
			secondaryDefault: 2,
			maxPrimary: 64,
			maxSecondary: 8,
			spotsNoun: 'player spots'
		},
		billiards: {
			kind: 'teams',
			label: 'Billiards',
			availability: 'Exploratory',
			organizationName: 'Rack Room Billiards Club',
			tournamentName: 'Nine-Ball Open',
			primaryLabel: 'Teams',
			secondaryLabel: 'Players per team',
			primaryDefault: 8,
			secondaryDefault: 2,
			maxPrimary: 64,
			maxSecondary: 8,
			spotsNoun: 'player spots'
		},
		archery: {
			kind: 'participants',
			label: 'Archery',
			availability: 'Exploratory',
			organizationName: 'Pine Ridge Archery Club',
			tournamentName: 'Field Round Open',
			primaryLabel: 'Archers',
			secondaryLabel: 'Shooting lines',
			primaryDefault: 60,
			secondaryDefault: 6,
			maxPrimary: 500,
			maxSecondary: 20
		},
		'dog-show': {
			kind: 'participants',
			label: 'Dog show',
			availability: 'Exploratory',
			organizationName: 'Kennel Club of Harborview',
			tournamentName: 'Spring Dog Show',
			primaryLabel: 'Entries',
			secondaryLabel: 'Show classes',
			primaryDefault: 80,
			secondaryDefault: 12,
			maxPrimary: 1000,
			maxSecondary: 60
		},
		'car-show': {
			kind: 'participants',
			label: 'Car show',
			availability: 'Exploratory',
			organizationName: 'Classic Motors Collective',
			tournamentName: 'Summer Car Show',
			primaryLabel: 'Entries',
			secondaryLabel: 'Judging classes',
			primaryDefault: 120,
			secondaryDefault: 10,
			maxPrimary: 1000,
			maxSecondary: 40
		},
		pageant: {
			kind: 'participants',
			label: 'Beauty pageant',
			availability: 'Exploratory',
			organizationName: 'Harborview Pageant Society',
			tournamentName: 'Spring Pageant',
			primaryLabel: 'Contestants',
			secondaryLabel: 'Rounds',
			primaryDefault: 24,
			secondaryDefault: 3,
			maxPrimary: 200,
			maxSecondary: 10
		},
		other: {
			kind: 'participants',
			label: 'Other activity',
			availability: 'Exploratory',
			organizationName: 'Harbor Events Collective',
			tournamentName: 'Community Gathering',
			primaryLabel: 'Participants',
			secondaryLabel: 'Sessions',
			primaryDefault: 100,
			secondaryDefault: 4,
			maxPrimary: 5000,
			maxSecondary: 20
		},
		soccer: {
			kind: 'teams',
			label: 'Soccer',
			availability: 'Planned',
			organizationName: 'City Soccer League',
			tournamentName: 'Spring Season',
			primaryLabel: 'Teams',
			secondaryLabel: 'Players per team',
			primaryDefault: 10,
			secondaryDefault: 11,
			maxPrimary: 64,
			maxSecondary: 18,
			spotsNoun: 'player spots'
		}
	};

	const demoAvailabilityOrder: DemoAvailability[] = ['Available setup', 'Exploratory', 'Planned'];
	const demoActivityOptions = demoAvailabilityOrder.flatMap((availability) =>
		Object.entries(presets)
			.filter(([, preset]) => preset.availability === availability)
			.map(([id, preset]) => ({ id, label: preset.label, availability }))
	);

	type BuilderActivity = 'disc-golf' | 'charity-run-walk';
	type BuilderEventType = 'league' | 'tournament';
	type BuilderStep = 'organization' | 'activity' | 'event' | 'structure' | 'features';

	type PackageFeature = {
		id: string;
		label: string;
		description: string;
		activities: 'all' | BuilderActivity[];
		counted?: 'holes' | 'markers';
	};

	/**
	 * Forecast package catalog. Every selection creates planned, illustrative
	 * placeholders only — never operational data or registrations.
	 */
	const packageFeatures: PackageFeature[] = [
		{
			id: 'ticketing',
			label: 'Ticketing',
			description: 'Plan spectator tickets with illustrative tiers.',
			activities: 'all'
		},
		{
			id: 'title-sponsor',
			label: 'Title sponsor',
			description: 'One headline sponsor across the whole event.',
			activities: 'all'
		},
		{
			id: 'sales-department',
			label: 'Sales department',
			description: 'A team for sponsorship and ticket sales pipelines.',
			activities: 'all'
		},
		{
			id: 'marketing-department',
			label: 'Marketing department',
			description: 'A team for campaigns and community outreach.',
			activities: 'all'
		},
		{
			id: 'accounting-department',
			label: 'Accounting department',
			description: 'A team for budgets, expenses, and payouts.',
			activities: 'all'
		},
		{
			id: 'league-sponsor',
			label: 'League sponsor',
			description: 'A season-long sponsor for the league.',
			activities: ['disc-golf']
		},
		{
			id: 'hole-sponsors',
			label: 'Hole sponsors',
			description: 'A sponsor slot on every hole you choose.',
			activities: ['disc-golf'],
			counted: 'holes'
		},
		{
			id: 'team-sponsors',
			label: 'Team sponsors',
			description: 'A sponsor slot for each planned team.',
			activities: ['disc-golf']
		},
		{
			id: 'fantasy-competition',
			label: 'Fantasy competition',
			description: 'A fantasy league with a champion prize and leaderboard.',
			activities: ['disc-golf']
		},
		{
			id: 'prizes-awards',
			label: 'Prizes & awards',
			description: 'Tournament and fantasy prizes for winners.',
			activities: ['disc-golf']
		},
		{
			id: 'marker-sponsors',
			label: 'Course marker sponsors',
			description: 'Sponsor slots along the run or walk route.',
			activities: ['charity-run-walk'],
			counted: 'markers'
		},
		{
			id: 'shirt-sponsor',
			label: 'T-shirt sponsor',
			description: 'Logo placement on planned event shirts.',
			activities: ['charity-run-walk']
		},
		{
			id: 'fundraising',
			label: 'Fundraising & donations',
			description: 'Track donations toward the fundraising goal.',
			activities: ['charity-run-walk']
		}
	];

	let {
		open = $bindable(false),
		onClose,
		activityId = 'disc-golf',
		mode = 'demo'
	}: {
		open?: boolean;
		onClose?: (() => void) | null;
		activityId?: string;
		mode?: 'demo' | 'custom';
	} = $props();

	const isCustom = $derived(mode === 'custom');
	/** Match the selected landing-page activity without resetting local edits. */
	let demoActivity = $state<string>('disc-golf');
	$effect(() => {
		const nextActivity = presets[activityId] ? activityId : 'disc-golf';
		if (untrack(() => demoActivity) !== nextActivity) {
			demoActivity = nextActivity;
		}
	});
	const activePreset = $derived(presets[demoActivity] ?? presets['disc-golf']);
	const uid = $props.id();

	let organizationName = $state('');
	let tournamentName = $state('');
	let primaryInput = $state('');
	let secondaryInput = $state('');

	let customOrganization = $state('Harbor Events Collective');
	let customActivity = $state<BuilderActivity>('disc-golf');
	let customEventName = $state('Harbor Open');
	let customEventType = $state<BuilderEventType>('league');
	let customTeamCount = $state(12);
	let customTeamSize = $state(2);
	let customParticipantCount = $state(150);
	let customFundraisingGoal = $state(5000);
	let customSelectedFeatures = $state<string[]>([]);
	let customHoleSponsorCount = $state(18);
	let customMarkerSponsorCount = $state(5);
	let customStep = $state<BuilderStep>('organization');
	let customTeamStructure = $state<'individuals' | 'teams' | null>(null);
	let customPlayerCount = $state(24);
	let customFantasyPrize = $state('Fantasy champion prize pack');
	let customFantasyPrizeChoice = $state<'custom' | 'later'>('custom');
	let customTournamentAward = $state('Champion trophy');

	const fantasyPrizeLabel = $derived(
		customFantasyPrizeChoice === 'later'
			? 'Fantasy prize to be decided'
			: customFantasyPrize.trim() || 'Fantasy champion prize pack'
	);
	const tournamentAwardLabel = $derived(customTournamentAward.trim() || 'Champion trophy');

	$effect(() => {
		if (!isCustom) {
			const preset = activePreset;
			organizationName = preset.organizationName;
			tournamentName = preset.tournamentName;
			primaryInput = String(preset.primaryDefault);
			secondaryInput = String(preset.secondaryDefault);
		}
	});

	$effect(() => {
		if (isCustom && customActivity === 'charity-run-walk') {
			customEventName = customEventName || 'Riverbend 5K Run & Walk';
			customEventType = 'tournament';
			customTeamCount = 0;
			customTeamSize = 0;
			customTeamStructure = null;
		}
		if (isCustom && customActivity === 'disc-golf') {
			customParticipantCount = 0;
			customFundraisingGoal = 0;
			customEventName = customEventName || 'Harbor Open';
			if (customTeamCount === 0) {
				customTeamCount = 12;
			}
			if (customTeamSize === 0) {
				customTeamSize = 2;
			}
		}
	});

	const parsedPrimary = $derived.by(() => {
		const value = String(primaryInput ?? '').trim();
		if (value === '') return null;
		const parsed = Number(value);
		return Number.isInteger(parsed) && parsed >= 1 && parsed <= activePreset.maxPrimary
			? parsed
			: null;
	});
	const parsedSecondary = $derived.by(() => {
		const value = String(secondaryInput ?? '').trim();
		if (value === '') return null;
		const parsed = Number(value);
		return Number.isInteger(parsed) && parsed >= 1 && parsed <= activePreset.maxSecondary
			? parsed
			: null;
	});
	const plannedValue = $derived(
		activePreset.kind === 'teams'
			? parsedPrimary !== null && parsedSecondary !== null
				? parsedPrimary * parsedSecondary
				: null
			: parsedPrimary !== null && parsedSecondary !== null
				? `${parsedPrimary} ${activePreset.primaryLabel.toLowerCase()}`
				: null
	);
	const spotsNoun = $derived(activePreset.spotsNoun ?? 'spots');
	const primaryGuidance = $derived.by(() => {
		const value = String(primaryInput ?? '').trim();
		const message = `Enter a whole number between 1 and ${activePreset.maxPrimary}.`;
		if (value === '') return message;
		const parsed = Number(value);
		if (!Number.isInteger(parsed) || parsed < 1 || parsed > activePreset.maxPrimary) {
			return message;
		}
		return null;
	});
	const secondaryGuidance = $derived.by(() => {
		const value = String(secondaryInput ?? '').trim();
		const message = activePreset.secondaryCurrency
			? `Enter a whole-dollar amount between 1 and ${activePreset.maxSecondary}.`
			: `Enter a whole number between 1 and ${activePreset.maxSecondary}.`;
		if (value === '') return message;
		const parsed = Number(value);
		if (!Number.isInteger(parsed) || parsed < 1 || parsed > activePreset.maxSecondary) {
			return message;
		}
		return null;
	});
	const previewTitle = $derived(
		activePreset.kind === 'teams' ? `Planned ${spotsNoun}` : 'Planning target'
	);
	const previewText = $derived.by(() => {
		const org = organizationName.trim() || activePreset.organizationName;
		const tournament = tournamentName.trim() || activePreset.tournamentName;
		if (activePreset.kind === 'participants') {
			if (parsedPrimary === null || parsedSecondary === null) {
				return 'Planning targets update as you type.';
			}
			const primaryNoun = activePreset.primaryLabel.toLowerCase();
			const secondaryNoun = activePreset.secondaryLabel.toLowerCase();
			return activePreset.secondaryCurrency
				? `${org} is planning ${tournament} for ${parsedPrimary} ${primaryNoun} with a ${secondaryNoun} of $${parsedSecondary.toLocaleString('en-US')}.`
				: `${org} is planning ${tournament} for ${parsedPrimary} ${primaryNoun} across ${parsedSecondary} ${secondaryNoun}.`;
		}
		return plannedValue ?? '—';
	});

	const availablePackageFeatures = $derived(
		packageFeatures.filter(
			(feature) => feature.activities === 'all' || feature.activities.includes(customActivity)
		)
	);
	const selectedPackageFeatures = $derived(
		availablePackageFeatures.filter((feature) => customSelectedFeatures.includes(feature.id))
	);
	const allPackageFeaturesSelected = $derived(
		availablePackageFeatures.length > 0 &&
			availablePackageFeatures.every((feature) => customSelectedFeatures.includes(feature.id))
	);
	/** Illustrative only, matching the landing demo's flat per-feature rate. */
	const illustrativeMonthlyEstimate = $derived(selectedPackageFeatures.length * 10);

	function dedupeFeatureSelection(features: string[]) {
		return [...new Set(features.filter(Boolean))];
	}

	function selectWholePackage() {
		if (allPackageFeaturesSelected) return;
		customSelectedFeatures = dedupeFeatureSelection(
			availablePackageFeatures.map((feature) => feature.id)
		);
		if (customActivity === 'disc-golf') {
			customFantasyPrizeChoice = customFantasyPrize.trim() ? 'custom' : 'later';
			customFantasyPrize = customFantasyPrize.trim() || 'Fantasy prize to be decided';
			return;
		}
		customFantasyPrizeChoice = 'later';
		customFantasyPrize = 'Fantasy prize to be decided';
	}

	function setFantasyPrize(value: string) {
		const trimmed = value.trim();
		customFantasyPrize = trimmed || 'Fantasy champion prize pack';
		customFantasyPrizeChoice = trimmed ? 'custom' : 'later';
		customSelectedFeatures = dedupeFeatureSelection([
			...customSelectedFeatures,
			'fantasy-competition'
		]);
		if (trimmed) {
			customSelectedFeatures = dedupeFeatureSelection([...customSelectedFeatures, 'prizes-awards']);
		}
	}

	function chooseFantasyPrizeLater() {
		customFantasyPrizeChoice = 'later';
		customFantasyPrize = 'Fantasy prize to be decided';
		customSelectedFeatures = dedupeFeatureSelection([
			...customSelectedFeatures,
			'fantasy-competition'
		]);
	}

	function toggleFeature(id: string) {
		const isSelected = customSelectedFeatures.includes(id);
		if (id === 'fantasy-competition') {
			if (isSelected) {
				customSelectedFeatures = customSelectedFeatures.filter((selected) => selected !== id);
				customFantasyPrizeChoice = 'later';
				customFantasyPrize = 'Fantasy prize to be decided';
				return;
			}
			customFantasyPrizeChoice = customFantasyPrize.trim() ? 'custom' : 'later';
			customFantasyPrize = customFantasyPrize.trim() || 'Fantasy prize to be decided';
			customSelectedFeatures = dedupeFeatureSelection([...customSelectedFeatures, id]);
			return;
		}
		if (id === 'prizes-awards') {
			customSelectedFeatures = isSelected
				? customSelectedFeatures.filter((selected) => selected !== id)
				: dedupeFeatureSelection([...customSelectedFeatures, id]);
			return;
		}
		customSelectedFeatures = isSelected
			? customSelectedFeatures.filter((selected) => selected !== id)
			: dedupeFeatureSelection([...customSelectedFeatures, id]);
	}

	const customQuestions = $derived([
		{ key: 'organization', label: 'Organization' },
		{ key: 'activity', label: 'Activity' },
		{ key: 'event', label: customActivity === 'disc-golf' ? 'Event' : 'Run or walk' },
		{ key: 'structure', label: customActivity === 'disc-golf' ? 'Teams' : 'Participants' },
		{ key: 'features', label: 'Optional features' }
	] as const);
	const customQuestionIndex = $derived(
		customQuestions.findIndex((question) => question.key === customStep)
	);
	const customCurrentSummary = $derived([
		{
			step: 'organization',
			label: 'Organization',
			value: customOrganization.trim() || 'Your organization'
		},
		{
			step: 'activity',
			label: 'Activity',
			value: customActivity === 'disc-golf' ? 'Disc golf' : 'Charity run / walk'
		},
		{
			step: 'event',
			label: customActivity === 'disc-golf' ? 'Event or league' : 'Run or walk',
			value:
				customActivity === 'disc-golf'
					? `${customEventName.trim() || 'Harbor Open'} ${customEventType}`
					: customEventName.trim() || 'Your event'
		},
		{
			step: 'structure',
			label: customActivity === 'disc-golf' ? 'Teams' : 'Participants',
			value:
				customActivity === 'disc-golf'
					? `${customTeamCount} teams of ${customTeamSize}`
					: `${customParticipantCount} participants • $${customFundraisingGoal.toLocaleString('en-US')} goal`
		},
		{
			step: 'features',
			label: 'Package features',
			value:
				selectedPackageFeatures.length > 0
					? selectedPackageFeatures.map((feature) => feature.label).join(', ')
					: 'No extra features selected'
		}
	] as const);

	const customHierarchy = $derived(() => {
		const root = {
			label: customOrganization.trim() || 'Your organization',
			children: [] as Array<{
				label: string;
				planned?: boolean;
				kind?: 'team' | 'slot';
				children?: Array<{
					label: string;
					planned?: boolean;
					kind?: 'team' | 'slot';
				}>;
			}>
		};
		if (customActivity === 'disc-golf') {
			const eventLabel = `${customEventName.trim() || 'Harbor Open'} ${customEventType}`;
			const eventNode: {
				label: string;
				children: Array<{
					label: string;
					kind?: 'team' | 'slot';
					planned?: boolean;
					children?: Array<{
						label: string;
						kind?: 'team' | 'slot';
						planned?: boolean;
					}>;
				}>;
			} = { label: eventLabel, children: [] };
			if (customTeamCount > 0) {
				eventNode.children.push({
					label: `${customTeamCount} teams`,
					children: Array.from({ length: Math.min(customTeamCount, 12) }, (_, index) => ({
						label: `Team ${index + 1}`,
						kind: 'team',
						children:
							index === 0
								? Array.from({ length: Math.max(customTeamSize, 2) }, (_, slotIndex) => ({
										label:
											slotIndex < customTeamSize ? `Athlete ${slotIndex + 1}` : 'Planned open slot',
										planned: slotIndex >= customTeamSize,
										kind: 'slot'
									}))
								: []
					}))
				});
			}
			root.children.push(eventNode);
			root.children.push({
				label: `${customTeamCount * customTeamSize} planned athlete spots`,
				planned: true
			});
		} else {
			const eventNode = {
				label: customEventName.trim() || 'Your race',
				children: [{ label: `${customParticipantCount} participants`, planned: true }]
			};
			if (customFundraisingGoal > 0) {
				eventNode.children.push({
					label: `$${customFundraisingGoal.toLocaleString('en-US')} fundraising goal`,
					planned: true
				});
			}
			root.children.push(eventNode);
		}
		if (customSelectedFeatures.includes('ticketing')) {
			root.children.push({
				label: 'Ticketing',
				planned: true,
				children: [{ label: 'General admission · illustrative tier', planned: true, kind: 'slot' }]
			});
		}
		if (customActivity === 'disc-golf' && customSelectedFeatures.includes('fantasy-competition')) {
			root.children.push({
				label: 'Fantasy competition',
				planned: true,
				children: [{ label: fantasyPrizeLabel, planned: true, kind: 'slot' }]
			});
		}
		if (customSelectedFeatures.includes('fundraising') && customActivity === 'charity-run-walk') {
			root.children.push({
				label: 'Fundraising & donations',
				planned: true,
				children: [{ label: 'Donation tracking toward the goal', planned: true, kind: 'slot' }]
			});
		}
		const departmentChildren: Array<{ label: string; planned?: boolean; kind?: 'team' | 'slot' }> =
			[];
		if (customSelectedFeatures.includes('sales-department')) {
			departmentChildren.push({
				label: 'Sales — sponsorship pipeline and ticket sales',
				planned: true,
				kind: 'team'
			});
		}
		if (customSelectedFeatures.includes('marketing-department')) {
			departmentChildren.push({
				label: 'Marketing — campaigns and community outreach',
				planned: true,
				kind: 'team'
			});
		}
		if (customSelectedFeatures.includes('accounting-department')) {
			departmentChildren.push({
				label: 'Accounting — budgets, expenses, and payouts',
				planned: true,
				kind: 'team'
			});
		}
		if (departmentChildren.length > 0) {
			root.children.push({ label: 'Departments', planned: true, children: departmentChildren });
		}
		const sponsorChildren: Array<{ label: string; planned?: boolean; kind?: 'team' | 'slot' }> = [];
		for (const feature of selectedPackageFeatures) {
			if (feature.id === 'title-sponsor') {
				sponsorChildren.push({ label: 'Title sponsor slot', planned: true, kind: 'slot' });
			} else if (feature.id === 'league-sponsor') {
				sponsorChildren.push({ label: 'League sponsor slot', planned: true, kind: 'slot' });
			} else if (feature.id === 'hole-sponsors') {
				sponsorChildren.push({
					label: `${customHoleSponsorCount} hole sponsor slots`,
					planned: true,
					kind: 'slot'
				});
			} else if (feature.id === 'team-sponsors') {
				sponsorChildren.push({
					label: `${customTeamCount} team sponsor slots`,
					planned: true,
					kind: 'slot'
				});
			} else if (feature.id === 'marker-sponsors') {
				sponsorChildren.push({
					label: `${customMarkerSponsorCount} course marker sponsor slots`,
					planned: true,
					kind: 'slot'
				});
			} else if (feature.id === 'shirt-sponsor') {
				sponsorChildren.push({ label: 'T-shirt sponsor slot', planned: true, kind: 'slot' });
			}
		}
		if (sponsorChildren.length > 0) {
			root.children.push({ label: 'Sponsors', planned: true, children: sponsorChildren });
		}
		return root;
	});

	type DiagramNode = {
		tone?: 'gaming' | 'golf' | 'landing-accent' | 'marketing';
		label: string;
		planned?: boolean;
		children?: DiagramNode[];
	};

	function clampCount(value: number, max: number): number {
		const parsed = Math.floor(Number(value));
		return Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), max) : 0;
	}

	const customEventDisplayName = $derived(
		customEventName.trim() ||
			(customActivity === 'disc-golf' ? 'Harbor Open' : 'Riverbend 5K Run & Walk')
	);
	const customEventRootLabel = $derived(
		customActivity === 'disc-golf'
			? `${customEventDisplayName} ${customEventType}`
			: customEventDisplayName
	);
	/** Both forecast rows render as soon as the event has a usable structure. */
	const customEventConfigured = $derived(
		customActivity === 'disc-golf'
			? clampCount(customTeamCount, 64) > 0 && clampCount(customTeamSize, 12) > 0
			: clampCount(customParticipantCount, 5000) > 0
	);
	const customOrgSentence = $derived.by(() => {
		const org = customOrganization.trim() || 'Your organization';
		const activityLabel = customActivity === 'disc-golf' ? 'disc golf' : 'charity run / walk';
		const featureCount = selectedPackageFeatures.length;
		const featureNote =
			featureCount > 0
				? ` and ${featureCount} planned feature${featureCount === 1 ? '' : 's'}`
				: '';
		return `${org} is set up for ${activityLabel}, with ${customEventRootLabel} under its Events branch${featureNote}.`;
	});
	const customEventSentence = $derived.by(() => {
		if (customActivity === 'disc-golf') {
			const teamCount = clampCount(customTeamCount, 64);
			const teamSize = clampCount(customTeamSize, 12);
			return `${customEventDisplayName} is a disc golf ${customEventType} with ${teamCount} teams of ${teamSize}, for ${teamCount * teamSize} planned athlete spots.`;
		}
		const participants = clampCount(customParticipantCount, 5000);
		const goal = clampCount(customFundraisingGoal, 10000000);
		return goal > 0
			? `${customEventDisplayName} is a charity run / walk for ${participants} planned participants, with a $${goal.toLocaleString('en-US')} fundraising goal.`
			: `${customEventDisplayName} is a charity run / walk for ${participants} planned participants.`;
	});

	/**
	 * Organization-level forecast structure. The Events branch only names the
	 * event — its team/athlete or participant/fundraising breakdown lives once,
	 * in customEventDiagram.
	 */
	const customOrgDiagram = $derived.by((): DiagramNode => {
		const children: DiagramNode[] = [];
		const root: DiagramNode = {
			label: customOrganization.trim() || 'Your organization',
			children
		};

		const departments: DiagramNode[] = [];
		if (customSelectedFeatures.includes('sales-department')) {
			departments.push({
				label: 'Sales department',
				tone: 'golf',
				planned: true,
				children: [
					{ label: 'Sponsorship pipeline', planned: true },
					{ label: 'Ticket sales tracking', planned: true }
				]
			});
		}
		if (customSelectedFeatures.includes('marketing-department')) {
			departments.push({
				label: 'Marketing department',
				tone: 'marketing',
				planned: true,
				children: [
					{ label: 'Campaign calendar', planned: true },
					{ label: 'Community outreach', planned: true }
				]
			});
		}
		if (customSelectedFeatures.includes('accounting-department')) {
			departments.push({
				label: 'Accounting department',
				tone: 'golf',
				planned: true,
				children: [
					{ label: 'Budgets and expenses', planned: true },
					{ label: 'Payout tracking', planned: true }
				]
			});
		}
		if (departments.length > 0) {
			children.push({ label: 'Departments', planned: true, children: departments });
		}

		if (customSelectedFeatures.includes('ticketing')) {
			children.push({
				label: 'Ticketing',
				tone: 'landing-accent',
				planned: true,
				children: [{ label: 'General admission · illustrative tier', planned: true }]
			});
		}

		const teamCount = clampCount(customTeamCount, 64);
		const sponsors: DiagramNode[] = [];
		for (const feature of selectedPackageFeatures) {
			if (feature.id === 'title-sponsor') {
				sponsors.push({ label: 'Title sponsor slot', planned: true });
			} else if (feature.id === 'league-sponsor') {
				sponsors.push({ label: 'League sponsor slot', planned: true });
			} else if (feature.id === 'hole-sponsors') {
				sponsors.push({
					label: 'Hole sponsors',
					planned: true,
					children: Array.from({ length: clampCount(customHoleSponsorCount, 36) }, (_, index) => ({
						label: `Hole ${index + 1} sponsor slot`,
						planned: true
					}))
				});
			} else if (feature.id === 'team-sponsors') {
				sponsors.push({
					label: 'Team sponsors',
					planned: true,
					children: Array.from({ length: teamCount }, (_, index) => ({
						label: `Team ${index + 1} sponsor slot`,
						planned: true
					}))
				});
			} else if (feature.id === 'marker-sponsors') {
				sponsors.push({
					label: 'Course marker sponsors',
					planned: true,
					children: Array.from(
						{ length: clampCount(customMarkerSponsorCount, 50) },
						(_, index) => ({ label: `Marker ${index + 1} sponsor slot`, planned: true })
					)
				});
			} else if (feature.id === 'shirt-sponsor') {
				sponsors.push({ label: 'T-shirt sponsor slot', planned: true });
			}
		}
		if (sponsors.length > 0) {
			children.push({ label: 'Sponsors', tone: 'golf', planned: true, children: sponsors });
		}

		// Events branch last so it sits next to the connector into the event diagram.
		children.push({
			label: 'Events',
			tone: 'landing-accent',
			children: [{ label: customEventRootLabel }]
		});

		return root;
	});

	/** Event-level forecast structure; holds the only team/athlete or participant breakdown. */
	const customEventDiagram = $derived.by((): DiagramNode => {
		if (customActivity === 'disc-golf') {
			const teamCount = clampCount(customTeamCount, 64);
			const teamSize = clampCount(customTeamSize, 12);
			const children: DiagramNode[] = [
				{
					label: `${teamCount} teams`,
					children: Array.from({ length: teamCount }, (_, index) => ({
						label: `Team ${index + 1}`,
						children: [{ label: `${teamSize} planned athlete slots`, planned: true }]
					}))
				},
				{ label: `${teamCount * teamSize} planned athlete spots`, planned: true }
			];
			if (customSelectedFeatures.includes('fantasy-competition')) {
				children.push({
					label: 'Fantasy competition',
					children: [{ label: fantasyPrizeLabel, planned: true }]
				});
			}
			if (customSelectedFeatures.includes('prizes-awards')) {
				children.push({
					label: 'Tournament awards',
					children: [{ label: `${tournamentAwardLabel} · champion`, planned: true }]
				});
			}
			return { label: customEventRootLabel, children };
		}
		const children: DiagramNode[] = [
			{ label: `${clampCount(customParticipantCount, 5000)} planned participants`, planned: true }
		];
		if (clampCount(customFundraisingGoal, 10000000) > 0) {
			children.push({
				label: `$${customFundraisingGoal.toLocaleString('en-US')} fundraising goal`,
				planned: true
			});
		}
		if (customSelectedFeatures.includes('fundraising')) {
			children.push({
				label: 'Fundraising & donations',
				tone: 'golf',
				planned: true,
				children: [{ label: 'Donation tracking toward the goal', planned: true }]
			});
		}
		return { label: customEventRootLabel, children };
	});

	function resetDemo() {
		const preset = activePreset;
		organizationName = preset.organizationName;
		tournamentName = preset.tournamentName;
		primaryInput = String(preset.primaryDefault);
		secondaryInput = String(preset.secondaryDefault);
	}

	function resetCustomBuilder() {
		customOrganization = 'Harbor Events Collective';
		customActivity = 'disc-golf';
		customEventName = 'Harbor Open';
		customEventType = 'league';
		customTeamCount = 12;
		customTeamSize = 2;
		customParticipantCount = 150;
		customFundraisingGoal = 5000;
		customSelectedFeatures = [];
		customHoleSponsorCount = 18;
		customMarkerSponsorCount = 5;
		customStep = 'organization';
		customTeamStructure = null;
		customPlayerCount = 24;
	}

	function closeDemo() {
		onClose?.();
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			closeDemo();
		}
	}

	function advanceStep(direction: number) {
		const nextIndex = customQuestionIndex + direction;
		if (nextIndex >= 0 && nextIndex < customQuestions.length) {
			customStep = customQuestions[nextIndex].key;
		}
	}

	function jumpToStep(step: BuilderStep) {
		customStep = step;
	}
</script>

{#snippet diagramNode(node: DiagramNode)}
	<li style:--tone={node.tone ? `var(--${node.tone})` : undefined}>
		<div class="flex flex-wrap items-center gap-2">
			<span>{node.label}</span>
			{#if node.planned}
				<span
					class="rounded-full border border-[var(--landing-rule)] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
					>Planned</span
				>
			{/if}
		</div>
		{#if node.children?.length}
			<ul class="children">
				{#each node.children as child (child.label)}
					{@render diagramNode(child)}
				{/each}
			</ul>
		{/if}
	</li>
{/snippet}

{#if open}
	{#if !isCustom}
		<div
			class="playground-panel mt-5 rounded-2xl border border-[var(--landing-rule)] bg-background/85 p-4 shadow-[var(--panel-shadow)] backdrop-blur-sm"
			role="dialog"
			aria-label="Organization playground"
			aria-modal="false"
			tabindex="-1"
			onkeydown={handleKeydown}
		>
			<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="text-sm font-semibold tracking-[0.12em] text-[var(--landing-accent)] uppercase">
						Try a demo
					</p>
					<div class="mt-1 flex flex-wrap items-center gap-2">
						<h3 class="text-lg font-semibold text-[var(--landing-ink)]">Organization preview</h3>
						<span
							class="rounded-full border border-[var(--landing-rule)] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
							>{activePreset.availability}</span
						>
					</div>
				</div>
				<button
					type="button"
					class="inline-flex items-center rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm font-medium text-[var(--landing-ink)] transition hover:bg-[var(--landing-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
					onclick={closeDemo}
				>
					Close
				</button>
			</div>

			<fieldset class="mb-5">
				<legend class="text-sm font-semibold text-[var(--landing-accent)]">
					First, choose an activity
				</legend>
				<div class="mt-2 grid gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
					{#each demoActivityOptions as option (option.id)}
						<label
							class="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--landing-rule)] bg-background px-3 py-2 text-sm text-[var(--landing-ink)] transition hover:bg-[var(--landing-light)]"
							class:border-[var(--landing-accent)]={demoActivity === option.id}
							class:bg-[var(--landing-light)]={demoActivity === option.id}
						>
							<input
								type="radio"
								name={`${uid}-demo-activity`}
								value={option.id}
								bind:group={demoActivity}
								class="accent-[var(--landing-accent)]"
							/>
							<span class="flex-1 font-medium">{option.label}</span>
							{#if option.availability !== 'Available setup'}
								<span
									class="rounded-full border border-[var(--landing-rule)] px-1.5 py-0.5 text-[9px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
									>{option.availability}</span
								>
							{/if}
						</label>
					{/each}
				</div>
				<p class="mt-2 text-sm text-[var(--landing-secondary-ink)]">
					Exploratory and Planned activities preview forecast placeholders only — nothing here is
					built yet.
				</p>
			</fieldset>

			<div class="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
				<div
					class="rounded-xl border border-[var(--landing-rule)] bg-[var(--landing-light)]/80 p-4"
				>
					<h4 class="text-sm font-semibold text-[var(--landing-accent)]">Quick preview</h4>
					<div class="mt-3 space-y-3">
						<div>
							<p
								class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
							>
								Organization
							</p>
							<p class="mt-1 text-lg font-semibold text-[var(--landing-ink)]">
								{organizationName.trim() || activePreset.organizationName}
							</p>
						</div>
						<div>
							<p
								class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
							>
								Event
							</p>
							<p class="mt-1 text-lg font-semibold text-[var(--landing-ink)]">
								{tournamentName.trim() || activePreset.tournamentName}
							</p>
						</div>
						<div class="rounded-lg border border-[var(--landing-rule)] bg-background/80 p-3">
							<p
								class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
							>
								{previewTitle}
							</p>
							<p class="mt-2 text-2xl font-semibold tracking-tight text-[var(--landing-ink)]">
								{previewText}
							</p>
						</div>
					</div>
				</div>

				<div class="space-y-4">
					<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
						<span>Organization name</span>
						<input
							bind:value={organizationName}
							class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition placeholder:text-[var(--landing-secondary-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
							placeholder={activePreset.organizationName}
						/>
					</label>

					<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
						<span>Event name</span>
						<input
							bind:value={tournamentName}
							class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition placeholder:text-[var(--landing-secondary-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
							placeholder={activePreset.tournamentName}
						/>
					</label>

					<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
						<span>{activePreset.primaryLabel}</span>
						<input
							bind:value={primaryInput}
							type="number"
							min={1}
							max={activePreset.maxPrimary}
							step={1}
							class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
						/>
						{#if primaryGuidance}
							<p class="text-sm text-amber-700">{primaryGuidance}</p>
						{/if}
					</label>

					<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
						<span>{activePreset.secondaryLabel}</span>
						<input
							bind:value={secondaryInput}
							type="number"
							min={1}
							max={activePreset.maxSecondary}
							step={1}
							class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
						/>
						{#if secondaryGuidance}
							<p class="text-sm text-amber-700">{secondaryGuidance}</p>
						{/if}
					</label>
				</div>
			</div>

			<div class="mt-5 flex flex-wrap items-center justify-between gap-3">
				<p class="text-sm text-[var(--landing-secondary-ink)]">
					{activePreset.kind === 'participants'
						? previewText
						: plannedValue !== null
							? `${plannedValue} planned ${spotsNoun}`
							: `Planned ${spotsNoun} update as you type.`}
				</p>
				<button
					type="button"
					class="inline-flex items-center rounded-full bg-[var(--landing-accent)] px-4 py-2 text-sm font-medium text-[var(--landing-accent-ink)] transition hover:bg-[var(--landing-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
					onclick={resetDemo}
				>
					Reset demo
				</button>
			</div>
		</div>
	{:else}
		<div
			class="playground-panel mt-5 rounded-2xl border border-[var(--landing-rule)] bg-background/85 p-4 shadow-[var(--panel-shadow)] backdrop-blur-sm"
			role="dialog"
			aria-label="Build your organization"
			aria-modal="false"
			tabindex="-1"
			onkeydown={handleKeydown}
		>
			<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
				<div>
					<p class="text-sm font-semibold tracking-[0.12em] text-[var(--landing-accent)] uppercase">
						Build it yourself
					</p>
					<h3 class="mt-1 text-lg font-semibold text-[var(--landing-ink)]">
						Create your organization
					</h3>
				</div>
				<div class="flex items-center gap-2">
					<button
						type="button"
						class="inline-flex items-center rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm font-medium text-[var(--landing-ink)] transition hover:bg-[var(--landing-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
						onclick={resetCustomBuilder}
					>
						Reset
					</button>
					<button
						type="button"
						class="inline-flex items-center rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm font-medium text-[var(--landing-ink)] transition hover:bg-[var(--landing-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
						onclick={closeDemo}
					>
						Close
					</button>
				</div>
			</div>

			<div class="grid grid-cols-1 gap-5 lg:grid-cols-[1.15fr_0.95fr]">
				<div
					class="space-y-4 rounded-xl border border-[var(--landing-rule)] bg-[var(--landing-light)]/80 p-4"
				>
					<div class="flex items-center justify-between gap-2">
						<p
							class="text-xs font-semibold tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
						>
							Question {customQuestionIndex + 1} of {customQuestions.length}
						</p>
						<div class="flex items-center gap-1">
							{#each customQuestions as question, index (question.key)}
								<button
									type="button"
									class="h-2.5 w-2.5 rounded-full border border-[var(--landing-rule)]"
									class:bg-[var(--landing-accent)]={index === customQuestionIndex}
									onclick={() => jumpToStep(question.key)}
									aria-label={`Review ${question.label}`}
								></button>
							{/each}
						</div>
					</div>

					<h4 class="text-lg font-semibold text-[var(--landing-ink)]">
						{customActivity === 'disc-golf' && customStep === 'event'
							? 'What event are you organizing?'
							: customActivity === 'disc-golf' && customStep === 'structure'
								? 'How is the league or tournament set up?'
								: customStep === 'organization'
									? 'What is your organization name?'
									: customStep === 'activity'
										? 'Which activity fits your event?'
										: customStep === 'features'
											? 'What goes in your package?'
											: 'What is the run or walk name?'}
					</h4>

					{#if customStep === 'organization'}
						<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
							<span>Organization name</span>
							<input
								bind:value={customOrganization}
								class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
								placeholder="Harbor Events Collective"
							/>
						</label>
						<div class="flex flex-wrap gap-2">
							<button
								type="button"
								class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
								onclick={() => (customOrganization = 'Harbor Events Collective')}
								>Harbor Events Collective</button
							>
							<button
								type="button"
								class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
								onclick={() => (customOrganization = 'Riverbend Community Foundation')}
								>Riverbend Community Foundation</button
							>
						</div>
					{:else if customStep === 'activity'}
						<div class="grid gap-2 sm:grid-cols-2">
							<button
								type="button"
								class="rounded-xl border border-[var(--landing-rule)] bg-background p-3 text-left"
								class:border-[var(--landing-accent)]={customActivity === 'disc-golf'}
								onclick={() => (customActivity = 'disc-golf')}
							>
								<span class="block text-base font-semibold text-[var(--landing-ink)]"
									>Disc golf</span
								>
								<span class="mt-1 block text-sm text-[var(--landing-secondary-ink)]"
									>League or tournament</span
								>
							</button>
							<button
								type="button"
								class="rounded-xl border border-[var(--landing-rule)] bg-background p-3 text-left"
								class:border-[var(--landing-accent)]={customActivity === 'charity-run-walk'}
								onclick={() => (customActivity = 'charity-run-walk')}
							>
								<span class="block text-base font-semibold text-[var(--landing-ink)]"
									>Charity run / walk</span
								>
								<span class="mt-1 block text-sm text-[var(--landing-secondary-ink)]"
									>Participants and fundraising</span
								>
							</button>
						</div>
					{:else if customStep === 'event'}
						<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
							<span>{customActivity === 'disc-golf' ? 'Event name' : 'Run or walk name'}</span>
							<input
								bind:value={customEventName}
								class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
								placeholder={customActivity === 'disc-golf'
									? 'Harbor Open'
									: 'Riverbend 5K Run & Walk'}
							/>
						</label>
						<div class="flex flex-wrap gap-2">
							{#if customActivity === 'disc-golf'}
								<button
									type="button"
									class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
									onclick={() => (customEventName = 'Harbor Open')}>Harbor Open</button
								>
								<button
									type="button"
									class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
									onclick={() => (customEventName = 'Sunset Cup')}>Sunset Cup</button
								>
							{:else}
								<button
									type="button"
									class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
									onclick={() => (customEventName = 'Riverbend 5K Run & Walk')}
									>Riverbend 5K Run & Walk</button
								>
								<button
									type="button"
									class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
									onclick={() => (customEventName = 'Neighborhood 10K')}>Neighborhood 10K</button
								>
							{/if}
						</div>
					{:else if customStep === 'structure'}
						{#if customActivity === 'disc-golf'}
							<div class="grid gap-3 md:grid-cols-2">
								<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
									<span>Event type</span>
									<div class="flex gap-2">
										<button
											type="button"
											class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
											class:border-[var(--landing-accent)]={customEventType === 'league'}
											onclick={() => (customEventType = 'league')}>League</button
										>
										<button
											type="button"
											class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
											class:border-[var(--landing-accent)]={customEventType === 'tournament'}
											onclick={() => (customEventType = 'tournament')}>Tournament</button
										>
									</div>
								</label>
								<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
									<span>Teams</span>
									<input
										bind:value={customTeamCount}
										type="number"
										min={1}
										max={64}
										step={1}
										class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
									/>
								</label>
								<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
									<span>Athletes per team</span>
									<input
										bind:value={customTeamSize}
										type="number"
										min={1}
										max={12}
										step={1}
										class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
									/>
								</label>
							</div>
							{#if customPlayerCount === 24 && customTeamStructure === null}
								<div
									class="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
								>
									Are those 24 players competing as individuals or as teams?
									<div class="mt-2 flex flex-wrap gap-2">
										<button
											type="button"
											class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
											onclick={() => {
												customTeamStructure = 'individuals';
												customTeamCount = 1;
												customTeamSize = 1;
											}}>Individuals</button
										>
										<button
											type="button"
											class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
											onclick={() => {
												customTeamStructure = 'teams';
												customTeamCount = 12;
												customTeamSize = 2;
											}}>Teams</button
										>
									</div>
								</div>
							{/if}
						{:else}
							<div class="grid gap-3 md:grid-cols-2">
								<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
									<span>Planned participants</span>
									<input
										bind:value={customParticipantCount}
										type="number"
										min={1}
										max={5000}
										step={1}
										class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
									/>
								</label>
								<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
									<span>Fundraising goal</span>
									<input
										bind:value={customFundraisingGoal}
										type="number"
										min={1}
										max={10000000}
										step={1}
										class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
									/>
								</label>
							</div>
						{/if}
					{:else if customStep === 'features'}
						<div class="flex flex-wrap items-center justify-between gap-2">
							<p class="text-sm text-[var(--landing-secondary-ink)]">
								Click everything you want to forecast. All selections are planned placeholders.
							</p>
							<button
								type="button"
								class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm font-medium text-[var(--landing-accent)] transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
								onclick={selectWholePackage}
								disabled={allPackageFeaturesSelected}
							>
								{#if allPackageFeaturesSelected}
									<span class="inline-flex items-center gap-1.5">
										<svg viewBox="0 0 20 20" fill="none" class="size-4" aria-hidden="true">
											<path
												d="M5 10.5 8.25 13.75 15 7"
												stroke="currentColor"
												stroke-width="1.8"
												stroke-linecap="round"
												stroke-linejoin="round"
											/>
										</svg>
										Whole package added
									</span>
								{:else}
									Add the whole package
								{/if}
							</button>
						</div>
						<div class="grid gap-2 sm:grid-cols-2">
							{#each availablePackageFeatures as feature (feature.id)}
								{@const selected = customSelectedFeatures.includes(feature.id)}
								<button
									type="button"
									class="rounded-xl border border-[var(--landing-rule)] bg-background p-3 text-left"
									class:border-[var(--landing-accent)]={selected}
									class:bg-[var(--landing-light)]={selected}
									aria-pressed={selected}
									onclick={() => toggleFeature(feature.id)}
								>
									{#if feature.id === 'fantasy-competition'}
										<span
											class="mb-2 block text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
										>
											Fantasy
										</span>
									{/if}
									{#if feature.id === 'prizes-awards'}
										<span
											class="mb-2 block text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
										>
											Prizes
										</span>
									{/if}
									<span class="flex items-center justify-between gap-2">
										<span class="text-base font-semibold text-[var(--landing-ink)]"
											>{feature.label}</span
										>
										<span
											class="rounded-full border border-[var(--landing-rule)] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
											>{selected ? 'Added' : 'Planned'}</span
										>
									</span>
									<span class="mt-1 block text-sm text-[var(--landing-secondary-ink)]"
										>{feature.description}</span
									>
								</button>
							{/each}
						</div>
						{#if customSelectedFeatures.includes('fantasy-competition') && customActivity === 'disc-golf'}
							<div
								class="mt-3 rounded-xl border border-[var(--landing-rule)] bg-[var(--landing-light)] p-3"
							>
								<p class="text-sm font-semibold text-[var(--landing-ink)]">
									What can fantasy players win?
								</p>
								<div class="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
									<label class="grid gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
										<span>Fantasy prize</span>
										<input
											bind:value={customFantasyPrize}
											type="text"
											placeholder="Fantasy champion prize pack"
											class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
										/>
									</label>
									<button
										type="button"
										class="rounded-full border border-[var(--landing-rule)] px-3 py-2 text-sm font-medium text-[var(--landing-ink)]"
										onclick={() => setFantasyPrize(customFantasyPrize)}
									>
										Use prize
									</button>
								</div>
								<div class="mt-3 flex flex-wrap gap-2">
									<button
										type="button"
										class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
										class:border-[var(--landing-accent)]={customFantasyPrizeChoice === 'custom'}
										onclick={() => setFantasyPrize(customFantasyPrize)}
									>
										Choose prize
									</button>
									<button
										type="button"
										class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm"
										class:border-[var(--landing-accent)]={customFantasyPrizeChoice === 'later'}
										onclick={chooseFantasyPrizeLater}
									>
										Decide later
									</button>
								</div>
								<p class="mt-2 text-sm text-[var(--landing-secondary-ink)]">
									Current fantasy prize: <span class="font-medium text-[var(--landing-ink)]"
										>{fantasyPrizeLabel}</span
									>
								</p>
							</div>
						{/if}
						{#if customSelectedFeatures.includes('prizes-awards') && customActivity === 'disc-golf'}
							<label
								class="mt-3 grid max-w-72 gap-1.5 text-sm font-medium text-[var(--landing-ink)]"
							>
								<span>Tournament award</span>
								<input
									bind:value={customTournamentAward}
									type="text"
									placeholder="Champion trophy"
									class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
								/>
							</label>
						{/if}
						{#if customSelectedFeatures.includes('hole-sponsors') && customActivity === 'disc-golf'}
							<label class="grid max-w-56 gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
								<span>Hole sponsor slots</span>
								<input
									bind:value={customHoleSponsorCount}
									type="number"
									min={1}
									max={36}
									step={1}
									class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
								/>
							</label>
						{/if}
						{#if customSelectedFeatures.includes('marker-sponsors') && customActivity === 'charity-run-walk'}
							<label class="grid max-w-56 gap-1.5 text-sm font-medium text-[var(--landing-ink)]">
								<span>Course marker sponsor slots</span>
								<input
									bind:value={customMarkerSponsorCount}
									type="number"
									min={1}
									max={50}
									step={1}
									class="min-h-11 max-w-full min-w-0 rounded-md border border-[var(--landing-rule)] bg-background px-3 text-base text-[var(--landing-ink)] shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
								/>
							</label>
						{/if}
						<p class="text-sm text-[var(--landing-secondary-ink)]">
							Planned placeholders stay separate from registrations.
						</p>
					{/if}

					<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
						<div class="flex flex-wrap gap-2">
							<button
								type="button"
								class="rounded-full border border-[var(--landing-rule)] px-3 py-1.5 text-sm font-medium text-[var(--landing-ink)] disabled:cursor-not-allowed disabled:opacity-40"
								disabled={customQuestionIndex === 0}
								onclick={() => advanceStep(-1)}
							>
								Back
							</button>
							<button
								type="button"
								class="rounded-full bg-[var(--landing-accent)] px-4 py-2 text-sm font-medium text-[var(--landing-accent-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)]"
								onclick={() => advanceStep(1)}
							>
								{customQuestionIndex === customQuestions.length - 1 ? 'Finish' : 'Next'}
							</button>
						</div>
					</div>
				</div>

				<div class="rounded-xl border border-[var(--landing-rule)] bg-background/80 p-4">
					<div class="mb-3 flex items-center justify-between gap-2">
						<h4 class="text-sm font-semibold text-[var(--landing-accent)]">Live setup</h4>
						<span
							class="rounded-full border border-[var(--landing-rule)] px-2 py-0.5 text-xs font-medium text-[var(--landing-secondary-ink)]"
						>
							{customActivity === 'disc-golf'
								? `${customTeamCount * customTeamSize} planned athlete spots`
								: `${customParticipantCount} planned participants`}
						</span>
					</div>
					<div class="space-y-2">
						{#each customCurrentSummary as item (item.step)}
							<button
								type="button"
								class="flex w-full items-center justify-between gap-3 rounded-lg border border-[var(--landing-rule)] bg-[var(--landing-light)] px-3 py-2 text-left transition hover:bg-background"
								onclick={() => jumpToStep(item.step)}
							>
								<div>
									<p
										class="text-[11px] font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
									>
										{item.label}
									</p>
									<p class="mt-1 text-sm font-medium text-[var(--landing-ink)]">{item.value}</p>
								</div>
								<span class="text-xs font-medium text-[var(--landing-accent)]">Edit</span>
							</button>
						{/each}
					</div>

					<div
						class="mt-4 rounded-xl border border-[var(--landing-rule)] bg-[var(--landing-light)] p-3"
					>
						<p
							class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
						>
							Illustrative monthly estimate
						</p>
						<p class="mt-2 text-2xl font-semibold tracking-tight text-[var(--landing-ink)]">
							${illustrativeMonthlyEstimate}<span
								class="text-sm font-medium text-[var(--landing-secondary-ink)]">/month</span
							>
						</p>
						<p class="mt-1 text-sm text-[var(--landing-secondary-ink)]">
							{selectedPackageFeatures.length} planned features × $10/month. Illustrative only — not a
							quote.
						</p>
					</div>

					<div
						class="mt-4 rounded-xl border border-[var(--landing-rule)] bg-[var(--landing-light)] p-3"
					>
						<p
							class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
						>
							Preview
						</p>
						<div class="mt-3 space-y-3">
							{#if customActivity === 'disc-golf'}
								<p class="text-base font-semibold text-[var(--landing-ink)]">
									{customOrganization.trim() || 'Your organization'} · {customEventName.trim() ||
										'Harbor Open'} · {customEventType}
								</p>
								<p class="text-sm text-[var(--landing-secondary-ink)]">
									{customTeamCount} teams of {customTeamSize} gives {customTeamCount *
										customTeamSize} planned athlete spots.
								</p>
							{:else}
								<p class="text-base font-semibold text-[var(--landing-ink)]">
									{customOrganization.trim() || 'Your organization'} is planning {customEventName.trim() ||
										'your run or walk'} for {customParticipantCount} participants with a fundraising goal
									of ${customFundraisingGoal.toLocaleString('en-US')}.
								</p>
							{/if}
						</div>
					</div>

					<div class="mt-4 rounded-xl border border-[var(--landing-rule)] bg-background p-3">
						<p
							class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
						>
							Organization hierarchy
						</p>
						<ul class="mt-3 space-y-2 text-sm text-[var(--landing-ink)]">
							<li>
								<div class="font-semibold">{customHierarchy().label}</div>
								{#if customHierarchy().children.length > 0}
									<ul class="children">
										{#each customHierarchy().children as child (child.label)}
											<li>
												<div class="flex items-center gap-2">
													<span>{child.label}</span>
													{#if child.planned}
														<span
															class="rounded-full border border-[var(--landing-rule)] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
															>Planned</span
														>
													{/if}
												</div>
												{#if child.children?.length}
													<ul class="children">
														{#each child.children as grandchild (grandchild.label)}
															<li>
																<div class="flex items-center gap-2">
																	<span>{grandchild.label}</span>
																	{#if grandchild.planned}
																		<span
																			class="rounded-full border border-[var(--landing-rule)] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
																			>Planned</span
																		>
																	{/if}
																</div>
															</li>
														{/each}
													</ul>
												{/if}
											</li>
										{/each}
									</ul>
								{/if}
							</li>
						</ul>
					</div>
				</div>
			</div>

			<div class="mt-5 rounded-xl border border-[var(--landing-rule)] bg-background/80 p-4">
				<div class="mb-3 flex flex-wrap items-center gap-2">
					<h4 class="text-sm font-semibold text-[var(--landing-accent)]">
						Complete forecast diagram
					</h4>
					<span
						class="rounded-full border border-[var(--landing-rule)] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] text-[var(--landing-secondary-ink)] uppercase"
						>Planned</span
					>
				</div>

				<div class="grid gap-5 lg:grid-cols-[0.9fr_1.5fr]">
					<div>
						<p
							class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
						>
							Organization setup
						</p>
						<p class="mt-2 text-sm text-[var(--landing-ink)]">{customOrgSentence}</p>
						<p class="mt-3 text-sm text-[var(--landing-secondary-ink)]">
							Illustrative monthly estimate: ${illustrativeMonthlyEstimate}/month ({selectedPackageFeatures.length}
							planned features × $10/month). Planned placeholders stay separate from registrations.
						</p>
					</div>
					<div>
						<p
							class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
						>
							Organization diagram
						</p>
						<ul class="forecast mt-2 text-sm text-[var(--landing-ink)]">
							{@render diagramNode(customOrgDiagram)}
						</ul>
					</div>
				</div>

				{#if customEventConfigured}
					<div class="mt-2 grid gap-5 lg:grid-cols-[0.9fr_1.5fr]">
						<div class="hidden lg:block"></div>
						<div class="flex items-center gap-2 pl-4">
							<span class="flex flex-col items-center" aria-hidden="true">
								<span class="h-5 w-px bg-[var(--landing-accent)]"></span>
								<span class="text-[10px] leading-none text-[var(--landing-accent)]">▼</span>
							</span>
							<span class="text-xs font-medium text-[var(--landing-secondary-ink)]">
								Events → {customEventRootLabel}
							</span>
						</div>
					</div>

					<div class="mt-2 grid gap-5 lg:grid-cols-[0.9fr_1.5fr]">
						<div>
							<p
								class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
							>
								Event setup
							</p>
							<p class="mt-2 text-sm text-[var(--landing-ink)]">{customEventSentence}</p>
						</div>
						<div>
							<p
								class="text-xs font-medium tracking-[0.12em] text-[var(--landing-secondary-ink)] uppercase"
							>
								Event diagram
							</p>
							<ul class="forecast mt-2 text-sm text-[var(--landing-ink)]">
								{@render diagramNode(customEventDiagram)}
							</ul>
						</div>
					</div>
				{/if}
			</div>
		</div>
	{/if}
{/if}

<style>
	.playground-panel {
		overflow-wrap: anywhere;
		accent-color: var(--gaming);
	}
	.playground-panel button[aria-pressed='true'],
	.playground-panel label:has(input:checked) {
		background: var(--wash);
		border-color: var(--gaming);
		box-shadow: 0 0 0 3px var(--edge);
	}
	.forecast {
		--tone: var(--gaming);
	}
	.forecast li > div {
		padding: 0.55rem 0.75rem;
		border: 1px solid var(--edge);
		border-radius: 0.85rem;
		background: var(--surface);
		box-shadow: var(--panel-shadow);
	}
	.forecast > li > div {
		background: var(--root-fill);
		color: white;
		box-shadow: var(--root-shadow);
		font-weight: 600;
	}
	.forecast > li > .children > li > div {
		background: color-mix(in srgb, var(--tone) 10%, var(--surface));
		color: var(--tone);
		font-weight: 600;
	}
	.children li > div {
		border-color: color-mix(in srgb, var(--tone) 30%, var(--surface));
	}
	.children li:has(> .children) > div {
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 8%, var(--surface));
	}
	.children {
		padding-left: 1.5rem;
	}
	.children li {
		position: relative;
		padding-top: 0.75rem;
	}
	.children li::before,
	.children li::after,
	.children li > div::before {
		content: '';
		position: absolute;
		left: -0.9rem;
		top: 0;
	}
	.children li:not(:last-child)::before {
		height: 100%;
		border-left: 2px solid color-mix(in srgb, var(--tone) 60%, var(--surface));
	}
	.children li::after {
		height: 2rem;
		width: 0.9rem;
		border: solid var(--tone);
		border-width: 0 0 2px 2px;
		border-radius: 0 0 0 0.8rem;
	}
	.children li > div::before {
		top: 1.72rem;
		left: -0.25rem;
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: var(--tone);
	}
</style>
