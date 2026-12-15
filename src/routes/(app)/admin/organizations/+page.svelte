<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '$lib/components/ui/button';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const directory = resolve('/(app)/admin/organizations');
</script>

<svelte:head>
	<title>Organizations · Platform Administration · FliHub</title>
</svelte:head>

<div class="space-y-4">
	<Button variant="link" class="h-auto p-0" href={resolve('/(app)/admin')}
		>Platform Administration</Button
	>
	<h1 class="text-2xl font-semibold tracking-tight">Organizations</h1>
	{#if data.organizations.length}
		<div class="overflow-x-auto rounded-md border">
			<table class="w-full text-left text-sm">
				<thead class="border-b bg-muted">
					<tr>
						<th scope="col" class="px-4 py-3">Name</th>
						<th scope="col" class="px-4 py-3">Type</th>
						<th scope="col" class="px-4 py-3">Setup status</th>
					</tr>
				</thead>
				<tbody class="divide-y">
					{#each data.organizations as organization, index (index)}
						<tr>
							<td class="px-4 py-3 font-medium">{organization.name ?? 'Not recorded'}</td>
							<td class="px-4 py-3">{organization.type ?? 'Not recorded'}</td>
							<td class="px-4 py-3">{organization.setupStatus}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="text-muted-foreground">No organizations on this page.</p>
	{/if}
	{#if data.page > 1 || data.hasNext}
		<nav
			aria-label="Organization directory pages"
			class="flex flex-wrap items-center gap-3"
			data-sveltekit-preload-data="false"
		>
			{#if data.page > 1}
				<Button variant="outline" href={`${directory}?page=${data.page - 1}`}>Previous</Button>
			{/if}
			<span class="text-sm">Page {data.page}</span>
			{#if data.hasNext}
				<Button variant="outline" href={`${directory}?page=${data.page + 1}`}>Next</Button>
			{/if}
		</nav>
	{/if}
</div>
