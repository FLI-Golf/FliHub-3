<script lang="ts">
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { getCapability } from '$lib/capabilities/catalog';
	import { preview } from '$lib/planning/preview';
	import {
		Bot,
		CirclePlay,
		Target,
		ListOrdered,
		BriefcaseBusiness,
		CodeXml,
		MessagesSquare,
		History,
		Save,
		Send,
		Lightbulb,
		Network,
		CalendarDays,
		Users,
		Trophy,
		Ticket,
		ShoppingBag,
		Megaphone,
		Medal,
		FileText,
		Wallet,
		Calculator,
		Handshake,
		Flag
	} from '@lucide/svelte';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { resolve } from '$app/paths';
	import type { presentPlan } from '$lib/server/planning/presentation';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import { changed, editHint, fieldHint, limits, priorities } from '$lib/planning/editor';
	import { untrack } from 'svelte';
	let {
		initial,
		actor,
		hasGuide = false,
		persistent = false,
		jevOffline = false
	}: {
		initial: ReturnType<typeof presentPlan>[];
		actor: string;
		hasGuide?: boolean;
		persistent?: boolean;
		jevOffline?: boolean;
	} = $props();
	const icons = [
		Flag,
		Medal,
		Users,
		CalendarDays,
		Handshake,
		Ticket,
		ShoppingBag,
		Megaphone,
		Trophy,
		FileText,
		Wallet,
		Calculator
	];
	const groups = [
		['Competition', 0, 4],
		['Commercial partnerships', 4, 7],
		['Audience', 7, 9],
		['Finance', 9, 12]
	] as const;
	let selected = $state(0);
	let plans = $state(untrack(() => initial.map((p) => ({ ...p }))));
	let drafts = $state(untrack(() => initial.map((p) => ({ ...p, comment: '' }))));
	let plan = $derived(plans[selected]);
	let draft = $derived(drafts[selected]);
	let saving = $state(false);
	let notice = $state('');
	const fields = [
		{ key: 'objective', label: 'Strategic objective', icon: Target },
		{ key: 'priority', label: 'Priority', icon: ListOrdered },
		{ key: 'business', label: 'Business requirement', icon: BriefcaseBusiness },
		{ key: 'technical', label: 'Technical requirement', icon: CodeXml }
	] as const;
	const control =
		'w-full rounded-md border border-input bg-background p-2 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:border-amber-500 disabled:opacity-50';
	const amber = 'text-sm font-medium text-amber-900 dark:text-amber-200';
	let asking = $state(false);
	let pending = $state<{ version: string; question: string; key: string }>();
	let retry = $derived(pending?.version === plan.version && pending?.question === draft.comment);
	const conversations = {
		blue: 'border-blue-200 bg-blue-50 text-blue-950 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100',
		green:
			'border-green-200 bg-green-50 text-green-950 dark:border-green-800 dark:bg-green-950 dark:text-green-100',
		lavender:
			'border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-100',
		neutral: 'border-border bg-muted text-foreground'
	};
	let duration = $derived(prefersReducedMotion.current ? 0 : 120);
	let guidance = $derived(editHint(draft, plan));
	let commentHint = $derived(fieldHint('comment', draft.comment));
	let lastAction = $state<'edit' | 'comment'>('edit');
	function dirty(i: number) {
		return changed(drafts[i], plans[i]);
	}
	async function save(kind: 'edit' | 'comment' | 'ask') {
		if (saving || (kind === 'edit' ? guidance : commentHint)) return;
		if (kind === 'ask' && (!jevOffline || dirty(selected))) return;
		asking = kind === 'ask';
		lastAction = kind === 'edit' ? 'edit' : 'comment';
		saving = true;
		notice = '';
		const { objective, business, technical, priority, comment } = draft;
		try {
			if (asking && !retry)
				pending = { version: plan.version, question: comment, key: crypto.randomUUID() };
			const response = await fetch(resolve('/development/planning'), {
				method: 'POST',
				...(asking ? { signal: AbortSignal.timeout(12000) } : {}),
				headers: { 'content-type': 'application/json', accept: 'application/json' },
				body: JSON.stringify({
					kind,
					id: plan.id,
					...(asking ? { requestId: pending?.key } : {}),
					version: plan.version,
					...(kind === 'edit' ? { objective, business, technical, priority } : { comment })
				})
			});
			if (!response.ok) {
				notice =
					response.status === 409
						? 'This objective changed. Copy your drafts, refresh and reconcile before saving.'
						: response.status === 400
							? 'Enter a change and fill all required fields.'
							: asking
								? 'Reply unconfirmed. Check access and retry Ask Jev.'
								: 'Save failed. Check your access and refresh.';
				return;
			}
			const saved: typeof plan = await response.json();
			plans[selected] = saved;
			drafts[selected] = kind === 'edit' ? { ...saved, comment } : { ...draft, comment: '' };
			if (asking) pending = undefined;
			notice = asking
				? 'Question and offline reply saved.'
				: kind === 'edit'
					? 'Objective saved.'
					: 'Comment posted.';
		} catch {
			notice = asking
				? 'Reply unconfirmed. Retry Ask Jev with the same question.'
				: 'Save could not be confirmed. Copy your drafts and refresh.';
		} finally {
			saving = false;
			asking = false;
		}
	}
</script>

<svelte:head><title>Executive Planning Studio · FliHub</title></svelte:head>
<header class="mb-6 space-y-3">
	<div class="flex flex-wrap items-center gap-2">
		<Badge>{persistent ? 'Private workspace' : 'Private demo'}</Badge><Badge variant="outline"
			>{jevOffline ? 'Jev · Offline demonstration' : 'Live Jev collaboration · Planned'}</Badge
		>
	</div>
	<div class="flex flex-wrap items-center gap-4">
		<h1 class="text-3xl font-semibold tracking-tight">Executive Planning Studio</h1>
		{#if hasGuide}<Button href={resolve('/development/planning/start-here')}
				><CirclePlay />Start here</Button
			>{/if}
	</div>
	<p class="text-sm text-muted-foreground">
		Shared as {actor}. Refresh to see others’ edits. {persistent
			? 'Saved changes persist in PocketBase. Unsaved drafts are local.'
			: 'Demo data resets on server restart.'} Use synthetic details only.
	</p>
	<div class="flex flex-wrap gap-5 rounded-xl bg-emerald-950 p-4 text-sm text-white">
		<strong>{plans.length} strategic objectives</strong><span
			>{plans.filter((p) => p.priority === 'High').length} high priority</span
		><span>{plans.reduce((n, p) => n + p.comments.length, 0)} comments</span>
	</div>
</header>
<div class="grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
	<section class="rounded-xl border p-4">
		<h2 class="flex items-center gap-2 font-semibold">
			<Network class="size-4" aria-hidden="true" />Commercial architecture
		</h2>
		<p class="mb-3 text-sm text-muted-foreground">Select a branch to edit its objective.</p>
		<div class="w-fit rounded-md bg-muted px-3 py-2 font-semibold">FLI Golf · Disc golf league</div>
		{#each groups as [label, start, end] (label)}
			<div class="ml-4 border-l pt-4 pl-4">
				<h3
					class="relative mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase before:absolute before:top-2 before:-left-4 before:w-3 before:border-t"
				>
					{label}
				</h3>
				<div class="grid grid-cols-2 gap-2">
					{#each plans.slice(start, end) as node (node.id)}
						{@const Icon = icons[node.id]}
						<button
							type="button"
							disabled={saving}
							aria-pressed={selected === node.id}
							aria-controls="objective"
							onclick={() => {
								selected = node.id;
								notice = '';
								document.getElementById('objective')?.focus();
							}}
							class="rounded-lg border p-2 text-left text-sm hover:border-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-950 aria-pressed:text-white"
						>
							<Icon class="mb-1 size-4" aria-hidden="true" />{node.title}
							<span class="block text-xs opacity-80"
								>{node.priority}{dirty(node.id) || drafts[node.id].comment.trim()
									? ' · Draft'
									: ''}</span
							>
						</button>
					{/each}
				</div>
			</div>
		{/each}
	</section>
	<section id="objective" tabindex="-1" class="min-w-0 space-y-4 rounded-xl border p-5 text-sm">
		{#key selected}
			<div transition:fade={{ duration }} class="space-y-2">
				<h2 class="text-xl font-semibold">{plan.title}</h2>
				{#each plan.catalog as id (id)}
					{@const cap = getCapability(id)}
					{#if cap}<p>
							<Badge variant="secondary"
								>{cap.availability === 'available' ? 'Available' : 'Planned'}</Badge
							>
							{cap.label}
						</p>{/if}
				{/each}
				<p><Badge variant="outline">Planned</Badge> {plan.planned}</p>
				<p><Badge variant="outline">Unverified</Badge> {plan.unverified}</p>
			</div>
		{/key}
		<p class="text-xs text-muted-foreground">
			Available refers to the FliHub catalog. Disc golf support needs separate verification.
		</p>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				save('edit');
			}}
		>
			<fieldset disabled={saving} class="min-w-0 divide-y rounded-xl border">
				<legend class="sr-only">Edit objective</legend>
				{#each fields as field (field.key)}
					{@const key = field.key}
					{@const Icon = field.icon}
					{@const hint =
						key === 'priority'
							? priorities.includes(draft.priority)
								? ''
								: 'Select a priority.'
							: fieldHint(key, draft[key])}
					<div class="grid min-w-0 gap-2 p-4 odd:bg-background even:bg-muted">
						<Label for={'studio-' + key} class="flex items-center gap-2 font-semibold"
							><Icon class="size-4" aria-hidden="true" />{field.label}</Label
						>
						{#if key === 'objective'}
							<Input
								id="studio-objective"
								required
								maxlength={limits.objective}
								bind:value={draft.objective}
								aria-invalid={!!hint}
								aria-describedby="hint-objective"
								class="bg-background"
							/>
						{:else if key === 'priority'}
							<select
								id="studio-priority"
								required
								class={control}
								bind:value={draft.priority}
								aria-invalid={!!hint}
								aria-describedby="hint-priority"
							>
								{#each priorities as priority (priority)}<option>{priority}</option>{/each}
							</select>
						{:else}
							<textarea
								id={'studio-' + key}
								class={control}
								required
								rows="3"
								maxlength={limits[key]}
								bind:value={draft[key]}
								aria-invalid={!!hint}
								aria-describedby={'hint-' + key}></textarea>
						{/if}
						<p id={'hint-' + key} class={hint ? amber : 'text-xs text-muted-foreground'}>
							{hint ||
								(key === 'priority'
									? 'Choose the urgency of this objective.'
									: draft[key].length + ' / ' + limits[key] + ' characters')}
						</p>
					</div>
				{/each}
				<div class="flex flex-wrap items-center justify-between gap-3 p-4">
					<p
						role="status"
						class="flex min-w-40 flex-1 items-start gap-2 {guidance
							? amber
							: 'text-muted-foreground'}"
					>
						{#if guidance}<Lightbulb class="mt-0.5 size-4 shrink-0" aria-hidden="true" />{guidance}
						{:else}Review your changes, then save to share them.{/if}
					</p>
					<Button type="submit" variant="positive" disabled={saving || !!guidance}
						><Save class="size-4" aria-hidden="true" />Save objective</Button
					>
				</div>
			</fieldset>
		</form>
		{@render feedback('edit')}
		<div class="rounded-xl border bg-muted p-4">
			<h3 class="flex items-center gap-2 font-semibold">
				<FileText class="size-4" aria-hidden="true" />Development assignment preview
			</h3>
			<p class="mt-1 mb-3 text-xs">
				{dirty(selected) ? 'Unsaved draft' : 'Saved objective'} · Preview only, no dispatch
			</p>
			<p class="wrap-anywhere whitespace-pre-wrap">{preview(draft)}</p>
		</div>
		<section aria-labelledby="discussion" class="space-y-3 border-t pt-5">
			<h3 id="discussion" class="flex items-center gap-2 text-base font-semibold">
				<MessagesSquare class="size-5" aria-hidden="true" />Comments ({plan.comments.length})
			</h3>
			<form
				onsubmit={(e) => {
					e.preventDefault();
					save('comment');
				}}
				class="rounded-xl border bg-card"
			>
				<div class="grid gap-2 p-4">
					<Label for="studio-comment">Discuss this objective</Label>
					<textarea
						id="studio-comment"
						class={control}
						disabled={saving}
						required
						maxlength={limits.comment}
						rows="3"
						bind:value={draft.comment}
						aria-invalid={!!draft.comment && !!commentHint}
						aria-describedby="hint-comment"></textarea>
				</div>
				<div
					class="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-muted p-4"
				>
					<p
						role="status"
						id="hint-comment"
						class="flex min-w-36 flex-1 items-start gap-2 {commentHint
							? amber
							: 'text-xs text-muted-foreground'}"
					>
						{#if commentHint}<Lightbulb
								class="mt-0.5 size-4 shrink-0"
								aria-hidden="true"
							/>{commentHint}{:else}{draft.comment.length} / {limits.comment} characters{/if}
					</p>
					{#if jevOffline}
						<p class="basis-full text-sm text-muted-foreground">
							Ask Jev saves your question and a template reply using this saved objective, its
							requirements and up to six recent comments. No live research or provider usage.
						</p>
						{#if dirty(selected)}<p class="basis-full {amber}">
								Save your objective changes before asking Jev.
							</p>{/if}
					{/if}
					<Button disabled={saving || !!commentHint || !!retry} type="submit" variant="positive"
						><Send class="size-4" aria-hidden="true" />Post comment</Button
					>
					{#if jevOffline}
						<Button
							type="button"
							variant="outline"
							onclick={() => save('ask')}
							disabled={saving || !!commentHint || dirty(selected)}
							aria-busy={asking}
							><Bot aria-hidden="true" />{asking
								? 'Asking Jev…'
								: retry
									? 'Retry Ask Jev'
									: 'Ask Jev'}</Button
						>
					{/if}
				</div>
			</form>
			{@render feedback('comment')}
			<p class="text-xs text-muted-foreground">Latest 30 comments · Newest first</p>
			{#each plan.comments as entry (entry)}
				<article
					class="rounded-xl border p-4 {conversations[entry.tone]}"
					transition:fade={{ duration }}
				>
					{#if entry.tone === 'lavender'}<div class="flex flex-wrap items-center gap-2">
							<Bot aria-hidden="true" /><strong>Jev · Offline demonstration</strong><time
								class="text-xs"
								datetime={entry.at}>{entry.at.slice(0, 19).replace('T', ' ')} UTC</time
							>
						</div>{:else}{@render attribution(entry.actor, entry.at)}{/if}
					<p class="mt-2 wrap-anywhere whitespace-pre-wrap">{entry.detail}</p>
				</article>
			{:else}<p class="text-muted-foreground">No comments yet.</p>{/each}
		</section>
		<details class="rounded-xl border bg-muted p-4">
			<summary
				class="cursor-pointer rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
				><History class="mx-1 inline size-4" aria-hidden="true" />Revision history ({plan.history
					.length})</summary
			>
			<p class="mt-2 text-xs text-muted-foreground">Latest 50 revisions · Newest first</p>
			{#each plan.history as entry (entry)}
				<article class="mt-3 rounded-lg border bg-card p-3 text-card-foreground">
					{@render attribution(entry.actor, entry.at)}
					<p class="mt-2 wrap-anywhere whitespace-pre-wrap">{entry.detail}</p>
				</article>
			{:else}<p class="mt-2 text-muted-foreground">No revisions yet.</p>{/each}
		</details>
	</section>
</div>
{#snippet attribution(name: string, at: string)}
	<div class="flex flex-wrap items-center gap-2">
		<span
			aria-hidden="true"
			class="grid size-8 shrink-0 place-items-center rounded-full border border-current text-xs font-semibold"
			>{name
				.split(' · ')[0]
				.trim()
				.split(/\s+/)
				.slice(0, 2)
				.map((word) => word[0])
				.join('')
				.toUpperCase() || 'E'}</span
		>
		<strong class="min-w-0 flex-1 wrap-anywhere">{name}</strong>
		<time datetime={at} class="text-xs">{at.slice(0, 19).replace('T', ' ')} UTC</time>
	</div>
{/snippet}
{#snippet feedback(action: 'edit' | 'comment')}
	<div role="status">
		{#if notice && lastAction === action}<p
				transition:fade={{ duration }}
				class="rounded-lg bg-muted p-3 font-medium"
			>
				{notice}
			</p>{/if}
	</div>
{/snippet}
