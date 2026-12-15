<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '$lib/components/ui/button';
</script>

<svelte:head>
	<title>Platform Administration · FliHub</title>
</svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">Platform Administration</h1>

<div class="mt-4" data-sveltekit-preload-data="false">
	<Button variant="outline" href={resolve('/(app)/admin/organizations')}>Organizations</Button>
</div>
