<script lang="ts">
	import { buildStatus } from '$lib/data/build-status';
	import InvitationNotice from '$lib/components/InvitationNotice.svelte';
	import './layout.css';
	import logoIcon from '#lib/assets/logos/logo_f.png';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const technologyActive = $derived(page.route.id === '/development/technology');
	const studioActive = $derived(page.route.id === '/development/planning');
	const publicLanding = $derived(
		(page.route.id === '/' && !data.user) ||
			page.route.id === '/corporate' ||
			page.route.id === '/flihub'
	);
	const activeMembership = $derived(
		data.memberships?.find((m) => m.organization.id === data.activeOrgId) ?? null
	);

	function roleLabel(role: string): string {
		return role.charAt(0).toUpperCase() + role.slice(1);
	}
</script>

<svelte:head>
	<link rel="icon" href={logoIcon} />
	{#if !publicLanding && page.route.id !== '/'}
		<title>FliHub</title>
		<meta
			name="description"
			content="FliHub — configurable sports organization management with connected fantasy competitions."
		/>
	{/if}
</svelte:head>

{#if publicLanding}
	{@render children()}
{:else}
	{@render sharedShell()}
{/if}

{#snippet sharedShell()}
	<div class="flex min-h-screen flex-col">
		<header class="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
			<div class="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4">
				<a
					href={data.user ? resolve('/') : resolve('/flihub')}
					class="flex items-center gap-2 font-semibold"
				>
					<img src={logoIcon} alt="" class="size-9 shrink-0 object-contain" />
					FliHub
				</a>
				<Badge variant="secondary">{buildStatus.label}</Badge>
				<nav class="ml-auto hidden items-center gap-1 overflow-x-auto sm:flex">
					{#if data.user}
						{#if data.platformAdmin}
							<Button variant="ghost" href={resolve('/(app)/admin')}>Admin</Button>
						{/if}
						{#if data.executiveAccessManager}
							<Button variant="ghost" href={resolve('/(app)/admin/executive-access')}
								>Executive Access</Button
							>
						{/if}
						{#if data.showGuide}
							<Button variant="ghost" href={resolve('/development/planning/start-here')}
								>Studio · Start here</Button
							>
						{/if}
						{#if data.showTechnologyStudio}
							<Button
								variant={technologyActive ? 'secondary' : 'ghost'}
								aria-current={technologyActive ? 'page' : undefined}
								href={resolve('/development/technology')}>Technology Studio</Button
							>
						{/if}
						{#if data.showExecutiveStudio}
							<Button
								variant={studioActive ? 'secondary' : 'ghost'}
								aria-current={studioActive ? 'page' : undefined}
								href={resolve('/development/planning')}>Executive Studio</Button
							>
						{/if}
						<Button variant="ghost" href={`${resolve('/(app)/account')}?choose=1`}
							>Activities</Button
						>
						<Button variant="ghost" href={resolve('/(app)/organizations')}>Organizations</Button>
						<a
							class="inline-flex min-h-9 items-center rounded-md px-3 text-sm font-medium underline underline-offset-4"
							href={resolve('/(app)/invitations')}>Invitations</a
						>
						{#if activeMembership}
							<Badge variant="outline" class="gap-1">
								{activeMembership.organization.name} · {roleLabel(activeMembership.role)}
							</Badge>
						{/if}
						<span class="px-2 text-sm text-muted-foreground">{data.user.name}</span>
						<form method="POST" action={resolve('/(app)/logout')}>
							<Button type="submit" variant="ghost">Sign out</Button>
						</form>
					{:else}
						<Button variant="ghost" href={resolve('/')}>Group overview</Button>
						<Button variant="ghost" href={resolve('/(auth)/login')}>Sign in</Button>
						<Button href={resolve('/(auth)/register')}>Create account</Button>
					{/if}
				</nav>
			</div>
			<nav class="flex items-center gap-1 overflow-x-auto border-t px-4 py-2 sm:hidden">
				{#if data.user}
					{#if data.platformAdmin}
						<Button variant="ghost" size="sm" href={resolve('/(app)/admin')}>Admin</Button>
					{/if}
					{#if data.executiveAccessManager}
						<Button variant="ghost" size="sm" href={resolve('/(app)/admin/executive-access')}
							>Executive Access</Button
						>
					{/if}
					{#if data.showGuide}
						<Button variant="ghost" href={resolve('/development/planning/start-here')}
							>Studio · Start here</Button
						>
					{/if}
					{#if data.showTechnologyStudio}
						<Button
							size="sm"
							variant={technologyActive ? 'secondary' : 'ghost'}
							aria-current={technologyActive ? 'page' : undefined}
							href={resolve('/development/technology')}>Technology Studio</Button
						>
					{/if}
					{#if data.showExecutiveStudio}
						<Button
							size="sm"
							variant={studioActive ? 'secondary' : 'ghost'}
							aria-current={studioActive ? 'page' : undefined}
							href={resolve('/development/planning')}>Executive Studio</Button
						>
					{/if}
					<Button variant="ghost" size="sm" href={`${resolve('/(app)/account')}?choose=1`}
						>Activities</Button
					>
					<Button variant="ghost" size="sm" href={resolve('/(app)/organizations')}
						>Organizations</Button
					>
					<a
						class="inline-flex min-h-9 shrink-0 items-center rounded-md px-3 text-sm font-medium underline underline-offset-4"
						href={resolve('/(app)/invitations')}>Invitations</a
					>
					{#if activeMembership}
						<Badge variant="outline" class="gap-1 text-xs">
							{activeMembership.organization.name} · {roleLabel(activeMembership.role)}
						</Badge>
					{/if}
					<form method="POST" action={resolve('/(app)/logout')} class="ml-auto">
						<Button type="submit" variant="ghost" size="sm">Sign out</Button>
					</form>
				{:else}
					<Button variant="ghost" size="sm" href={resolve('/')}>Group overview</Button>
					<Button variant="ghost" size="sm" href={resolve('/(auth)/login')}>Sign in</Button>
					<Button size="sm" href={resolve('/(auth)/register')}>Create account</Button>
				{/if}
			</nav>
		</header>

		<main
			class="mx-auto w-full flex-1 px-4 py-8 {page.data.organizationNav
				? 'max-w-screen-2xl'
				: 'max-w-6xl'}"
		>
			{#if data.user?.verified}
				{#key data.user.id}<InvitationNotice />{/key}
			{/if}
			{@render children()}
		</main>

		<footer class="border-t">
			<div
				class="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
			>
				<p>{buildStatus.summary}</p>
				<p>
					PocketBase: {data.pocketbase.configured ? 'configured' : 'not configured'}
				</p>
			</div>
		</footer>
	</div>
{/snippet}
