<script lang="ts">
	import type { PageProps } from './$types';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Executive Access · FliHub</title>
</svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Executive Access</h1>
<p class="mt-2 text-sm text-muted-foreground">
	Grant and revoke durable executive roles. Access is enforced server-side and logged atomically.
</p>

<form method="POST" class="mt-6 flex flex-wrap items-end gap-4">
	<div class="grid gap-2">
		<Label for="account">Account ID</Label><Input
			id="account"
			name="account"
			required
			minlength={15}
		/>
	</div>
	<div class="grid gap-2">
		<Label for="role">Role</Label>
		<select class="rounded-md border p-2 text-sm" id="role" name="role" required>
			<option value="">Select a role</option>
			{#each data.roles as role (role)}<option value={role}>{role}</option>{/each}
		</select>
	</div>
	<Button type="submit" name="action" value="grant">Grant</Button>
	<Button type="submit" name="action" value="revoke" variant="destructive">Revoke</Button>
</form>
{#if form?.message}<p role="status" class="mt-4">{form.message}</p>{/if}
<div class="mt-6 grid gap-6 lg:grid-cols-2">
	<section class="rounded-lg border bg-card p-4">
		<h2 class="text-lg font-medium">Current grants (up to 250)</h2>
		{#if data.grants.length === 0}
			<p class="mt-3 text-sm text-muted-foreground">No active grants.</p>
		{:else}
			<ul class="mt-3 space-y-2">
				{#each data.grants as grant (grant.account + '-' + grant.role)}
					<li class="rounded border p-2 text-sm">
						<div><span class="font-medium">Account</span>: {grant.account}</div>
						<div><span class="font-medium">Role</span>: {grant.role}</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="rounded-lg border bg-card p-4">
		<h2 class="text-lg font-medium">Audit trail (latest 250)</h2>
		{#if data.audit.length === 0}
			<p class="mt-3 text-sm text-muted-foreground">No grant activity yet.</p>
		{:else}
			<ul class="mt-3 space-y-2">
				{#each data.audit as entry (entry.id)}
					<li class="rounded border p-2 text-sm">
						<div>{entry.created || 'Time unavailable'}</div>
						<div><span class="font-medium">Actor</span>: {entry.actor}</div>
						<div><span class="font-medium">Target</span>: {entry.target}</div>
						<div><span class="font-medium">Role</span>: {entry.role}</div>
						<div><span class="font-medium">Action</span>: {entry.action}</div>
						<div><span class="font-medium">Outcome</span>: {entry.outcome}</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>
