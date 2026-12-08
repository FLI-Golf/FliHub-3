<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { fly } from 'svelte/transition';
	import {
		ArrowLeft,
		ArrowRight,
		CalendarDays,
		CircleDollarSign,
		Globe,
		HandCoins,
		Megaphone,
		RadioTower,
		ShieldCheck,
		Volleyball,
		Timer,
		RectangleHorizontal,
		LayoutGrid,
		Goal,
		Gavel,
		Dog,
		Dices,
		Crown,
		CircleDotDashed,
		CarFront,
		CircleDot,
		ChevronDown,
		ClipboardList,
		Disc3,
		Eye,
		Flag,
		Footprints,
		Focus,
		HeartHandshake,
		ListOrdered,
		MapPin,
		Pause,
		Play,
		Sparkles,
		Target,
		Ticket,
		Trophy,
		Users,
		UsersRound
	} from 'lucide-svelte';
	import { activities } from '$lib/setup/preview';
	import { resolve } from '$app/paths';
	import logoIcon from '#lib/assets/logos/logo_f.png';
	import { Button } from '$lib/components/ui/button/index.js';
	import OrganizationPlayground from '$lib/components/OrganizationPlayground.svelte';

	const monthlyRatePerFeature = 10;
	const sceneDuration = 5500;
	const overviewDuration = 9000;
	type BranchDetail = {
		label: string;
		description: string;
		icon?: typeof Ticket;
		status?: 'Available' | 'Planned';
	};
	type Branch = {
		label: string;
		icon?: typeof Ticket;
		tint?: string;
		features: { label: string; icon: typeof Ticket; planned?: boolean }[];
		details: BranchDetail[];
	};

	const registration = { label: 'Registration', icon: ClipboardList, planned: true };
	const ticketing: BranchDetail = {
		label: 'Ticketing',
		status: 'Planned',
		description: 'Spectator admission for compatible events.'
	};
	const organizationTeam: Branch = {
		label: 'Organization team',
		features: [],
		details: [
			{
				label: 'Owner & Admin',
				description: 'Configure the organization and manage its workflows.'
			},
			{
				label: 'Scorekeeper',
				description: 'Records scores for assigned groups in supported competitions.'
			},
			{ label: 'Viewer', description: 'Read-only access to organization workflows.' },
			{
				label: 'Sales',
				status: 'Planned',
				description: 'Dedicated staff access. Owners and Admins handle sponsorship sales today.'
			},
			{
				label: 'Marketing',
				status: 'Planned',
				description: 'Dedicated staff access for event promotion.'
			}
		]
	};
	const discGolfBranches: Branch[] = [
		{
			label: 'Participants',
			features: [
				registration,
				{ label: 'Teams', icon: UsersRound },
				{ label: 'Rosters', icon: ClipboardList }
			],
			details: [
				{
					label: 'Athletes',
					status: 'Available',
					description: 'Manage organization athlete records.'
				}
			]
		},
		{
			label: 'Event operations',
			features: [
				{ label: 'Courses', icon: MapPin },
				{ label: 'Schedule', icon: CalendarDays },
				{ label: 'Rounds', icon: Flag },
				{ label: 'Scorecards', icon: Target }
			],
			details: [
				{
					label: 'Group assignments',
					status: 'Available',
					description: 'Assign eligible athletes and scorekeepers to event groups.'
				},
				ticketing,
				{
					label: 'Sponsorships',
					status: 'Available',
					description: 'Track sponsors and sales stages for the organization.'
				},
				{
					label: 'Reimbursements & expenses',
					status: 'Available',
					description: 'Submit and review organization expenses.'
				}
			]
		},
		{
			label: 'Results & fans',
			features: [
				{ label: 'Standings', icon: ListOrdered },
				{ label: 'Publishing', icon: Trophy },
				{ label: 'Fantasy', icon: Sparkles }
			],
			details: [
				{
					label: 'Public pages',
					status: 'Available',
					description: 'Publish event results and competition standings once approved.'
				}
			]
		},
		organizationTeam
	];
	const walkBranches: Branch[] = [
		{
			label: 'Participants',
			features: [registration, { label: 'Participant list', icon: Users }],
			details: [
				{
					label: 'Participant records',
					status: 'Available',
					description: 'Manage the organization’s participant list.'
				}
			]
		},
		{
			label: 'Event operations',
			features: [],
			details: [ticketing]
		},
		{
			label: 'Giving',
			features: [{ label: 'Fundraising', icon: HeartHandshake, planned: true }],
			details: [
				{
					label: 'Fundraising goals',
					status: 'Planned',
					description: 'Track progress toward the charity event’s fundraising goal.'
				}
			]
		},
		organizationTeam
	];
	type Scene = LeagueScene | WalkScene | ConceptScene;
	type LeagueScene = {
		event: string;
		teamCount: number;
		teamSize: number;
		fantasy: boolean;
		sentence?: string;
		branches: Branch[];
	};
	type WalkScene = {
		event: string;
		participantCount: number;
		sentence?: string;
		branches: Branch[];
	};
	type ConceptScene = { event: string; sentence: string; capacity: string; branches: Branch[] };

	const league: LeagueScene = {
		event: 'League',
		teamCount: 8,
		teamSize: 2,
		fantasy: true,
		branches: discGolfBranches
	};
	const smallerLeague = { ...league, teamCount: 6 };
	const walk: WalkScene = { event: 'Annual walk', participantCount: 100, branches: walkBranches };
	const scenes = [
		{ id: 'disc-golf', scene: league },
		{ id: 'disc-golf', scene: smallerLeague },
		{ id: 'disc-golf', scene: { ...smallerLeague, fantasy: false } },
		{ id: 'charity-run-walk', scene: walk }
	];
	// Tour step 0 is the organization overview; steps 1.. are the event scenes.
	const tourLength = scenes.length + 1;

	type Availability = 'Available setup' | 'Exploratory' | 'Planned';
	type CatalogExample = {
		id: string;
		label: string;
		icon: typeof Ticket;
		availability: Availability;
		scene: Scene;
	};

	function branchIcon(label: string) {
		if (/people|participant|team|entry/i.test(label)) return Users;
		if (/event|operation|show/i.test(label)) return CalendarDays;
		if (/sponsor|finance|giving/i.test(label)) return HandCoins;
		if (/result|communication/i.test(label)) return RadioTower;
		return ShieldCheck;
	}

	function branchTint(label: string) {
		if (/people|participant|team|entry/i.test(label)) return 'people';
		if (/event|operation|show/i.test(label)) return 'events';
		if (/sponsor|finance|giving/i.test(label)) return 'finance';
		return 'results';
	}

	function detailIcon(label: string) {
		if (/owner|admin/i.test(label)) return ShieldCheck;
		if (/scorekeeper|scoring|scorecard/i.test(label)) return ClipboardList;
		if (/viewer|review|check-in/i.test(label)) return Eye;
		if (/ticket/i.test(label)) return Ticket;
		if (/sponsor|sales|fundrais/i.test(label)) return HandCoins;
		if (/marketing/i.test(label)) return Megaphone;
		if (/expense|reimburse/i.test(label)) return CircleDollarSign;
		if (/judg|rule|eligib|order/i.test(label)) return Gavel;
		if (/timing|time/i.test(label)) return Timer;
		if (/result|standing|progression|award|placement|vote|winner/i.test(label)) return Trophy;
		if (/public/i.test(label)) return Globe;
		if (/course|hole|display|assignment/i.test(label)) return MapPin;
		if (/team|pair|partner|seeding|squad|roster|group/i.test(label)) return UsersRound;
		if (/athlete|participant|player|entr|class|categor|configuration/i.test(label)) return Users;
		return ClipboardList;
	}

	function exampleBranch(
		label: string,
		features: [label: string, icon: typeof Ticket, planned?: boolean][],
		details: BranchDetail[]
	): Branch {
		return {
			label,
			features: features.map(([label, icon, planned = true]) => ({ label, icon, planned })),
			details,
			icon: branchIcon(label),
			tint: branchTint(label)
		};
	}

	const raceResults: BranchDetail = {
		label: 'Timing & race results',
		status: 'Planned',
		description: 'Review finish times before making results public.'
	};
	const matchProgression: BranchDetail = {
		label: 'Match progression',
		status: 'Planned',
		description: 'Use confirmed results to move competitors to the next stage.'
	};
	const judgingReview: BranchDetail = {
		label: 'Judging review',
		status: 'Planned',
		description: 'Review judges’ scores and resolve ties before publishing awards.'
	};

	const concepts: Record<string, { icon: typeof Ticket; scene: ConceptScene }> = {
		golf: {
			icon: Flag,
			scene: {
				event: 'Club stroke-play open',
				sentence:
					'I’m running a club open for 48 golfers. Set up the course and tee times, then collect stroke scorecards and publish the standings.',
				capacity: '48 planned golfer spots',
				branches: [
					exampleBranch(
						'Event operations',
						[
							['Course', MapPin, false],
							['Tee times', CalendarDays, false]
						],
						[
							{
								label: 'Hole configuration',
								status: 'Available',
								description: 'Set hole distances and par for the course.'
							}
						]
					),
					exampleBranch(
						'Scoring & results',
						[
							['Stroke scorecards', ClipboardList, false],
							['Standings', ListOrdered, false]
						],
						[
							{
								label: 'Official results',
								status: 'Available',
								description: 'Review and approve stroke totals before publishing.'
							}
						]
					)
				]
			}
		},
		baseball: {
			icon: CircleDot,
			scene: {
				event: 'Summer baseball season',
				sentence:
					'I’m running a summer league for 8 baseball teams. Keep team rosters, schedule games across two fields, and publish the standings.',
				capacity: '8 teams · 2 fields',
				branches: [
					exampleBranch(
						'Teams',
						[['Rosters', UsersRound]],
						[
							{
								label: 'Player eligibility',
								status: 'Planned',
								description: 'Check roster eligibility before each game.'
							}
						]
					),
					exampleBranch(
						'Event operations',
						[
							['Fields', MapPin],
							['Games', CalendarDays]
						],
						[ticketing]
					),
					exampleBranch('Results', [['Standings', ListOrdered]], [matchProgression]),
					organizationTeam
				]
			}
		},
		basketball: {
			icon: Volleyball,
			scene: {
				event: 'Weekend basketball cup',
				sentence:
					'I need to place 12 basketball teams in pools, schedule games on three courts, and record scores to seed the playoffs.',
				capacity: '12 teams · 3 courts',
				branches: [
					exampleBranch(
						'Teams',
						[['Pools', UsersRound]],
						[
							{
								label: 'Team seeding',
								status: 'Planned',
								description: 'Place teams into pools before play begins.'
							}
						]
					),
					exampleBranch(
						'Event operations',
						[
							['Courts', MapPin],
							['Game schedule', CalendarDays]
						],
						[ticketing]
					),
					exampleBranch(
						'Results',
						[
							['Scores', ClipboardList],
							['Playoff seeding', Trophy]
						],
						[matchProgression]
					)
				]
			}
		},
		bowling: {
			icon: CircleDotDashed,
			scene: {
				event: 'Friday doubles series',
				sentence:
					'Reserve lanes for 16 doubles pairs, schedule a three-game series, and rank pairs by their total pins.',
				capacity: '16 pairs · 32 planned bowler spots',
				branches: [
					exampleBranch(
						'Participants',
						[['Doubles pairs', UsersRound]],
						[
							{
								label: 'Pair entries',
								status: 'Planned',
								description: 'Confirm the two bowlers competing in each pair.'
							}
						]
					),
					exampleBranch(
						'Event operations',
						[
							['Lane assignments', MapPin],
							['Game series', CalendarDays]
						],
						[
							{
								label: 'Handicap rules',
								status: 'Planned',
								description: 'Set the handicap calculation before the series.'
							}
						]
					),
					exampleBranch(
						'Results',
						[['Pin totals', ListOrdered]],
						[
							{
								label: 'Tie rules',
								status: 'Planned',
								description: 'Decide how pairs with equal totals are ranked.'
							}
						]
					)
				]
			}
		},
		running: {
			icon: Timer,
			scene: {
				event: 'Riverfront 10K',
				sentence:
					'I’m organizing a 10K for 250 runners. Register runners, share the route, assign start waves, and publish finish times.',
				capacity: '250 planned runner spots · 10 km',
				branches: [
					exampleBranch(
						'Participants',
						[['Runner registration', ClipboardList]],
						[
							{
								label: 'Check-in',
								status: 'Planned',
								description: 'Confirm which registered runners start the race.'
							}
						]
					),
					exampleBranch(
						'Race operations',
						[
							['Route', MapPin],
							['Start waves', CalendarDays]
						],
						[
							{
								label: 'Start assignments',
								status: 'Planned',
								description: 'Give each runner a place in a start wave.'
							}
						]
					),
					exampleBranch('Results', [['Finish times', Timer]], [raceResults])
				]
			}
		},
		pickleball: {
			icon: RectangleHorizontal,
			scene: {
				event: 'Community doubles ladder',
				sentence:
					'Put 20 pickleball pairs on four courts for a Saturday doubles ladder. Schedule matches and update the ladder standings after each result.',
				capacity: '20 pairs · 4 courts',
				branches: [
					exampleBranch(
						'Participants',
						[['Doubles pairs', UsersRound]],
						[
							{
								label: 'Partner changes',
								status: 'Planned',
								description: 'Review changes to a pair before its next match.'
							}
						]
					),
					exampleBranch(
						'Event operations',
						[
							['Courts', MapPin],
							['Matches', CalendarDays]
						],
						[matchProgression]
					),
					exampleBranch(
						'Results',
						[['Ladder standings', ListOrdered]],
						[
							{
								label: 'Ladder rules',
								status: 'Planned',
								description: 'Set how confirmed results move pairs up or down.'
							}
						]
					)
				]
			}
		},
		darts: {
			icon: Target,
			scene: {
				event: 'Pub 501 knockout',
				sentence:
					'Enter 24 players in a 501 knockout. Use a bracket, score best-of-five legs, and post each match winner.',
				capacity: '24 planned player spots · best of 5 legs',
				branches: [
					exampleBranch(
						'Participants',
						[['Player entries', Users]],
						[
							{
								label: 'Draw order',
								status: 'Planned',
								description: 'Confirm entries before assigning the bracket.'
							}
						]
					),
					exampleBranch(
						'Competition',
						[
							['Bracket', ListOrdered],
							['Leg scores', Target]
						],
						[matchProgression]
					),
					exampleBranch(
						'Results',
						[['Match winners', Trophy]],
						[
							{
								label: 'Result review',
								status: 'Planned',
								description: 'Confirm the winner before advancing the bracket.'
							}
						]
					)
				]
			}
		},
		billiards: {
			icon: Dices,
			scene: {
				event: 'Eight-ball round robin',
				sentence:
					'I’m hosting a 16-player eight-ball round robin. Assign tables, schedule matches, record racks won, and rank players by match results.',
				capacity: '16 planned player spots',
				branches: [
					exampleBranch(
						'Event operations',
						[
							['Table assignments', MapPin],
							['Match schedule', CalendarDays]
						],
						[
							{
								label: 'Discipline rules',
								status: 'Planned',
								description: 'Set the eight-ball match format and race length.'
							}
						]
					),
					exampleBranch(
						'Results',
						[
							['Rack scores', ClipboardList],
							['Match standings', ListOrdered]
						],
						[
							{
								label: 'Tie rules',
								status: 'Planned',
								description: 'Decide how equal match records are ranked.'
							}
						]
					)
				]
			}
		},
		archery: {
			icon: Focus,
			scene: {
				event: 'Indoor target shoot',
				sentence:
					'Enter 40 archers in recurve and compound divisions. Assign shooting lanes, score each end, and rank archers within their division.',
				capacity: '40 planned archer spots · 2 divisions',
				branches: [
					exampleBranch(
						'Participants',
						[
							['Archer entries', Users],
							['Divisions', UsersRound]
						],
						[
							{
								label: 'Equipment categories',
								status: 'Planned',
								description: 'Confirm each archer’s bow classification.'
							}
						]
					),
					exampleBranch(
						'Event operations',
						[
							['Shooting lanes', MapPin],
							['End scores', Target]
						],
						[
							{
								label: 'Scoring rules',
								status: 'Planned',
								description: 'Set arrows per end and the rules for target scores.'
							}
						]
					),
					exampleBranch(
						'Results',
						[['Division standings', ListOrdered]],
						[
							{
								label: 'Tie rules',
								status: 'Planned',
								description: 'Define the shoot-off or countback procedure.'
							}
						]
					)
				]
			}
		},
		'dog-show': {
			icon: Dog,
			scene: {
				event: 'County dog show',
				sentence:
					'Register 60 dogs with their handlers. Put dogs into breed classes, schedule ring judging, and post class awards.',
				capacity: '60 planned dog entries',
				branches: [
					exampleBranch(
						'Entries',
						[
							['Dogs & handlers', Dog],
							['Breed classes', LayoutGrid]
						],
						[
							{
								label: 'Class eligibility',
								status: 'Planned',
								description: 'Review breed and entry requirements before assigning a class.'
							}
						]
					),
					exampleBranch('Show operations', [['Ring judging', Gavel]], [ticketing]),
					exampleBranch('Results', [['Class awards', Trophy]], [judgingReview])
				]
			}
		},
		'car-show': {
			icon: CarFront,
			scene: {
				event: 'Classic car showcase',
				sentence:
					'I’m hosting a classic car show for 80 vehicles. Register exhibitors by vehicle class, assign judges, and publish awards for each class.',
				capacity: '80 planned vehicle entries',
				branches: [
					exampleBranch(
						'Entries',
						[
							['Exhibitors', Users],
							['Vehicle classes', CarFront]
						],
						[
							{
								label: 'Display assignments',
								status: 'Planned',
								description: 'Assign each registered vehicle a place in its display area.'
							}
						]
					),
					exampleBranch('Event operations', [['Judging', Gavel]], [ticketing]),
					exampleBranch('Results', [['Class awards', Trophy]], [judgingReview]),
					organizationTeam
				]
			}
		},
		pageant: {
			icon: Crown,
			scene: {
				event: 'Community talent pageant',
				sentence:
					'Enter 18 contestants and schedule interview and talent rounds. Record judges’ scores, then publish placements and awards.',
				capacity: '18 planned contestant spots · 2 rounds',
				branches: [
					exampleBranch(
						'Entries',
						[['Contestants', Users]],
						[
							{
								label: 'Entry review',
								status: 'Planned',
								description: 'Confirm contestants before creating the running order.'
							}
						]
					),
					exampleBranch(
						'Show operations',
						[
							['Round schedule', CalendarDays],
							['Judges’ scores', Gavel]
						],
						[ticketing]
					),
					exampleBranch(
						'Results',
						[
							['Placements', ListOrdered],
							['Awards', Trophy]
						],
						[judgingReview]
					)
				]
			}
		},
		other: {
			icon: LayoutGrid,
			scene: {
				event: 'Neighborhood garden showcase',
				sentence:
					'Register 30 garden exhibits, assign display plots, and open visitor voting for a people’s choice award.',
				capacity: '30 planned exhibit entries',
				branches: [
					exampleBranch(
						'Entries',
						[['Exhibit registration', ClipboardList]],
						[
							{
								label: 'Entry review',
								status: 'Planned',
								description: 'Confirm which exhibits are ready to display.'
							}
						]
					),
					exampleBranch(
						'Show operations',
						[
							['Display plots', MapPin],
							['Visitor voting', ListOrdered]
						],
						[
							{
								label: 'Voting rules',
								status: 'Planned',
								description: 'Define voting eligibility and the deadline.'
							}
						]
					),
					exampleBranch(
						'Results',
						[['People’s choice award', Trophy]],
						[
							{
								label: 'Vote review',
								status: 'Planned',
								description: 'Verify the count before announcing the winner.'
							}
						]
					)
				]
			}
		},
		soccer: {
			icon: Goal,
			scene: {
				event: 'Youth soccer jamboree',
				sentence:
					'Schedule a youth soccer jamboree for 10 teams on two pitches. Track rosters, fixtures, and match scores, then publish group standings.',
				capacity: '10 teams · 2 pitches',
				branches: [
					exampleBranch(
						'Teams',
						[['Rosters', UsersRound]],
						[
							{
								label: 'Squad eligibility',
								status: 'Planned',
								description: 'Review player eligibility before confirming squads.'
							}
						]
					),
					exampleBranch(
						'Event operations',
						[
							['Pitches', MapPin],
							['Fixtures', CalendarDays]
						],
						[
							{
								label: 'Referee assignments',
								status: 'Planned',
								description: 'Assign officials to each fixture.'
							}
						]
					),
					exampleBranch(
						'Results',
						[
							['Match scores', ClipboardList],
							['Group standings', ListOrdered]
						],
						[matchProgression]
					)
				]
			}
		}
	};

	const catalog = [...activities, { id: 'soccer', label: 'Soccer' }].flatMap(
		({ id, label }): CatalogExample[] => {
			if (id === 'disc-golf') {
				return [
					{
						id,
						label,
						icon: Disc3,
						availability: 'Available setup',
						scene: {
							...league,
							sentence:
								'I’m setting up a disc golf league for 8 teams of 2. Schedule rounds, collect scorecards, and run a fantasy league alongside it.'
						}
					}
				];
			}
			if (id === 'charity-run-walk') {
				return [
					{
						id,
						label,
						icon: Footprints,
						availability: 'Available setup',
						scene: {
							...walk,
							sentence:
								'I’m organizing an annual charity walk for 100 people. Open registration, keep a participant list, and track fundraising.'
						}
					}
				];
			}
			const concept = concepts[id];
			if (!concept) return [];
			return [{ id, label, ...concept, availability: id === 'soccer' ? 'Planned' : 'Exploratory' }];
		}
	);
	const featuredActivities = ['disc-golf', 'charity-run-walk', 'golf', 'baseball'].flatMap((id) =>
		catalog.filter((activity) => activity.id === id)
	);
	const availabilityGroups: Availability[] = ['Available setup', 'Exploratory', 'Planned'];
	const activityGroups = availabilityGroups.map((availability) => ({
		label: availability,
		activities: catalog.filter((activity) => activity.availability === availability)
	}));
	// Staggered "rain" entrance for the expanded catalog.
	const rainStep = 40;
	const groupStarts = activityGroups.map((_, groupIndex) =>
		activityGroups
			.slice(0, groupIndex)
			.reduce((count, group) => count + group.activities.length + 1, 0)
	);

	const chartId = $props.id();
	let reduceMotion = $state(false);
	let catalogOpen = $state(false);
	let pageLevel = $state<'organization' | 'event'>('organization');
	let collapsedOverview = $state<string[]>([]);
	let collapsedBranches = $state<string[]>([]);
	let index = $state(0);
	let selectedExample = $state<CatalogExample | null>(null);
	let nextButton = $state<HTMLButtonElement | null>(null);
	let tryDemoButton = $state<HTMLButtonElement | null>(null);
	let customBuilderButton = $state<HTMLButtonElement | null>(null);
	let demoMode = $state<'demo' | 'custom'>('demo');
	let demoTrigger = $state<'demo' | 'custom'>('demo');
	let playing = $state(false);
	let reducedMotion = $state(false);
	let demoOpen = $state(false);
	const activityId = $derived(selectedExample?.id ?? scenes[Math.max(0, index - 1)].id);
	const activity = $derived(catalog.find(({ id }) => id === activityId)!);
	const scene: Scene = $derived(selectedExample?.scene ?? scenes[Math.max(0, index - 1)].scene);
	const view = $derived<'organization' | 'event'>(
		selectedExample ? pageLevel : index === 0 ? 'organization' : 'event'
	);
	const eventDetailVisible = $derived(Boolean(selectedExample) || index > 0);
	const branches = $derived(
		scene.branches.map((branch) => ({
			...branch,
			icon: branch.icon ?? branchIcon(branch.label),
			tint: branch.tint ?? branchTint(branch.label),
			features: branch.features.map((feature) => ({
				...feature,
				enabled: feature.label !== 'Fantasy' || ('fantasy' in scene && scene.fantasy)
			}))
		}))
	);
	const enabledCount = $derived(
		branches.flatMap(({ features }) => features).filter(({ enabled }) => enabled).length
	);
	const capacity = $derived(
		'teamCount' in scene
			? `${scene.teamCount * scene.teamSize} planned athlete spots`
			: 'participantCount' in scene
				? `${scene.participantCount} planned participant spots`
				: scene.capacity
	);

	onMount(() => {
		const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
		const syncPreference = () => {
			reducedMotion = preference.matches;
			reduceMotion = preference.matches;
			if (reducedMotion) playing = false;
		};
		syncPreference();
		playing = !reducedMotion;
		preference.addEventListener('change', syncPreference);
		return () => preference.removeEventListener('change', syncPreference);
	});

	$effect(() => {
		if (!playing || selectedExample) return;
		const nextIndex = (index + 1) % tourLength;
		// Hold the organization overview longer so it can be read.
		const timer = window.setTimeout(
			() => {
				index = nextIndex;
			},
			index === 0 ? overviewDuration : sceneDuration
		);
		// Start a fresh timer on each scene change.
		return () => window.clearTimeout(timer);
	});

	function openDemo() {
		playing = false;
		demoMode = 'demo';
		demoTrigger = 'demo';
		demoOpen = true;
	}

	function openCustomBuilder() {
		playing = false;
		demoMode = 'custom';
		demoTrigger = 'custom';
		demoOpen = true;
		selectedExample = null;
	}

	function closeDemo() {
		demoOpen = false;
		playing = false;
		void tick().then(() => {
			if (demoTrigger === 'custom') {
				customBuilderButton?.focus();
				return;
			}
			tryDemoButton?.focus();
		});
	}

	// Every catalog activity opens the demo; the playground labels
	// Exploratory and Planned activities as forecast placeholders.
	const demoActivityId = $derived(activityId);

	const overview = $derived([
		{
			label: 'People and teams',
			icon: Users,
			tint: 'people',
			description:
				'Invite members, manage participant records, and keep teams and rosters current.',
			details: [
				{ label: 'Members and participants', icon: Users, status: 'Available' },
				{ label: 'Teams and rosters', icon: UsersRound, status: 'Available' }
			]
		},
		{
			label: 'Events',
			icon: CalendarDays,
			tint: 'events',
			description: 'Schedule events and run day-of operations.',
			details: [
				{
					label: 'Event schedules and operations',
					icon: CalendarDays,
					status: activity.availability === 'Available setup' ? 'Available' : 'Exploratory'
				},
				{ label: 'Ticketing', icon: Ticket, status: 'Planned' }
			]
		},
		{
			label: 'Sponsors and finance',
			icon: HandCoins,
			tint: 'finance',
			description: 'Track sponsorship agreements and review organization expenses in one place.',
			details: [
				{ label: 'Sponsorship tracking', icon: HandCoins, status: 'Available' },
				{ label: 'Fundraising and donations', icon: HeartHandshake, status: 'Planned' },
				{ label: 'Reimbursements and expenses', icon: CircleDollarSign, status: 'Available' }
			]
		},
		{
			label: 'Results and communications',
			icon: RadioTower,
			tint: 'results',
			description: 'Review results, publish standings, and share public event pages with fans.',
			details: [
				{
					label: 'Results and standings',
					icon: ListOrdered,
					status: activity.availability === 'Available setup' ? 'Available' : 'Exploratory'
				},
				{ label: 'Public event pages', icon: Globe, status: 'Available' },
				{ label: 'Marketing tools', icon: Megaphone, status: 'Planned' }
			]
		}
	]);

	const organizationSentence = $derived(
		activity.id === 'disc-golf'
			? 'Manage our league members, organize tournaments, track sponsors, and publish results throughout the season.'
			: activity.id === 'charity-run-walk'
				? 'Manage our participants, organize a charity walk, coordinate fundraising, and share event updates.'
				: `Manage our ${activity.label.toLowerCase()} community, organize events, coordinate participants, and share results.`
	);

	function selectActivity(example: CatalogExample) {
		playing = false;
		collapsedBranches = [];
		collapsedOverview = [];
		pageLevel = 'event';
		selectedExample = example;
	}

	async function toggleTour() {
		if (!selectedExample) {
			playing = !playing;
			return;
		}
		selectedExample = null;
		collapsedBranches = [];
		collapsedOverview = [];
		pageLevel = 'organization';
		// Restart the guided sequence at its opening scene, the organization overview.
		index = 0;
		playing = !reducedMotion;
		if (reducedMotion) {
			await tick();
			nextButton?.focus();
		}
	}

	function toggleOverview(label: string) {
		playing = false;
		collapsedOverview = collapsedOverview.includes(label)
			? collapsedOverview.filter((item) => item !== label)
			: [...collapsedOverview, label];
	}

	function openEvents() {
		playing = false;
		collapsedBranches = [];
		// Manual navigation explores the current activity's own example.
		selectedExample = activity;
		pageLevel = 'event';
	}

	function returnToOrganization() {
		playing = false;
		collapsedBranches = [];
		collapsedOverview = [];
		selectedExample = activity;
		pageLevel = 'organization';
	}

	function toggleCatalog() {
		catalogOpen = !catalogOpen;
	}

	function toggleBranch(label: string) {
		playing = false;
		collapsedBranches = collapsedBranches.includes(label)
			? collapsedBranches.filter((branch) => branch !== label)
			: [...collapsedBranches, label];
	}

	function advance(direction: number) {
		index = (index + direction + tourLength) % tourLength;
	}

	function step(direction: number) {
		playing = false;
		advance(direction);
	}
</script>

{#snippet activityButton(example: CatalogExample)}
	<button
		type="button"
		class="activity-badge"
		aria-pressed={activityId === example.id}
		aria-controls={`${chartId}-demo`}
		onclick={() => selectActivity(example)}
	>
		<example.icon class="size-4 shrink-0" aria-hidden="true" />
		{example.label}
	</button>
{/snippet}

<div class="landing flex min-h-svh flex-col">
	<header class="relative z-10 border-b border-[var(--landing-rule)]">
		<div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
			<a
				href={resolve('/')}
				class="inline-flex min-h-11 items-center gap-2.5 rounded-md text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)]"
			>
				<img src={logoIcon} alt="" width="438" height="197" class="h-auto w-11 rounded-sm" />
				FliHub
			</a>
			<nav aria-label="Account">
				<Button
					variant="outline"
					href={resolve('/(auth)/login')}
					class="h-11 rounded-full border-[var(--landing-rule)] bg-transparent px-5 text-[var(--landing-ink)] hover:bg-[var(--landing-light)] hover:text-[var(--landing-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)]"
				>
					Sign in
				</Button>
			</nav>
		</div>
	</header>

	<main class="hero relative flex-1 px-4 pt-7 pb-20 sm:px-8 sm:pt-9 sm:pb-24">
		<div class="relative mx-auto max-w-6xl">
			<h1 class="headline mx-auto text-center text-balance">Build FliHub around your event.</h1>

			<div class="mx-auto mt-4 max-w-3xl">
				<Button
					variant="outline"
					size="sm"
					bind:ref={customBuilderButton}
					onclick={openCustomBuilder}
					class="inline-flex w-full justify-center rounded-full border-[var(--landing-rule)] bg-white/80 px-5 py-3 text-base font-medium text-[var(--landing-ink)] shadow-sm hover:bg-[var(--landing-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)] sm:w-auto"
				>
					Build your own organization
				</Button>
			</div>

			<div class="activity-strip mx-auto mt-4 max-w-4xl">
				<ul
					class="activity-badges flex flex-wrap items-center justify-center gap-2"
					aria-label="Featured activities"
				>
					{#each featuredActivities as activity (activity.id)}
						<li>{@render activityButton(activity)}</li>
					{/each}
				</ul>
				<div class="activity-disclosure" class:open={catalogOpen}>
					<button
						type="button"
						class="activity-summary"
						aria-expanded={catalogOpen}
						aria-controls={`${chartId}-catalog`}
						onclick={toggleCatalog}
					>
						More activities <ChevronDown class="size-4" aria-hidden="true" />
					</button>
				</div>
			</div>

			{#if catalogOpen}
				<div
					id={`${chartId}-catalog`}
					class="catalog-groups mt-4"
					transition:fly={{ y: -24, duration: reduceMotion ? 0 : 650, opacity: 0 }}
				>
					{#each activityGroups as group, groupIndex (group.label)}
						<div class="catalog-group">
							<p
								class="mb-2 text-xs font-semibold tracking-wider text-[var(--landing-secondary-ink)] uppercase"
								in:fly|global={{
									y: -14,
									duration: reduceMotion ? 0 : 500,
									delay: reduceMotion ? 0 : groupStarts[groupIndex] * rainStep
								}}
							>
								{group.label}
							</p>
							<ul
								class="grid grid-flow-dense grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
								aria-label={group.label}
							>
								{#each group.activities as activity, activityIndex (activity.id)}
									<li
										in:fly|global={{
											y: -18,
											duration: reduceMotion ? 0 : 550,
											delay: reduceMotion
												? 0
												: (groupStarts[groupIndex] + activityIndex + 1) * rainStep
										}}
									>
										{@render activityButton(activity)}
									</li>
								{/each}
							</ul>
						</div>
					{/each}
				</div>
			{/if}

			{#if view === 'organization'}
				<section
					id={`${chartId}-demo`}
					class="demo organization-demo mt-5"
					aria-labelledby="demo-title"
				>
					<div class="demo-header">
						<div>
							<h2 id="demo-title" class="text-sm font-semibold text-[var(--landing-accent)]">
								Organization overview
							</h2>
							<div class="mt-1 flex flex-wrap items-center gap-2">
								<p class="text-lg font-semibold">{activity.label} › Organization</p>
								<span
									class="example-status status-label"
									class:planned={activity.availability === 'Planned'}>{activity.availability}</span
								>
							</div>
						</div>
						{#if demoActivityId}
							<div class="shrink-0">
								<Button variant="outline" size="sm" bind:ref={tryDemoButton} onclick={openDemo}>
									<Play aria-hidden="true" /> Try a demo
								</Button>
							</div>
						{/if}
					</div>
					{#if demoOpen}
						<OrganizationPlayground
							bind:open={demoOpen}
							onClose={closeDemo}
							activityId={demoActivityId ?? 'disc-golf'}
							mode={demoMode}
						/>
					{/if}
					<div class="demo-body">
						<div class="setup">
							<h3 class="mb-2 text-sm font-semibold text-[var(--landing-accent)]">
								Organization setup
							</h3>
							<p class="text-lg leading-snug font-medium">“{organizationSentence}”</p>
							<p class="mt-4 text-sm text-[var(--landing-secondary-ink)]">
								Choose a category to explore. Event estimates appear with event details.
							</p>
						</div>
						<div class="chart">
							<h3 class="chart-root">{activity.label} organization</h3>
							<ul class="branches" style:--branch-count={overview.length}>
								{#each overview as category, categoryIndex (category.label)}
									{@const Icon = category.icon}
									{@const expanded = !collapsedOverview.includes(category.label)}
									{@const isEvents = category.label === 'Events'}
									{@const panelId = `${chartId}-overview-${categoryIndex}`}
									<li class="branch tint-{category.tint}">
										<div class="branch-card">
											{#if isEvents}
												<button type="button" class="branch-summary" onclick={openEvents}>
													<Icon class="size-4" aria-hidden="true" />
													{category.label}
													<ArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
												</button>
											{:else}
												<button
													type="button"
													class="branch-summary"
													aria-expanded={expanded}
													aria-controls={panelId}
													onclick={() => toggleOverview(category.label)}
												>
													<Icon class="size-4" aria-hidden="true" />
													{category.label}
													<ChevronDown class="size-3.5 shrink-0" aria-hidden="true" />
												</button>
											{/if}
											<ul class="feature-list overview-features" aria-label={category.label}>
												{#each category.details as detail (detail.label)}
													<li class="feature">
														<detail.icon class="size-4 shrink-0" aria-hidden="true" />
														<span>{detail.label}</span>
														<span class="status-label" class:planned={detail.status === 'Planned'}
															>{detail.status}</span
														>
													</li>
												{/each}
											</ul>
											{#if !isEvents}
												<p id={panelId} class="branch-content" hidden={!expanded}>
													{category.description}
												</p>
											{/if}
										</div>
									</li>
								{/each}
							</ul>
							<p class="chart-note">Open Events for event setup and the illustrative estimate.</p>
						</div>
					</div>
					<div class="playback">
						<p
							class="text-sm font-medium text-[var(--landing-secondary-ink)]"
							aria-live={playing ? 'off' : 'polite'}
							aria-atomic="true"
						>
							{#if selectedExample}
								Activity example · Organization
							{:else}
								Step {index + 1} of {tourLength}
							{/if}
							<span class="sr-only"
								>. {activity.label} organization overview. {activity.availability}.</span
							>
						</p>
						<div class="flex flex-wrap gap-2">
							{#if selectedExample}
								<Button variant="outline" size="sm" onclick={() => toggleTour()}
									><Play aria-hidden="true" /> Resume tour</Button
								>
							{:else}
								<Button variant="outline" size="sm" onclick={() => step(-1)}>
									<ArrowLeft aria-hidden="true" /> Previous
								</Button>
								{#if !reducedMotion}
									<Button variant="outline" size="sm" onclick={toggleTour}>
										{#if playing}
											<Pause aria-hidden="true" /> Pause
										{:else}
											<Play aria-hidden="true" /> Play
										{/if}
									</Button>
								{/if}
								<Button variant="outline" size="sm" bind:ref={nextButton} onclick={() => step(1)}>
									Next <ArrowRight aria-hidden="true" />
								</Button>
							{/if}
						</div>
					</div>
				</section>
			{:else}
				<section
					id={`${chartId}-demo`}
					class="demo event-detail-panel mt-5"
					aria-labelledby="demo-title"
				>
					<div class="demo-header">
						<div>
							<h2 id="demo-title" class="text-sm font-semibold text-[var(--landing-accent)]">
								Event detail
							</h2>
							<div class="mt-1 flex flex-wrap items-center gap-2">
								<p class="text-lg font-semibold">
									{activity.label} ›
									<button class="breadcrumb-button" onclick={returnToOrganization}
										>Organization</button
									>
									› {scene.event}
								</p>
								<span
									class="example-status status-label"
									class:planned={activity.availability === 'Planned'}>{activity.availability}</span
								>
							</div>
						</div>

						<div class="estimate">
							<p class="text-sm font-medium">Illustrative monthly estimate</p>
							<p class="mt-1 font-medium">
								<strong class="text-2xl leading-none tracking-tight"
									>${enabledCount * monthlyRatePerFeature}</strong
								><span class="text-sm">/month</span>
							</p>
							<p class="mt-1 text-sm">
								{enabledCount} enabled features × ${monthlyRatePerFeature}/month
							</p>
						</div>
					</div>

					{#if eventDetailVisible}
						<div class="event-detail-connector" aria-hidden="true"></div>
					{/if}
					<div class="demo-body event-detail-body">
						<div class="setup">
							<h3 class="mb-2 text-sm font-semibold text-[var(--landing-accent)]">
								Setup sentence
							</h3>
							<p class="text-lg leading-snug font-medium">
								{#if scene.sentence}
									“{scene.sentence}”
								{:else if 'teamCount' in scene}
									“Set up a disc golf league with
									{#key scene.teamCount}<mark>{scene.teamCount} teams</mark>{/key}
									of {scene.teamSize}{scene.fantasy ? ' and fantasy' : ''}.”
								{:else if 'participantCount' in scene}
									{#key scene.event}<span class="scene-edit"
											>“Set up an annual charity walk for <mark
												>{scene.participantCount} people</mark
											>.”</span
										>{/key}
								{/if}
							</p>
							<p class="mt-4 text-sm text-[var(--landing-secondary-ink)]">{capacity}</p>
						</div>

						<div class="chart event-chart">
							<h3 class="chart-root">Run your event</h3>
							<ul class="branches" style:--branch-count={branches.length}>
								{#each branches as branch, branchIndex (branch.label)}
									{@const expanded = !collapsedBranches.includes(branch.label)}
									{@const panelId = `${chartId}-branch-${branchIndex}`}
									<li class="branch tint-{branch.tint}">
										<div class="branch-card">
											<button
												type="button"
												class="branch-summary"
												aria-expanded={expanded}
												aria-controls={panelId}
												onfocus={() => (playing = false)}
												onclick={() => toggleBranch(branch.label)}
											>
												{#if branch.icon}<branch.icon class="size-4" aria-hidden="true" />{/if}
												{branch.label}
												<ChevronDown class="size-3.5 shrink-0" aria-hidden="true" />
											</button>
											{#if branch.features.length}
												<ul class="feature-list" aria-label={`${branch.label} in this estimate`}>
													{#each branch.features as feature (feature.label)}
														{#key feature.enabled}
															<li class="feature" class:off={!feature.enabled}>
																<feature.icon class="size-4 shrink-0" aria-hidden="true" />
																<span>{feature.label}</span>
																{#if !feature.enabled}
																	<span class="off-label">Off</span>
																{:else if feature.planned}
																	<span class="status-label planned">Planned</span>
																{/if}
															</li>
														{/key}
													{/each}
												</ul>
											{/if}
											<ul id={panelId} class="branch-content" hidden={!expanded}>
												{#each branch.details as detail (detail.label)}
													{@const DetailIcon = detail.icon ?? detailIcon(detail.label)}
													<li>
														<div class="detail-label">
															<DetailIcon class="size-4 shrink-0" aria-hidden="true" />
															<strong>{detail.label}</strong>
															{#if detail.status}
																<span
																	class="status-label"
																	class:planned={detail.status === 'Planned'}>{detail.status}</span
																>
															{/if}
														</div>
														<p>{detail.description}</p>
													</li>
												{/each}
											</ul>
										</div>
									</li>
								{/each}
							</ul>
							<p class="chart-note">Branch details are outside the estimate.</p>
						</div>
					</div>

					<div class="playback">
						<p
							class="text-sm font-medium text-[var(--landing-secondary-ink)]"
							aria-live={playing ? 'off' : 'polite'}
							aria-atomic="true"
						>
							{#if selectedExample}
								Activity example
							{:else}
								Step {index + 1} of {tourLength}
							{/if}
							<span class="sr-only"
								>. {activity.label}, {scene.event}. {activity.availability}. {capacity}. {enabledCount}
								enabled features at ${enabledCount * monthlyRatePerFeature} per month.</span
							>
						</p>
						<div class="flex flex-wrap gap-2">
							{#if !selectedExample}
								<Button variant="outline" size="sm" onclick={() => step(-1)}>
									<ArrowLeft aria-hidden="true" /> Previous
								</Button>
							{/if}
							{#if selectedExample || !reducedMotion}
								<Button variant="outline" size="sm" onclick={toggleTour}>
									{#if selectedExample}
										<Play aria-hidden="true" /> Resume tour
									{:else if playing}
										<Pause aria-hidden="true" /> Pause
									{:else}
										<Play aria-hidden="true" /> Play
									{/if}
								</Button>
							{/if}
							{#if !selectedExample}
								<Button variant="outline" size="sm" bind:ref={nextButton} onclick={() => step(1)}>
									Next <ArrowRight aria-hidden="true" />
								</Button>
							{/if}
						</div>
					</div>
				</section>
			{/if}

			<div class="mt-7 text-center">
				<Button
					href={resolve('/(auth)/register')}
					class="h-12 rounded-full bg-[var(--landing-accent)] px-7 text-base text-[var(--landing-accent-ink)] hover:bg-[var(--landing-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)]"
				>
					Create account
				</Button>
			</div>
		</div>
	</main>
</div>

<style>
	/* Hallmark Refract, glass and pool. Public landing tokens stay local to this page. */
	.landing {
		--landing-paper: oklch(98.2% 0.006 95);
		--landing-ink: oklch(23% 0.035 245);
		--landing-secondary-ink: oklch(36% 0.035 245);
		--landing-rule: oklch(88% 0.015 230);
		--landing-accent: oklch(48% 0.11 234);
		--landing-accent-hover: oklch(42% 0.11 236);
		--landing-accent-ink: oklch(99% 0.003 95);
		--landing-light: oklch(94% 0.025 220);

		background: var(--landing-paper);
		color: var(--landing-ink);
	}

	.headline {
		font-size: clamp(2.5rem, 4.1vw, 3.75rem);
		font-weight: 550;
		letter-spacing: -0.052em;
		line-height: 1.02;
	}

	.hero::before {
		position: absolute;
		inset: auto 0 0;
		height: clamp(3rem, 12vw, 9rem);
		background: var(--landing-light);
		clip-path: polygon(0 100%, 100% 10%, 100% 100%);
		content: '';
		pointer-events: none;
	}
	.activity-strip {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.4rem 1rem;
	}

	.activity-badge {
		display: inline-flex;
		text-decoration: none;
		min-height: 2.75rem;
		cursor: pointer;
		align-items: center;
		gap: 0.4rem;
		padding: 0.55rem 0.8rem;
		border: 1px solid transparent;
		border-radius: 999px;
		background: transparent;
		box-shadow: none;
		color: var(--landing-ink);
		text-decoration: none;
		transition:
			background-color 160ms ease,
			color 160ms ease;
		font-size: 0.875rem;
		font-weight: 550;
	}

	.activity-badge :global(svg) {
		color: var(--landing-accent);
		transition: color 160ms ease;
	}

	.activity-badge:hover {
		background: oklch(94% 0.035 190);
		color: var(--landing-accent-hover);
		text-decoration: none;
	}

	.activity-badge:hover :global(svg) {
		color: var(--landing-accent-hover);
	}

	.activity-badge[aria-pressed='true'] {
		border-color: transparent;
		background: oklch(91% 0.045 190);
		color: var(--landing-accent-hover);
		box-shadow: inset 0 0 0 1px oklch(72% 0.08 190);
	}

	.activity-badge[aria-pressed='true'] :global(svg) {
		color: inherit;
	}

	.activity-summary,
	.branch-summary {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		cursor: pointer;
		list-style: none;
		font-weight: 650;
		color: var(--landing-accent);
	}

	.activity-summary {
		width: fit-content;
		min-height: 2.5rem;
		margin-inline: auto;
		padding: 0.4rem 0.65rem;
		border: 1px solid transparent;
		border-radius: 999px;
		background: transparent;
		font-size: 0.875rem;
	}

	.activity-badge:focus-visible,
	.activity-summary:hover {
		background: oklch(94% 0.035 190);
		text-decoration: none;
	}

	.activity-badge:focus-visible,
	.activity-summary:focus-visible,
	.branch-summary:focus-visible {
		outline: 2px solid var(--landing-accent);
		outline-offset: 2px;
	}

	.activity-summary::-webkit-details-marker,
	.branch-summary::-webkit-details-marker {
		display: none;
	}

	.activity-summary :global(svg),
	.branch-summary[aria-expanded='true'] :global(svg:last-child) {
		transition: transform 180ms ease;
	}

	.activity-disclosure.open .activity-summary :global(svg),
	.branch-summary[aria-expanded='true'] :global(svg:last-child) {
		transform: rotate(180deg);
	}

	.catalog-groups {
		display: grid;
		overflow: hidden;
		border: 1px solid var(--landing-rule);
		border-radius: 1.25rem;
		background: color-mix(in oklab, white 55%, transparent);
		box-shadow: 0 1rem 3rem -2.5rem var(--landing-accent);
	}

	/* Zebra stripes separate the availability groups. */
	.catalog-group {
		padding: 1rem 1.25rem 1.25rem;
	}

	.catalog-group:nth-child(even) {
		background: color-mix(in oklab, var(--landing-light) 70%, transparent);
	}

	.catalog-group li {
		display: flex;
		min-width: 0;
	}

	.catalog-group .activity-badge {
		width: 100%;
		justify-content: flex-start;
		border-color: var(--landing-rule);
		background: color-mix(in oklab, white 75%, transparent);
	}

	.catalog-group .activity-badge:hover {
		border-color: oklch(72% 0.08 190);
		background: oklch(94% 0.035 190);
	}

	.catalog-group .activity-badge[aria-pressed='true'] {
		border-color: transparent;
		background: oklch(91% 0.045 190);
	}

	@media (prefers-reduced-motion: reduce) {
		.activity-badge,
		.activity-badge :global(svg),
		.activity-summary :global(svg),
		.branch-summary[aria-expanded='true'] :global(svg) {
			transition-duration: 0ms;
		}
	}

	.demo {
		border: 1px solid var(--landing-rule);
		border-radius: 1.25rem;
		background: color-mix(in oklab, white 70%, var(--landing-light));
	}

	.demo {
		box-shadow: 0 1rem 3rem -2rem var(--landing-accent);
	}

	.demo-header,
	.playback {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
		padding: 1rem;
	}

	.demo-header {
		border-bottom: 1px solid var(--landing-rule);
		background: linear-gradient(114deg, white, var(--landing-light));
		border-radius: 1.25rem 1.25rem 0 0;
	}

	.estimate {
		color: var(--landing-accent);
	}

	.demo-body {
		display: grid;
		gap: 1.25rem;
		padding: 1rem;
	}

	.setup {
		align-self: start;
		padding: 1rem;
		border: 1px solid var(--landing-rule);
		border-radius: 0.875rem;
		background: white;
	}

	mark {
		padding-inline: 0.2em;
		border-radius: 0.2em;
		background: var(--landing-light);
		color: var(--landing-accent);
	}

	.chart {
		min-width: 0;
	}

	.event-detail-panel .demo-body {
		position: relative;
	}

	.event-detail-connector {
		position: absolute;
		top: 1rem;
		left: 50%;
		width: min(18rem, 38vw);
		height: 1.2rem;
		border-top: 1px solid var(--landing-accent);
		border-left: 1px solid var(--landing-accent);
		border-radius: 0 0 0 1rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.event-detail-body {
		position: relative;
	}

	.event-detail-body .setup,
	.event-detail-body .event-chart {
		position: relative;
		z-index: 1;
	}

	.chart-root {
		position: relative;
		width: fit-content;
		margin: 0 auto 0.875rem;
		padding: 0.375rem 0.75rem;
		border-radius: 0.5rem;
		background: var(--landing-accent);
		color: var(--landing-accent-ink);
		font-size: 0.875rem;
		font-weight: 650;
	}

	.chart-root::after {
		position: absolute;
		top: 100%;
		left: 50%;
		height: 0.875rem;
		border-left: 1px solid var(--landing-accent);
		content: '';
	}

	.branches {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem 0;
	}

	.branch {
		position: relative;
		min-width: 0;
		padding-inline: 0.1875rem;
		--tint: var(--landing-accent);
		--tint-soft: var(--landing-light);
	}

	.tint-people {
		--tint: oklch(44% 0.1 258);
		--tint-soft: oklch(94% 0.032 258);
	}

	.tint-events {
		--tint: oklch(45% 0.095 195);
		--tint-soft: oklch(93.5% 0.04 195);
	}

	.tint-finance {
		--tint: oklch(45% 0.1 150);
		--tint-soft: oklch(94% 0.045 150);
	}

	.tint-results {
		--tint: oklch(44% 0.095 300);
		--tint-soft: oklch(94.5% 0.03 300);
	}

	.branch:nth-child(-n + 2) {
		padding-top: 0.875rem;
	}

	.branch:nth-child(-n + 2)::before,
	.branch:nth-child(-n + 2)::after {
		position: absolute;
		top: 0;
		content: '';
	}

	.branch::before {
		inset-inline: 0;
		border-top: 1px solid var(--landing-accent);
	}

	.branch:first-child::before {
		left: 50%;
	}

	.branch:nth-child(2)::before {
		right: 50%;
	}

	.branch::after {
		left: 50%;
		height: 0.875rem;
		border-left: 1px solid var(--landing-accent);
	}

	.branch-summary {
		width: 100%;
		text-align: left;
		min-height: 2.75rem;
		justify-content: space-between;
		padding: 0.4rem 0.55rem;
		border: 1px solid color-mix(in oklab, var(--tint, var(--landing-accent)) 30%, white);
		border-radius: 0.375rem;
		background: var(--tint-soft, var(--landing-light));
		color: var(--tint, var(--landing-accent));
		font-size: 0.8125rem;
	}

	.branch-content {
		margin-top: 0.35rem;
		padding: 0.5rem;
		border: 1px solid var(--landing-rule);
		border-radius: 0.375rem;
		background: white;
		font-size: 0.75rem;
		line-height: 1.45;
	}

	.branch-content li + li {
		margin-top: 0.45rem;
		padding-top: 0.45rem;
		border-top: 1px solid var(--landing-rule);
	}

	.branch-content p {
		margin-top: 0.15rem;
		color: var(--landing-secondary-ink);
	}

	.detail-label {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.35rem;
	}

	.status-label {
		padding-inline: 0.3rem;
		border-radius: 0.25rem;
		background: var(--landing-light);
		color: var(--landing-accent);
		font-size: 0.6875rem;
		font-weight: 650;
	}

	.status-label.planned {
		background: oklch(94% 0.04 85);
		color: oklch(39% 0.08 66);
	}

	.example-status {
		font-size: 0.75rem;
		padding-inline: 0.4rem;
	}

	.chart-note {
		margin: 0.65rem 0.375rem 0;
		color: var(--landing-secondary-ink);
		font-size: 0.75rem;
	}

	.feature-list {
		display: grid;
		gap: 0.3rem;
		margin-top: 0.4rem;
	}

	.feature {
		display: flex;
		min-height: 2.5rem;
		flex-wrap: wrap;
		align-items: center;
		align-content: center;
		gap: 0.15rem 0.35rem;
		padding: 0.35rem;
		border: 1px solid var(--landing-rule);
		border-radius: 0.375rem;
		background: white;
		font-size: 0.75rem;
		font-weight: 550;
		overflow-wrap: anywhere;
	}

	/* Child-card icons pick up a light version of the parent category color. */
	.feature :global(svg),
	.branch-content :global(svg) {
		color: color-mix(in oklab, var(--tint, var(--landing-accent)) 60%, white);
	}

	.overview-features .status-label {
		margin-left: auto;
	}

	.feature.off {
		border-style: dashed;
		background: transparent;
		color: var(--landing-secondary-ink);
	}

	.off-label {
		margin-left: auto;
		font-size: 0.6875rem;
		font-weight: 700;
	}

	.playback {
		border-top: 1px solid var(--landing-rule);
	}

	@media (min-width: 48rem) {
		.demo-header,
		.playback,
		.demo-body {
			padding-inline: 1.5rem;
		}
		.demo-body {
			grid-template-columns: minmax(0, 1fr) minmax(0, 2.2fr);
		}
		.estimate {
			text-align: right;
		}
		.branch {
			padding-inline: 0.375rem;
		}
		.feature {
			padding-inline: 0.65rem;
			font-size: 0.875rem;
		}
		.event-detail-body {
			grid-template-columns: minmax(0, 1fr) minmax(0, 2.2fr);
		}
		.event-detail-connector {
			left: 32%;
			top: 0.9rem;
			width: min(15rem, 26vw);
			transform: none;
		}
	}

	@media (max-width: 47.9375rem) {
		.event-detail-body {
			grid-template-columns: 1fr;
		}
		.event-detail-connector {
			left: 18%;
			top: 0.5rem;
			width: min(11rem, 40vw);
			height: 1.1rem;
		}
	}

	@media (min-width: 64rem) {
		.branches {
			grid-template-columns: repeat(var(--branch-count), minmax(0, 1fr));
		}

		.branch:nth-child(n) {
			padding-top: 0.875rem;
		}

		.branch:nth-child(n)::before,
		.branch:nth-child(n)::after {
			position: absolute;
			top: 0;
			content: '';
		}

		.branch:nth-child(2):not(:last-child)::before {
			right: 0;
		}

		.branch:last-child::before {
			right: 50%;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		mark,
		.scene-edit,
		.feature.off {
			animation: edit-emphasis 850ms ease-out;
		}

		@keyframes edit-emphasis {
			from {
				background-color: oklch(88% 0.08 215);
			}
		}
	}
</style>
