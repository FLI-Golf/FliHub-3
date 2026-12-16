<script lang="ts">
	import Studio from '$lib/components/planning/Studio.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

{#key data}
	<Studio
		hasGuide={data.hasGuide}
		jevOffline={data.jevOffline}
		initial={data.plans}
		actor={data.actor}
		persistent={data.persistent}
	/>
{/key}
