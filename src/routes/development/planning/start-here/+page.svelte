<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '$lib/components/ui/button';
	import { ArrowLeft } from '@lucide/svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const media = (asset: string) => resolve('/development/planning/start-here/[asset]', { asset });
</script>

<svelte:head><title>Start here · Executive Studio</title></svelte:head>
<div class="mx-auto max-w-4xl space-y-8 pb-10">
	<header class="space-y-3">
		{#if data.studioAvailable}<Button variant="outline" href={resolve('/development/planning')}
				><ArrowLeft /> Open Executive Studio</Button
			>{/if}
		<h1 class="text-3xl font-semibold tracking-tight">Start here</h1>
	</header>
	{#each data.clips as clip (clip.id)}
		{@const tour = clip.id === 'tour'}
		{@const title = tour ? 'Executive Studio tour' : 'Planned · Voice interaction'}
		<section class="space-y-3 rounded-xl border bg-card p-4 sm:p-6">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h2 class="text-xl font-semibold">{title}</h2>
				<span class="text-sm text-muted-foreground">{tour ? '1:55' : '0:41'}</span>
			</div>
			<p class="text-sm text-muted-foreground">
				{tour
					? 'Find the saved broadcaster discussion and see a proposed Teach Jev interview.'
					: 'Andrew and Jev discuss a proposed season purse for an established FLI Golf league. Voice controls are not available in Studio yet.'}
			</p>
			<video
				class="w-full rounded-lg bg-black"
				aria-label={title}
				controls
				playsinline
				preload="metadata"
				src={media(clip.id + '.mp4')}
			>
				<track kind="captions" label="English" srclang="en" src={media(clip.id + '.vtt')} />
			</video>
			{#if clip.transcript}
				<details class="pt-1">
					<summary class="cursor-pointer font-medium">Transcript</summary>
					<div class="mt-3 space-y-4 text-base leading-relaxed">
						{#each clip.transcript.trim().split('\n\n') as paragraph, index (index)}
							<p>{paragraph}</p>
						{/each}
					</div>
				</details>
			{/if}
		</section>
	{/each}
</div>
