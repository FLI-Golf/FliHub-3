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
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import LandingFrame from './LandingFrame.svelte';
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
	let selectedOverview = $state<string | null>(null);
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

	const eventCapabilityStatus = $derived(
		activity.availability === 'Available setup' ? 'Available' : 'Exploratory'
	);
	const overview = $derived([
		{
			id: 'people',
			label: 'People & Teams',
			icon: Users,
			tint: 'people',
			details: [
				{ label: 'Members and participants', icon: Users, status: 'Available' },
				{ label: 'Teams and rosters', icon: UsersRound, status: 'Available' }
			]
		},
		{
			id: 'events',
			label: 'Events & Competition',
			icon: CalendarDays,
			tint: 'events',
			details: [
				{
					label: 'Event schedules and operations',
					icon: CalendarDays,
					status: eventCapabilityStatus
				},
				{ label: 'Results and standings', icon: ListOrdered, status: eventCapabilityStatus },
				{ label: 'Ticketing', icon: Ticket, status: 'Planned' }
			]
		},
		{
			id: 'sales',
			label: 'Sales & Sponsorships',
			icon: HandCoins,
			tint: 'finance',
			details: [
				{ label: 'Sponsorship tracking', icon: HandCoins, status: 'Available' },
				{ label: 'Fundraising and donations', icon: HeartHandshake, status: 'Planned' }
			]
		},
		{
			id: 'finance',
			label: 'Finance & Accounting',
			icon: CircleDollarSign,
			tint: 'finance',
			details: [
				{ label: 'Reimbursements and expenses', icon: CircleDollarSign, status: 'Available' },
				{ label: 'Accounting tools', icon: ClipboardList, status: 'Planned' }
			]
		},
		{
			id: 'marketing',
			label: 'Marketing & Media',
			icon: Megaphone,
			tint: 'results',
			details: [
				{ label: 'Public event pages', icon: Globe, status: 'Available' },
				{ label: 'Marketing tools', icon: Megaphone, status: 'Planned' }
			]
		}
	]);
	const overviewDetail = $derived(overview.find(({ id }) => id === selectedOverview));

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
		selectedOverview = null;
		pageLevel = 'organization';
		selectedExample = example;
	}

	async function toggleTour() {
		if (!selectedExample) {
			playing = !playing;
			return;
		}
		selectedExample = null;
		collapsedBranches = [];
		selectedOverview = null;
		pageLevel = 'organization';
		// Restart the guided sequence at its opening scene, the organization overview.
		index = 0;
		playing = !reducedMotion;
		if (reducedMotion) {
			await tick();
			nextButton?.focus();
		}
	}

	function toggleOverview(id: string) {
		playing = false;
		selectedOverview = selectedOverview === id ? null : id;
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
		selectedOverview = null;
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

<LandingFrame>
	<main class="hero relative flex-1 px-4 pt-7 pb-20 sm:px-8 sm:pt-9 sm:pb-24">
		<div class="relative mx-auto max-w-6xl">
			<h1 class="headline mx-auto text-center text-balance">
				Build <span>FliHub</span> around your event.
			</h1>

			<div class="mx-auto mt-6 max-w-3xl text-center">
				<Button
					variant="outline"
					size="sm"
					bind:ref={customBuilderButton}
					onclick={openCustomBuilder}
					class="inline-flex min-h-11 w-full justify-center rounded-full border-[var(--landing-rule)] bg-background/80 px-5 py-3 text-base font-medium text-[var(--landing-ink)] shadow-sm hover:bg-[var(--landing-light)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--landing-accent)] sm:w-auto"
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

			<section
				id={`${chartId}-demo`}
				class="demo organization-demo mt-8"
				class:event-detail-panel={view === 'event'}
				aria-labelledby="demo-title"
			>
				<div class="demo-header">
					<div class="min-w-0 flex-1 basis-full sm:basis-0">
						<h2 id="demo-title" class="text-sm font-semibold text-[var(--landing-accent)]">
							{view === 'organization' ? 'Organization Design Studio' : 'Event detail'}
						</h2>
						<div class="mt-1 flex flex-wrap items-center gap-2">
							{#if view === 'organization'}
								<p class="text-lg font-semibold">{activity.label} › Organization</p>
							{:else}
								<p class="text-lg font-semibold">
									{activity.label} ›
									<button class="breadcrumb-button" onclick={returnToOrganization}
										>Organization</button
									>
									› {scene.event}
								</p>
							{/if}
							<span
								class="example-status status-label"
								class:planned={activity.availability === 'Planned'}>{activity.availability}</span
							>
						</div>
						{#if view === 'organization'}
							<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--landing-secondary-ink)]">
								“{organizationSentence}”
							</p>
							<p class="mt-1 text-sm font-medium text-[var(--landing-ink)]">
								{#if 'teamCount' in scene}
									{`${scene.teamCount * scene.teamSize} planned athlete spots`}
								{:else if 'participantCount' in scene}
									{`${scene.participantCount} planned participant spots`}
								{:else}
									{scene.capacity}
								{/if}
							</p>
						{:else}
							<p class="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--landing-secondary-ink)]">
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
							<p class="mt-1 text-sm font-medium text-[var(--landing-ink)]">{capacity}</p>
						{/if}
					</div>
					{#if demoActivityId && view === 'organization'}
						<div class="shrink-0">
							<Button variant="outline" size="sm" bind:ref={tryDemoButton} onclick={openDemo}>
								<Play aria-hidden="true" /> Try a demo
							</Button>
						</div>
					{/if}
					{#if view !== 'organization'}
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
				{#if view === 'organization'}
					<div class="demo-body">
						<div class="chart">
							<h3 class="chart-root">{activity.label} organization</h3>
							<ul class="branches overview-branches" style:--branch-count={overview.length}>
								{#each overview as category, departmentIndex (category.id)}
									<li class="branch tint-{category.tint}">
										{#if overviewDetail && departmentIndex > overview.indexOf(overviewDetail)}
											<span aria-hidden="true" class="rail tint-{overviewDetail.tint}"></span>
										{/if}
										<button
											type="button"
											id={`${chartId}-overview-${category.id}`}
											class="branch-summary"
											aria-expanded={selectedOverview === category.id}
											aria-controls={`${chartId}-overview-detail`}
											onfocus={() => (playing = false)}
											onclick={() => toggleOverview(category.id)}
										>
											<category.icon class="size-4 shrink-0" aria-hidden="true" />
											<span>{category.label}</span>
											<ChevronDown class="size-3.5 shrink-0" aria-hidden="true" />
										</button>
									</li>
								{/each}
							</ul>
							<div class="detail-slot" id={`${chartId}-overview-detail`} hidden={!overviewDetail}>
								{#if overviewDetail}
									{@const offset = (overview.indexOf(overviewDetail) + 0.5) / overview.length - 0.5}
									<div
										aria-hidden="true"
										class="detail-link tint-{overviewDetail.tint}"
										class:reverse={offset > 0}
										class:straight={offset === 0}
										style:--reach={Math.abs(offset) * 100 + '%'}
									></div>
									<section
										class="branch-content overview-detail tint-{overviewDetail.tint}"
										aria-labelledby={`${chartId}-overview-${overviewDetail.id}`}
									>
										<h4 class="text-sm font-semibold">{overviewDetail.label}</h4>
										<ul class="feature-list overview-features">
											{#each overviewDetail.details as detail (detail.label)}
												<li class="feature">
													<detail.icon class="size-4 shrink-0" aria-hidden="true" />
													<span>{detail.label}</span>
													<span class="status-label" class:planned={detail.status !== 'Available'}
														>{detail.status}</span
													>
												</li>
											{/each}
										</ul>
										{#if overviewDetail.id === 'events'}
											<Button variant="outline" size="sm" class="mt-2" onclick={openEvents}>
												Open event setup and estimate
												<ArrowRight aria-hidden="true" />
											</Button>
										{/if}
									</section>
								{/if}
							</div>
						</div>
					</div>
				{:else}
					<div class="demo-body event-detail-body">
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
				{/if}
				<div class="playback">
					<p
						class="text-sm font-medium text-[var(--landing-secondary-ink)]"
						aria-live={playing ? 'off' : 'polite'}
						aria-atomic="true"
					>
						{#if selectedExample}
							Activity example · {view === 'organization' ? 'Organization' : scene.event}
						{:else}
							Step {index + 1} of {tourLength}
						{/if}
						<span class="sr-only"
							>. {activity.label}
							{view === 'organization' ? 'organization overview' : scene.event}. {activity.availability}.
							{#if view === 'event'}
								{capacity}. {enabledCount} enabled features at ${enabledCount *
									monthlyRatePerFeature} per month.
							{/if}</span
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

			<div class="mt-7 text-center">
				<Button
					href={page.data.user ? resolve('/') : resolve('/(auth)/register')}
					class="h-12 rounded-full bg-[var(--landing-accent)] px-7 text-base text-[var(--landing-accent-ink)] hover:bg-[var(--landing-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)]"
				>
					{page.data.user ? 'Return to app' : 'Create account'}
				</Button>
			</div>
		</div>
	</main>
</LandingFrame>

<style>
	.hero {
		--marketing: light-dark(#7040ac, #cfafff);
		--wash: color-mix(in srgb, var(--gaming) 10%, var(--surface));
		--edge: color-mix(in srgb, var(--gaming) 28%, var(--surface));
		--landing-accent-hover: var(--gaming);
	}
	h1 span,
	.estimate {
		color: var(--gaming);
	}
	#demo-title {
		font-size: 0.75rem;
		letter-spacing: 0.13em;
		text-transform: uppercase;
		font-weight: 700;
	}
	.demo-header :global(button[data-slot]),
	.playback :global(button) {
		border-radius: 999px;
		min-height: 2.6rem;
	}
	.demo-header :global(button[data-slot]),
	.hero :global(a[href='/register']) {
		background: var(--gaming);
		color: var(--surface);
	}
	.hero :global(button:focus-visible) {
		outline: 2px solid var(--gaming);
		outline-offset: 2px;
	}
	.demo-header :global(button[data-slot]:hover),
	.hero :global(a[href='/register']:hover) {
		filter: brightness(1.1);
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
		background: var(--surface);
		border-color: var(--landing-rule);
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
		background: var(--wash);
		color: var(--landing-accent-hover);
		text-decoration: none;
	}

	.activity-badge:hover :global(svg) {
		color: var(--landing-accent-hover);
	}

	.activity-badge[aria-pressed='true'] {
		border-color: transparent;
		background: var(--wash);
		color: var(--landing-accent-hover);
		box-shadow: inset 0 0 0 1px var(--gaming);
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
		background: var(--wash);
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
		background: color-mix(in oklab, var(--surface) 55%, transparent);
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
		background: color-mix(in oklab, var(--surface) 75%, transparent);
	}

	.catalog-group .activity-badge:hover {
		border-color: var(--gaming);
		background: var(--wash);
	}

	.catalog-group .activity-badge[aria-pressed='true'] {
		border-color: transparent;
		background: var(--wash);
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
		border-radius: 1.5rem;
		background: var(--surface);
		box-shadow: var(--panel-shadow);
	}
	.demo-body {
		background: radial-gradient(ellipse at 15% 0%, var(--wash), transparent 68%), var(--chart-grid);
		padding-block: 1.6rem;
	}
	.playback {
		background: linear-gradient(115deg, var(--surface), var(--wash));
		border-radius: 0 0 1.5rem 1.5rem;
	}
	.event-detail-panel {
		position: relative;
		isolation: isolate;
		overflow: clip;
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
		background: linear-gradient(114deg, var(--wash), var(--surface), var(--landing-light));
		border-radius: 1.5rem 1.5rem 0 0;
	}

	.estimate {
		color: var(--landing-accent);
	}

	.demo-body {
		display: block;
		width: 100%;
		gap: 1.25rem;
		padding-inline: 1rem;
	}

	mark {
		padding-inline: 0.2em;
		border-radius: 0.2em;
		background: var(--landing-light);
		color: var(--landing-accent);
	}

	.chart {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		min-width: 0;
	}

	.event-detail-body {
		position: relative;
		z-index: 1;
		width: 100%;
	}

	.event-detail-body .event-chart {
		position: relative;
		z-index: 1;
		width: 100%;
	}

	.chart-root {
		position: relative;
		display: inline-block;
		width: fit-content;
		margin: 0 auto 0.875rem;
		padding: 0.75rem 1.25rem;
		border-radius: 1rem;
		background: var(--root-fill);
		box-shadow: var(--root-shadow);
		border: 1px solid #65738a;
		color: white;
		font-weight: 600;
		text-align: center;
		letter-spacing: -0.02em;
	}
	.chart-root::after {
		content: '';
		position: absolute;
		left: calc(50% - 1px);
		top: 100%;
		height: 1rem;
		background: var(--gaming);
		width: 2px;
	}
	.branches {
		display: grid;
		width: 100%;
		position: relative;
	}
	.tint-people {
		--tint: var(--gaming);
	}
	.branch {
		position: relative;
		min-width: 0;
		--path: color-mix(in srgb, var(--tint) 55%, var(--surface));
		--tint-soft: color-mix(in srgb, var(--tint) 11%, var(--surface));
	}
	.tint-events {
		--tint: var(--landing-accent);
	}
	.tint-finance {
		--tint: var(--golf);
	}
	.tint-results {
		--tint: var(--marketing);
	}
	.branch:has(.branch-summary:is(:hover, :focus-visible, [aria-expanded='true'])) {
		--path: var(--tint);
	}
	.branch-summary:is(:hover, :focus-visible, [aria-expanded='true']) {
		border-color: var(--tint);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--tint) 10%, transparent);
	}
	.branch-summary :global(svg:first-child),
	.feature :global(svg),
	.branch-content :global(svg) {
		width: 1.8rem;
		height: 1.8rem;
		padding: 0.31rem;
		background: var(--surface);
		border: 1px solid color-mix(in srgb, var(--tint) 24%, var(--surface));
		border-radius: 0.6rem;
		flex-shrink: 0;
	}
	.branch-summary {
		overflow-wrap: anywhere;
		box-shadow: 0 4px 10px color-mix(in srgb, var(--tint) 9%, transparent);
	}
	.branch::before,
	.branch::after,
	.branches::after {
		content: '';
		position: absolute;
		pointer-events: none;
	}
	.branches::after,
	.branch::after {
		width: 0.5rem;
		height: 0.5rem;
		background: var(--path, var(--gaming));
		box-shadow: 0 0 0 2px var(--surface);
		border-radius: 50%;
		left: 50%;
		top: 0;
		transform: translate(-50%, -50%);
	}
	.branch-summary {
		width: 100%;
		text-align: left;
		min-height: 2.75rem;
		justify-content: space-between;
		padding: 0.4rem 0.55rem;
		border: 1px solid color-mix(in oklab, var(--tint, var(--landing-accent)) 30%, var(--surface));
		border-radius: 0.85rem;
		background: var(--tint-soft, var(--landing-light));
		color: var(--tint, var(--landing-accent));
		font-size: 0.8125rem;
	}

	.branch-content {
		margin-top: 0.35rem;
		padding: 0.5rem;
		border: 1px solid var(--landing-rule);
		border-radius: 0.85rem;
		background: var(--surface);
		font-size: 0.75rem;
		line-height: 1.45;
	}

	ul.branch-content li + li {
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

	.feature {
		display: flex;
		min-height: 2.5rem;
		flex-wrap: wrap;
		align-items: center;
		align-content: center;
		gap: 0.15rem 0.35rem;
		padding: 0.35rem;
		border: 1px solid var(--landing-rule);
		border-radius: 0.85rem;
		background: var(--surface);
		font-size: 0.75rem;
		font-weight: 550;
		overflow-wrap: anywhere;
	}

	.detail-slot {
		width: 100%;
	}
	/* Two elbows meet halfway between the department and the centered panel. */
	.detail-link {
		position: relative;
		width: var(--reach);
		height: 3rem;
		margin-left: calc(50% - var(--reach));
	}
	.detail-link.reverse {
		margin-left: 50%;
		transform: scaleX(-1);
	}
	.detail-link::before,
	.detail-link::after {
		content: '';
		position: absolute;
		box-sizing: border-box;
		width: calc(50% + 1px);
		height: calc(50% + 1px);
		border: solid var(--tint);
	}
	.detail-link::before {
		top: 0;
		left: -1px;
		border-width: 0 0 2px 2px;
		border-radius: 0 0 0 1rem;
	}
	.detail-link::after {
		bottom: 0;
		right: -1px;
		border-width: 2px 2px 0 0;
		border-radius: 0 1rem 0 0;
	}
	.detail-link.straight::before,
	.detail-link.straight::after {
		border-radius: 0;
	}
	.overview-detail {
		position: relative;
		width: min(100%, 34rem);
		margin: 0 auto;
		padding: 1rem;
		border-color: color-mix(in srgb, var(--tint) 45%, var(--surface));
		background: linear-gradient(color-mix(in srgb, var(--tint) 8%, var(--surface)), var(--surface));
		box-shadow: var(--panel-shadow);
	}
	.overview-detail::before,
	.overview-branches .branch-summary[aria-expanded='true']::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -1px;
		transform: translate(-50%, -50%);
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: var(--tint);
		box-shadow: 0 0 0 2px var(--surface);
		z-index: 1;
	}
	.overview-branches .branch-summary {
		position: relative;
	}
	.overview-branches .branch-summary[aria-expanded='true']::after {
		top: calc(100% + 1px);
	}
	.overview-detail h4,
	.feature :global(svg),
	.branch-content :global(svg) {
		color: var(--tint);
	}
	.branch-card .branch-content {
		margin: 0.5rem 0 0 1.35rem;
	}
	.event-chart .branch-card .branch-content::before {
		height: 1.9rem;
	}
	.feature-list {
		display: grid;
		padding-left: 1.35rem;
		gap: 0.5rem;
		margin-top: 0.6rem;
	}
	:is(.feature-list .feature, .branch-card .branch-content) {
		--twig: color-mix(in srgb, var(--tint) 58%, var(--surface));
		position: relative;
		border-color: color-mix(in srgb, var(--tint) 22%, var(--surface));
	}
	.overview-features .feature span:first-of-type {
		flex: 1 1 7rem;
		min-width: 0;
	}
	:is(.feature-list .feature, .branch-card .branch-content)::before,
	:is(.feature-list .feature, .branch-card .branch-content)::after {
		content: '';
		position: absolute;
		left: calc(-1rem - 1px);
		top: calc(-0.5rem - 2px);
	}
	:is(.feature-list .feature, .branch-card .branch-content)::before {
		width: 1rem;
		height: calc(50% + 0.5rem + 3px);
		border: solid var(--twig);
		border-width: 0 0 2px 2px;
		border-radius: 0 0 0 0.75rem;
	}
	.feature-list .feature:not(:last-child)::after,
	.branch-card:has(.branch-content:not([hidden])) .feature:last-child::after {
		bottom: 0;
		border-left: 2px solid var(--twig);
	}
	.feature-list .feature span:first-of-type::before {
		content: '';
		position: absolute;
		top: 50%;
		left: -1px;
		transform: translate(-50%, -50%);
		width: 0.4rem;
		height: 0.4rem;
		background: var(--tint);
		border-radius: 50%;
	}
	@media (max-width: 63.9375rem) {
		/* Reserve the outer gutter for the selected path past subsequent rows. */
		.branches.overview-branches {
			padding-right: 1.35rem;
		}
		.overview-branches .branch-summary[aria-expanded='true']::after {
			left: calc(100% + 1px);
			top: 50%;
		}
		.overview-branches .branch:has([aria-expanded='true'])::after {
			background: var(--tint);
		}
		.overview-branches .branch:has([aria-expanded='true']) .branch-summary span::after {
			content: '';
			position: absolute;
			left: calc(100% + 1px);
			top: calc(50% - 1px);
			bottom: -1px;
			width: 1.1rem;
			border: solid var(--tint);
			border-width: 2px 2px 0 0;
			border-radius: 0 0.85rem 0 0;
		}
		.rail {
			position: absolute;
			right: -1.1rem;
			top: 0;
			bottom: 0;
			border-right: 2px solid var(--tint);
		}
		.detail-link,
		.detail-link.reverse {
			width: calc(50% - 0.25rem - 1px);
			margin-left: 50%;
			transform: scaleX(-1);
		}
		.detail-link.straight::before {
			border-bottom-left-radius: 1rem;
		}
		.detail-link.straight::after {
			border-top-right-radius: 1rem;
		}
		.overview-detail {
			padding: 0.75rem;
		}
	}
	.overview-branches .branch-summary {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		height: 100%;
		overflow-wrap: anywhere;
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
		.demo-header {
			align-items: flex-start;
		}
	}

	@media (max-width: 63.9375rem) {
		.branches {
			padding: 1rem 0 0 1.35rem;
		}
		.branches::before {
			content: '';
			position: absolute;
			top: 0;
			left: 0.25rem;
			right: 50%;
			height: 1rem;
			border: solid var(--gaming);
			border-width: 2px 0 0 2px;
			border-radius: 0.85rem 0 0;
		}
		.branch {
			padding: 0;
		}
		.branch + .branch {
			padding-top: 0.75rem;
		}
		.branch::before {
			left: -1.1rem;
			top: 0;
			bottom: 0;
			border-left: 2px solid var(--gaming);
		}
		.branch:last-child::before {
			bottom: auto;
			height: 2.125rem;
		}
		.branch::after {
			top: 2.125rem;
			left: 0;
		}
		.branch:first-child::after {
			top: 1.375rem;
		}
		.branch-summary {
			position: relative;
		}
		.branch-summary::before {
			content: '';
			position: absolute;
			left: calc(-1.1rem - 1px);
			top: -1px;
			width: 1.1rem;
			height: 1.375rem;
			border: solid var(--path);
			border-width: 0 0 2px 2px;
			border-radius: 0 0 0 0.75rem;
		}
	}
	@media (min-width: 64rem) {
		.branches {
			grid-template-columns: repeat(var(--branch-count), minmax(0, 1fr));
		}
		.branch {
			padding-top: 1.45rem;
		}
		.branch::before {
			inset: 0 0 auto;
			border-top: 2px solid var(--path);
			height: 1.45rem;
		}
		.branch:first-child::before {
			left: 50%;
			border-left: 2px solid var(--path);
			border-radius: 1rem 0 0;
		}
		.branch:last-child::before {
			right: 50%;
			border-right: 2px solid var(--path);
			border-radius: 0 1rem 0 0;
		}
		.branch:not(:first-child, :last-child)::before {
			background: linear-gradient(var(--path), var(--path)) center/2px 100% no-repeat;
		}
		.branch::after {
			top: 1.45rem;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.branch-summary {
			transition:
				border-color 180ms,
				box-shadow 180ms;
		}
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
