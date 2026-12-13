<script lang="ts">
	import {
		Building2,
		Gamepad2,
		Flag,
		Network,
		Dices,
		Disc3,
		Shirt,
		CalendarDays,
		Radio,
		Trophy,
		ArrowRight,
		CheckCircle2
	} from 'lucide-svelte';
	import LandingFrame from '$lib/components/LandingFrame.svelte';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/components/ui/button/index.js';

	const divisions = [
		{
			name: 'FG Gaming',
			icon: Gamepad2,
			color: 'var(--gaming)',
			businesses: [
				{
					name: 'FLIHUB',
					icon: Network,
					purpose:
						'Sports organizations manage schedules, rosters, athlete profiles and competition results.',
					connection:
						'The Golf League could publish its schedule here so fans know when to make picks. Official results would determine fantasy standings.'
				},
				{
					name: 'FLI Fantasy & Gaming',
					icon: Dices,
					purpose: 'Fans join fantasy leagues, make predictions and choose head-to-head picks.',
					connection:
						'FLIHUB results would settle picks for Golf League events. Eligible fans could receive rewards from FLI Golf Apparel.'
				}
			]
		},
		{
			name: 'FLI Golf',
			icon: Flag,
			color: 'var(--golf)',
			businesses: [
				{
					name: 'FLI Golf League',
					icon: Disc3,
					purpose:
						'Men and women compete together on professional teams in stadium-style disc golf.',
					connection:
						'Teams would wear FLI Golf Apparel jerseys. The league would publish results through FLIHUB for fans following their fantasy picks.'
				},
				{
					name: 'FLI Golf Apparel',
					icon: Shirt,
					purpose:
						'Team jerseys, branded merchandise and promotions give fans a way to support their teams.',
					connection:
						'League events would showcase team collections. Selected items could also become rewards for eligible fantasy participants.'
				}
			]
		}
	];
	const [hub, fantasy] = divisions[0].businesses;
	const [league, apparel] = divisions[1].businesses;
	const stages = [
		{
			title: 'Before competition',
			icon: CalendarDays,
			businesses: [hub, fantasy, apparel],
			text: 'Organizers set up the event and publish schedules in FLIHUB. Fans make fantasy selections and explore team apparel promotions.'
		},
		{
			title: 'During competition',
			icon: Radio,
			businesses: [league, hub, fantasy],
			text: 'Teams compete live. Fans follow results, track gaming standings and cheer on the players behind their picks.'
		},
		{
			title: 'After competition',
			icon: Trophy,
			businesses: [hub, fantasy, apparel, league],
			text: 'Final results settle contests. Eligible fans receive rewards, and teams promote their next event.'
		}
	];
	let active = $state.raw(hub);
	function colorFor(business: typeof hub) {
		return divisions.find((division) => division.businesses.includes(business))?.color;
	}
</script>

<svelte:head
	><title>FG Sports &amp; Media Group Inc. — One group. Connected businesses.</title>
	<meta
		name="description"
		content="Explore the intended operating model for FG Sports &amp; Media Group Inc. and how FliHub, fantasy gaming, professional disc golf and team apparel connect."
	/>
</svelte:head>
<LandingFrame corporate>
	<main class="mx-auto w-full max-w-6xl px-4 pt-9 pb-20 sm:px-8">
		<div class="text-center">
			<p class="eyebrow">Intended operating model</p>
			<h1 class="headline mt-3 text-balance">One group. <span>Connected businesses.</span></h1>
			<p class="mt-4 text-sm sm:text-base">
				This strategy preview includes proposed capabilities that may not yet be available.
			</p>
		</div>
		<section aria-label="Corporate structure" class="studio mt-8">
			<div class="chart">
				<h2 class="parent">
					<Building2 aria-hidden="true" size={21} />FG Sports &amp; Media Group Inc.
				</h2>
				<div class="fork">
					{#each divisions as division (division.name)}
						<section class="division" style:--tone={division.color}>
							<h3><division.icon size={20} aria-hidden="true" />{division.name}</h3>
							<div class="fork leaves">
								{#each division.businesses as business (business.name)}
									<div class="leaf">
										<button
											type="button"
											aria-pressed={active === business}
											aria-controls="business-detail"
											onclick={() => (active = business)}
										>
											<span class="symbol"><business.icon aria-hidden="true" size={26} /></span>
											{business.name}
											{#if active === business}<CheckCircle2
													aria-hidden="true"
													size={16}
													class="absolute top-2 right-2"
												/>{/if}
										</button>
									</div>
								{/each}
							</div>
						</section>
					{/each}
				</div>
				<p class="mt-5 text-center text-sm">Select a business to explore its role.</p>
			</div>
			<div
				id="business-detail"
				style:--tone={colorFor(active)}
				aria-live="polite"
				aria-atomic="true"
				class="grid gap-4 border-t border-[var(--landing-rule)] p-5 sm:grid-cols-2 sm:gap-9 sm:p-7"
			>
				<div>
					<h3 class="flex items-center gap-2 font-semibold">
						<active.icon size={20} aria-hidden="true" />{active.name}
					</h3>
					<p>{active.purpose}</p>
					{#if active === hub}
						<Button
							href={resolve('/flihub')}
							class="explore mt-4 min-h-11 rounded-full bg-[var(--gaming)] px-5 text-[var(--surface)] hover:bg-[var(--gaming)] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gaming)]"
							>Explore FliHub <ArrowRight aria-hidden="true" /></Button
						>
					{/if}
				</div>
				<div>
					<h3 class="font-semibold">How it connects</h3>
					<p>{active.connection}</p>
				</div>
			</div>
		</section>
		<section class="mt-12">
			<h2 class="text-center text-3xl font-semibold tracking-tight">The connected ecosystem</h2>
			<ol class="mt-7 grid gap-8 md:grid-cols-3">
				{#each stages as stage, i (stage.title)}
					<li class="relative flex flex-col items-center text-center">
						<div class="stage"><stage.icon size={26} aria-hidden="true" /></div>
						<h3 class="mt-3 text-lg font-semibold">{stage.title}</h3>
						<p class="max-w-sm">{stage.text}</p>
						<div class="partners">
							{#each stage.businesses as partner (partner.name)}
								<span style:--tone={colorFor(partner)} title={partner.name}
									><partner.icon size={17} aria-hidden="true" /><span class="sr-only"
										>{partner.name}</span
									></span
								>
							{/each}
						</div>
						{#if i < stages.length - 1}<ArrowRight
								aria-hidden="true"
								class="absolute -bottom-7 rotate-90 text-[var(--landing-secondary-ink)] md:top-1/2 md:-right-7 md:-translate-y-1/2 md:rotate-0"
							/>{/if}
					</li>
				{/each}
			</ol>
		</section>
	</main>
</LandingFrame>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.studio :global(.explore) {
			animation: glow 4s ease-in-out infinite;
		}
		.studio :global(.explore:is(:hover, :focus)) {
			animation-play-state: paused;
		}
		@keyframes glow {
			0%,
			100% {
				box-shadow: 0 3px 10px color-mix(in srgb, var(--gaming) 18%, transparent);
			}
			50% {
				box-shadow: 0 3px 22px 5px color-mix(in srgb, var(--gaming) 38%, transparent);
			}
		}
	}
	p {
		color: var(--landing-secondary-ink);
		line-height: 1.6;
	}
	.eyebrow,
	h1 span {
		color: var(--landing-accent);
	}
	.eyebrow {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.15em;
		text-transform: uppercase;
	}
	.studio,
	li {
		background: var(--surface);
		border: 1px solid var(--landing-rule);
		border-radius: 1.5rem;
		box-shadow: var(--panel-shadow);
	}
	.studio {
		overflow: hidden;
	}
	.chart {
		--step: 1.45rem;
		padding: 1.8rem 1rem 1rem;
		background:
			radial-gradient(
				circle at 12% 64%,
				color-mix(in srgb, var(--gaming) 9%, transparent),
				transparent 50%
			),
			radial-gradient(
				circle at 88% 64%,
				color-mix(in srgb, var(--golf) 9%, transparent),
				transparent 50%
			),
			var(--chart-grid);
	}
	.parent,
	.chart h3,
	button,
	.symbol,
	.stage,
	.partners,
	.partners > span {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		font-weight: 600;
	}
	.parent,
	.chart h3 {
		width: fit-content;
		margin: auto;
		border-radius: 1rem;
		padding: 0.8rem 1.35rem;
	}
	.parent,
	.stage {
		background: var(--root-fill);
		color: white;
		border: 1px solid #65738a;
		box-shadow: var(--root-shadow);
	}
	.parent {
		letter-spacing: -0.02em;
		font-size: 1.075rem;
	}
	.chart h3,
	.symbol,
	.partners > span {
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 11%, var(--surface));
		border: 1px solid color-mix(in srgb, var(--tone) 24%, var(--surface));
	}
	.chart h3 {
		box-shadow: 0 4px 10px color-mix(in srgb, var(--tone) 9%, transparent);
	}

	/* Each child draws its half of the fork, from the shared junction to its own socket. */
	.fork {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		position: relative;
		padding-top: var(--step);
	}
	.fork::before,
	.fork::after,
	.fork > *::before,
	.fork > *::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
	}
	.fork::before {
		height: var(--step);
		border-left: 2px solid var(--path, var(--line));
		margin-left: -1px;
	}
	.fork::after,
	.fork > *::after {
		top: calc(var(--step) + 1px);
		width: 0.55rem;
		height: 0.55rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: var(--path, var(--line));
		box-shadow: 0 0 0 2px var(--surface);
	}
	.fork > * {
		--path: color-mix(in srgb, var(--tone) 52%, var(--surface));
		position: relative;
		padding-top: var(--step);
	}
	.fork > *::before {
		width: 50%;
		height: var(--step);
		border: solid var(--path);
		border-width: 2px 0 0 2px;
		border-radius: 1rem 0 0 0;
	}
	.fork > *:last-child::before {
		left: 0;
		transform: scaleX(-1);
	}
	.fork > *::after {
		top: var(--step);
		z-index: 1;
	}
	.fork > *:has(button:is(:hover, :focus, [aria-pressed='true'])) {
		--path: var(--tone);
	}
	.division:has(button:is(:hover, :focus, [aria-pressed='true'])) h3 {
		border-color: var(--tone);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--tone) 9%, transparent);
	}
	.chart > .fork:has(.division:first-child button[aria-pressed='true']) {
		--path: var(--gaming);
	}
	.chart > .fork:has(.division:last-child button[aria-pressed='true']) {
		--path: var(--golf);
	}
	.chart > .fork:has(.division:first-child button:is(:hover, :focus-visible)) {
		--path: var(--gaming);
	}
	.chart > .fork:has(.division:last-child button:is(:hover, :focus-visible)) {
		--path: var(--golf);
	}
	button {
		position: relative;
		width: calc(100% - 1rem);
		margin: auto;
		height: 100%;
		min-height: 7rem;
		padding: 0.9rem 0.45rem;
		flex-direction: column;
		border-radius: 1.1rem;
		border: 1px solid color-mix(in srgb, var(--tone) 26%, var(--surface));
		background: var(--surface);
		cursor: pointer;
		box-shadow: 0 4px 10px #10223d0a;
		line-height: 1.3;
	}
	.symbol {
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 0.9rem;
	}
	button:is(:hover, :focus-visible, [aria-pressed='true']) {
		color: var(--tone);
		border-color: var(--tone);
		background: linear-gradient(
			145deg,
			color-mix(in srgb, var(--tone) 13%, var(--surface)),
			var(--surface)
		);
	}
	button[aria-pressed='true'] {
		box-shadow:
			inset 0 0 0 1px var(--tone),
			0 6px 16px color-mix(in srgb, var(--tone) 13%, transparent);
	}
	button[aria-pressed='true'] .symbol {
		color: var(--surface);
		background: var(--tone);
	}
	button:focus-visible {
		outline: 3px solid var(--tone);
		outline-offset: 3px;
	}
	#business-detail {
		background: linear-gradient(
			110deg,
			color-mix(in srgb, var(--tone) 7%, var(--surface)),
			var(--surface)
		);
	}
	#business-detail h3 {
		color: var(--tone);
	}
	#business-detail p,
	li p {
		font-size: 0.93rem;
		margin-top: 0.4rem;
	}
	li {
		padding: 1.3rem 1rem;
		border-radius: 1.2rem;
		background: linear-gradient(
			115deg,
			color-mix(in srgb, var(--gaming) 5%, var(--surface)),
			var(--surface) 48%,
			color-mix(in srgb, var(--golf) 6%, var(--surface))
		);
	}
	.stage {
		width: 3rem;
		height: 3rem;
		border-radius: 1rem;
	}
	.partners {
		margin-top: auto;
		padding-top: 1rem;
		gap: 0.4rem;
	}
	.partners > span {
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
	}

	@media (prefers-reduced-motion: no-preference) {
		.parent,
		.division,
		.leaves {
			animation: reveal 0.3s ease-out backwards;
		}
		.division {
			animation-delay: 0.09s;
		}
		.leaves {
			animation-delay: 0.18s;
		}
		button,
		.chart h3,
		.fork::before,
		.fork > *::before,
		.fork::after,
		.fork > *::after {
			transition:
				border-color 0.16s,
				background-color 0.16s,
				box-shadow 0.16s;
		}
	}
	@keyframes reveal {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
	}

	@media (max-width: 55rem) {
		.chart {
			font-size: 0.875rem;
			padding-inline: 0.4rem;
		}
		button {
			width: calc(100% - 0.75rem);
		}
	}
	@media (max-width: 43rem) {
		.chart {
			--step: 1.15rem;
			padding-top: 1.25rem;
		}
		.chart h3,
		.parent {
			padding: 0.65rem 0.5rem;
			gap: 0.25rem;
			font-size: 0.875rem;
		}
		.leaves {
			display: flex;
			flex-direction: column;
			padding-top: 0.9rem;
			--rail: 0.45rem;
			--trunk: var(--path);
		}
		.leaves::before {
			left: var(--rail);
			width: calc(50% - var(--rail) + 1px);
			height: 0.9rem;
			margin: 0;
			border: solid var(--path);
			border-width: 0 2px 2px 0;
			border-radius: 0 0 0.65rem 0;
		}
		.leaves::after {
			display: none;
		}
		.leaves > .leaf {
			padding: 0.75rem 0.3rem 0 1.35rem;
		}
		.leaves > .leaf::before,
		.leaves > .leaf:last-child::before {
			left: var(--rail);
			width: 0.95rem;
			height: calc(50% + 0.375rem);
			transform: none;
			border-width: 0 0 2px 2px;
			border-radius: 0 0 0 0.55rem;
		}
		.leaves > .leaf::after {
			left: 1.35rem;
			top: calc(50% + 0.375rem);
		}
		.leaves > .leaf:first-child::before {
			border-radius: 0;
			border-left-color: var(--trunk);
		}
		.leaves > .leaf:first-child {
			background: linear-gradient(var(--path), var(--path)) var(--rail) bottom/2px 50% no-repeat;
		}
		.leaves:has(.leaf:last-child button:is(:hover, :focus, [aria-pressed='true']))
			> .leaf:first-child {
			background-image: linear-gradient(var(--tone), var(--tone));
		}
		button {
			width: 100%;
			min-height: 7rem;
			padding: 0.65rem 0.25rem;
		}
		.symbol {
			width: 2.25rem;
			height: 2.25rem;
		}
	}
</style>
