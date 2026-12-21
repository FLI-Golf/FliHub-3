<script lang="ts">
	import { Badge } from '$lib/components/ui/badge';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { simulatedReply } from '$lib/components/planning/simulation';
	import { Bot } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let draft = $state('');
	let turns = $state<{ question: string; reply: string }[]>([]);
	let input = $state<HTMLInputElement | null>(null);

	function send(event: SubmitEvent) {
		event.preventDefault();
		const question = draft.trim();
		if (!question) return;
		turns.push({ question, reply: simulatedReply(question, data) });
		edit('');
	}

	function edit(value: string) {
		draft = value;
		input?.focus();
	}
</script>

<svelte:head><title>Technology Studio · FliHub</title></svelte:head>
<header class="mb-6 space-y-3">
	<Badge variant="outline">Offline simulation</Badge>
	<h1 class="text-3xl font-semibold tracking-tight">Technology Studio</h1>
	<p class="text-sm text-muted-foreground">
		Use synthetic questions only. This conversation stays on this page and disappears when you leave
		or reload.
	</p>
</header>
<section class="mx-auto max-w-3xl overflow-hidden rounded-xl border" aria-labelledby="agent">
	<div class="space-y-1 bg-emerald-950 p-4 text-white">
		<h2 id="agent" class="flex items-center gap-2 text-xl font-semibold">
			<Bot class="size-5" aria-hidden="true" />FliAgent
		</h2>
		<p class="text-sm">
			Simulated replies use fixed examples. No repository access or live provider.
		</p>
	</div>
	<div class="space-y-5 p-4">
		<fieldset class="flex flex-wrap gap-2">
			<legend class="mb-2 text-sm font-medium">Suggested questions</legend>
			{#each data.examples as example (example.question)}
				<Button
					variant="outline"
					class="h-auto whitespace-normal"
					onclick={() => edit(example.question)}>{example.question}</Button
				>
			{/each}
		</fieldset>
		<div role="log" aria-label="Conversation" class="space-y-4 text-sm">
			{#each turns as turn, index (index)}
				<div class="space-y-2">
					<p class="wrap-anywhere"><strong>You</strong> {turn.question}</p>
					<div class="rounded-lg bg-muted p-3">
						<strong class="flex items-center gap-2"
							><Bot class="size-4" aria-hidden="true" />FliAgent · Offline simulated response</strong
						>
						<p>{turn.reply}</p>
					</div>
				</div>
			{/each}
		</div>
		<form onsubmit={send} class="space-y-2">
			<label for="question" class="text-sm font-medium">Ask FliAgent</label>
			<Input
				id="question"
				bind:ref={input}
				value={draft}
				oninput={(event) => (draft = event.currentTarget.value)}
				maxlength={500}
				autocomplete="off"
			/>
			<div class="flex gap-2">
				<Button type="submit" disabled={!draft.trim()}>Send</Button>
				<Button
					type="button"
					variant="outline"
					onclick={() => {
						turns = [];
						edit('');
					}}>Clear conversation</Button
				>
			</div>
		</form>
	</div>
</section>
