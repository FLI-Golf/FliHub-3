<script lang="ts">
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import logoIcon from '#lib/assets/logos/logo_f.png';
	import { Button } from '$lib/components/ui/button/index.js';
	let { children, corporate = false }: { children: Snippet; corporate?: boolean } = $props();
	const signedIn = $derived(Boolean(page.data.user));
	const overview = $derived(signedIn ? resolve('/corporate') : resolve('/'));
</script>

<div class="landing flex min-h-svh flex-col">
	<header class="relative z-10 border-b border-[var(--landing-rule)]">
		<div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-8">
			<a
				href={corporate ? overview : resolve('/flihub')}
				class="inline-flex min-h-11 items-center gap-1 rounded-md text-sm leading-tight font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)] sm:gap-2.5 sm:text-lg"
			>
				<img src={logoIcon} alt="" width="438" height="197" class="h-auto w-8 rounded-sm sm:w-11" />
				{corporate ? 'FG Sports & Media Group Inc.' : 'FliHub'}
			</a>
			<nav aria-label="Public navigation" class="flex shrink-0 items-center gap-2 sm:gap-6">
				<a
					href={corporate ? resolve('/flihub') : overview}
					class="inline-flex min-h-11 items-center text-xs font-semibold text-[var(--landing-accent)] underline-offset-4 hover:underline sm:text-sm"
					>{corporate ? 'FliHub' : 'Group overview'}</a
				>
				<Button
					variant="outline"
					href={signedIn ? resolve('/') : resolve('/(auth)/login')}
					class="h-11 rounded-full border-[var(--landing-rule)] bg-transparent px-3 text-[var(--landing-ink)] hover:bg-[var(--landing-light)] hover:text-[var(--landing-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)] sm:px-5"
				>
					{signedIn ? 'App home' : 'Sign in'}
				</Button>
			</nav>
		</div>
	</header>

	{@render children()}
</div>

<style>
	/* Hallmark Refract, glass and pool. Public landing tokens stay local to this page. */
	.landing :global(.headline) {
		font-size: clamp(2.5rem, 4.1vw, 3.75rem);
		font-weight: 550;
		letter-spacing: -0.052em;
		line-height: 1.02;
	}

	.landing {
		background: var(--landing-paper);
		color: var(--landing-ink);
		color-scheme: light dark;
		--landing-accent-hover: light-dark(oklch(42% 0.11 236), #9de0ff);
		--landing-accent-ink: light-dark(oklch(99% 0.003 95), #0c1923);
		--background: var(--surface);
		--foreground: var(--landing-ink);
		--muted: var(--landing-light);
		--border: var(--landing-rule);
		--landing-paper: light-dark(oklch(98.2% 0.006 95), #0c1923);
		--landing-ink: light-dark(oklch(23% 0.035 245), #f0f7ff);
		--landing-secondary-ink: light-dark(oklch(36% 0.035 245), #c1d4e3);
		--landing-rule: light-dark(oklch(88% 0.015 230), #344d60);
		--landing-light: light-dark(oklch(94% 0.025 220), #183446);
		--landing-accent: light-dark(oklch(48% 0.11 234), #79d4ff);
		--surface: light-dark(white, #142735);
		--line: light-dark(#7499ac, #6994ad);
		--panel-shadow: 0 12px 32px #10223d0a, 0 2px 5px #10223d06;
		--root-fill: linear-gradient(135deg, #455369, #192333 85%);
		--root-shadow: inset 0 1px #ffffff26, 0 5px 14px #0c192326;
		--chart-grid: radial-gradient(var(--landing-rule) 0.8px, transparent 1px) center/18px 18px;
		--gaming: light-dark(#384bc0, #a7baff);
		--golf: light-dark(#007454, #65e4b5);
	}
	:global(.dark) .landing {
		color-scheme: dark;
	}
	:global(.light) .landing {
		color-scheme: light;
	}
</style>
