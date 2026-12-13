<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import logoIcon from '#lib/assets/logos/logo_f.png';
	import { Button } from '$lib/components/ui/button/index.js';
	let {
		children,
		strategy = false,
		signedIn = false
	}: { children: Snippet; strategy?: boolean; signedIn?: boolean } = $props();
</script>

<div class:strategy class="landing flex min-h-svh flex-col">
	<header class="relative z-10 border-b border-[var(--landing-rule)]">
		<div class="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-8">
			<a
				href={resolve('/')}
				class="inline-flex min-h-11 items-center gap-1 rounded-md text-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)] sm:gap-2.5"
			>
				<img src={logoIcon} alt="" width="438" height="197" class="h-auto w-8 rounded-sm sm:w-11" />
				FliHub
			</a>
			<nav aria-label="Public navigation" class="flex items-center gap-2 sm:gap-6">
				<a
					href={resolve('/group-strategy')}
					aria-current={strategy ? 'page' : undefined}
					class="inline-flex min-h-11 items-center text-xs font-semibold text-[var(--landing-accent)] underline-offset-4 hover:underline aria-[current=page]:underline sm:text-sm"
					>Group Strategy</a
				>
				<Button
					variant="outline"
					href={signedIn ? resolve('/') : resolve('/(auth)/login')}
					class="h-11 rounded-full border-[var(--landing-rule)] bg-transparent px-3 text-[var(--landing-ink)] hover:bg-[var(--landing-light)] hover:text-[var(--landing-ink)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--landing-accent)] sm:px-5"
				>
					{signedIn ? 'Home' : 'Sign in'}
				</Button>
			</nav>
		</div>
	</header>

	{@render children()}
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

	.landing :global(.headline) {
		font-size: clamp(2.5rem, 4.1vw, 3.75rem);
		font-weight: 550;
		letter-spacing: -0.052em;
		line-height: 1.02;
	}

	.strategy {
		color-scheme: light dark;
		--landing-paper: light-dark(oklch(98.2% 0.006 95), #0c1923);
		--landing-ink: light-dark(oklch(23% 0.035 245), #f0f7ff);
		--landing-secondary-ink: light-dark(oklch(36% 0.035 245), #c1d4e3);
		--landing-rule: light-dark(oklch(88% 0.015 230), #344d60);
		--landing-light: light-dark(oklch(94% 0.025 220), #183446);
		--landing-accent: light-dark(oklch(48% 0.11 234), #79d4ff);
		--surface: light-dark(white, #142735);
		--line: light-dark(#7499ac, #6994ad);
		--gaming: light-dark(#384bc0, #a7baff);
		--golf: light-dark(#007454, #65e4b5);
	}
	:global(.dark) .strategy {
		color-scheme: dark;
	}
	:global(.light) .strategy {
		color-scheme: light;
	}
</style>
