<script lang="ts">
	import {
		Archive,
		ArchiveRestore,
		ChevronDown,
		CircleAlert,
		Flag,
		MapPin,
		Plus,
		Trash2,
		X
	} from 'lucide-svelte';
	import * as Alert from '$lib/components/ui/alert/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import { COURSE_NAME_MINIMUM, courseNameTooShort } from '$lib/courses/name';

	interface Course {
		id: string;
		name: string;
		status: 'active' | 'archived';
	}
	interface Hole {
		id: string;
		course: string;
		number: number;
		name: string;
		par: number;
		status: 'active' | 'archived';
	}
	interface Position {
		id: string;
		hole: string;
		label: string;
		distance: number;
		unit: string;
		status: 'active' | 'archived';
	}

	interface Props {
		courses: Course[];
		holes: Hole[];
		positions: Position[];
		canManage: boolean;
		myRole: string;
		/** SvelteKit ActionData from the page's form actions (shape varies by action). */
		form: unknown;
	}

	let { courses, holes, positions, canManage, myRole, form }: Props = $props();

	let newCourseName = $state('');
	const newCourseMissing = $derived(COURSE_NAME_MINIMUM - newCourseName.trim().length);

	const holesOf = (courseId: string) =>
		holes.filter((h) => h.course === courseId && h.status === 'active');
	const positionsOf = (holeId: string) =>
		positions.filter((p) => p.hole === holeId && p.status === 'active');

	const formRecord = $derived(
		form && typeof form === 'object' ? (form as Record<string, unknown>) : null
	);
	const message = $derived(
		formRecord && 'message' in formRecord ? String(formRecord.message) : null
	);

	const holeImportPrompt = [
		'Convert my golf or disc golf course layout into CSV for FliHub.',
		'Column order: playingHole,courseHole,name,par,position,distance,unit.',
		'Return only CSV rows, with no header or Markdown fences.',
		'Preserve the supplied course layout and playing order.',
		'Playing hole is the sequential number shown to players.',
		'Course hole identifies the physical hole being played.',
		'For an 18-hole course, both numbers run from 1 through 18.',
		'For nine holes played twice, playing holes run from 1 through 18 while course holes repeat 1 through 9.',
		'Use the supplied basket position or tee set label.',
		'Keep the name and par consistent for each physical course hole.',
		'Use positive whole numbers for playing hole, course hole, and par.',
		'Use positive distances. Units must be feet, meters, or yards.',
		'Do not put commas or quotes inside fields.',
		'Ask about missing information or unclear layouts, positions, or playing order.',
		'These fictional rows illustrate the format:',
		'1,1,Opening Drive,4,White,385,yards',
		'2,2,Creek Crossing,3,White,165,yards',
		'3,3,Clubhouse Approach,5,White,510,yards',
		'',
		'My course layout:',
		'[Paste your holes, positions or tee sets, and playing order here]'
	].join('\n');

	let holePromptField = $state<HTMLTextAreaElement>();
	let holeCopyStatus = $state('');

	async function copyHoleImportPrompt() {
		try {
			await navigator.clipboard.writeText(holeImportPrompt);
			holeCopyStatus = 'Copied. Paste into chat and add your course holes.';
		} catch {
			holePromptField?.focus();
			holePromptField?.select();
			holeCopyStatus = 'Press Ctrl+C or Command+C to copy the selected prompt.';
		}
	}
</script>

<div class="flex flex-col gap-6">
	{#if message}
		<Alert.Root variant="destructive">
			<CircleAlert class="size-4" />
			<Alert.Title>Action failed</Alert.Title>
			<Alert.Description>{message}</Alert.Description>
		</Alert.Root>
	{/if}

	{#if canManage}
		<details class="group/add-course rounded-xl border bg-card">
			<summary
				class="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
			>
				<span
					class="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-green-700 text-white group-open/add-course:bg-red-700"
				>
					<Plus class="size-4 group-open/add-course:hidden" aria-hidden="true" />
					<X class="hidden size-4 group-open/add-course:block" aria-hidden="true" />
				</span>
				<span class="group-open/add-course:hidden">Add a course</span>
				<span class="hidden group-open/add-course:inline">Close course form</span>
			</summary>
			<div class="border-t p-4">
				<form method="POST" action="?/createCourse" class="flex flex-wrap items-end gap-3">
					<div class="flex min-w-48 flex-1 flex-col gap-1.5">
						<Label for="course-name">New course</Label>
						<Input
							id="course-name"
							name="name"
							required
							maxlength={120}
							placeholder="Course name"
							aria-describedby="course-name-hint"
							bind:value={newCourseName}
						/>
						{#if newCourseMissing > 0 && newCourseMissing < COURSE_NAME_MINIMUM}
							<p id="course-name-hint" role="status" class="text-sm font-medium text-amber-800">
								Add {newCourseMissing} more {newCourseMissing === 1 ? 'character' : 'characters'} to reach
								three.
							</p>
						{:else}
							<p id="course-name-hint" class="text-sm text-muted-foreground">
								At least three characters.
							</p>
						{/if}
					</div>
					<Button type="submit" variant="positive" disabled={courseNameTooShort(newCourseName)}>
						<Plus class="mr-1 size-4" /> Create course
					</Button>
				</form>
			</div>
		</details>
	{/if}

	{#if canManage && courses.some((course) => course.status === 'active')}
		<details
			class="group/bulk-holes rounded-xl border bg-card"
			open={typeof formRecord?.holesImported === 'number'}
		>
			<summary
				class="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
			>
				<Flag class="size-5 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
				<span>Bulk add course holes</span>
				<ChevronDown
					class="ml-auto size-4 shrink-0 transition-transform group-open/bulk-holes:rotate-180"
					aria-hidden="true"
				/>
			</summary>
			<div class="border-t p-4">
				<div>
					<div>
						Copy the example into chat and add your hole list. Select the course below, then paste
						the CSV reply as-is.
					</div>
				</div>
				<div class="space-y-3">
					<textarea
						bind:this={holePromptField}
						aria-label="Course hole CSV chat prompt"
						readonly
						rows="10"
						value={holeImportPrompt}
						class="w-full rounded-md border bg-background p-2 font-mono text-xs"></textarea>
					<Button type="button" onclick={copyHoleImportPrompt}>Copy example for chat</Button>
					<p role="status" class="text-sm">{holeCopyStatus}</p>

					<form method="POST" action="?/importHoles" class="flex flex-col items-start gap-2">
						<Label for="import-hole-course">Course</Label>
						<select
							id="import-hole-course"
							name="course"
							required
							class="w-full rounded-md border bg-background p-2 text-sm"
						>
							<option value="">Select a course</option>
							{#each courses.filter((course) => course.status === 'active') as course (course.id)}
								<option value={course.id}>{course.name}</option>
							{/each}
						</select>

						<Label for="hole-csv">Paste hole CSV</Label>
						<p id="hole-csv-help" class="text-sm text-muted-foreground">
							One playing hole per line. Column order is playing hole, physical course hole, name,
							par, basket position or tee set, distance, unit. For an 18-hole course, both hole
							numbers run from 1–18. For nine holes played twice, playing numbers run from 1–18 and
							physical hole numbers repeat 1–9. Use feet, meters, or yards. Skip the header and
							paste the chat reply directly.
						</p>
						<textarea
							id="hole-csv"
							name="csv"
							aria-describedby="hole-csv-help"
							required
							rows="10"
							placeholder="1,1,Opening Drive,4,White,385,yards&#10;2,2,Creek Crossing,3,White,165,yards&#10;3,3,Clubhouse Approach,5,White,510,yards"
							class="w-full rounded-md border bg-background p-2 font-mono text-sm"></textarea>
						<Button type="submit">Import holes</Button>
					</form>

					{#if formRecord && typeof formRecord.holesImported === 'number'}
						<p role="status" class="text-sm">
							Import complete. {formRecord.holesImported} hole rows processed.
						</p>
					{/if}
				</div>
			</div>
		</details>
	{/if}

	<details class="group/course-list rounded-xl border bg-card">
		<summary
			class="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
		>
			<MapPin class="size-5 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
			<span>Courses ({courses.length})</span>
			<ChevronDown
				class="ml-auto size-4 shrink-0 transition-transform group-open/course-list:rotate-180"
				aria-hidden="true"
			/>
		</summary>
		<div class="border-t p-4">
			<div>
				<div>
					Course layouts with numbered, named holes and labeled positions (distance with an explicit
					unit). Venue records (physical locations) are planned, not implemented. Demo numbers —
					nine holes, par 3, the 220–425 ft range — are pilot configuration, not limits imposed
					here.
				</div>
			</div>
			<div class="flex flex-col gap-3">
				{#if courses.length === 0}
					<p class="text-sm text-muted-foreground">No courses yet.</p>
				{/if}
				{#each courses as course (course.id)}
					<details class="group/course rounded-lg border bg-background">
						<summary
							class="flex cursor-pointer list-none flex-wrap items-center gap-2 px-3 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden"
						>
							<Flag class="size-4 shrink-0 text-blue-700 dark:text-blue-300" aria-hidden="true" />
							<span>{course.name}</span>
							<span class="text-sm font-normal text-muted-foreground"
								>{holesOf(course.id).length} holes</span
							>
							{#if course.status === 'archived'}<Badge variant="secondary">Archived</Badge>{/if}
							<ChevronDown
								class="ml-auto size-4 shrink-0 transition-transform group-open/course:rotate-180"
								aria-hidden="true"
							/>
						</summary>
						<div class="flex flex-col gap-2 border-t p-3">
							<div class="flex flex-wrap items-center justify-between gap-2">
								{#if canManage}
									{#if course.status === 'active'}
										<form method="POST" action="?/archiveCourse">
											<input type="hidden" name="course" value={course.id} />
											<Button variant="ghost" size="sm" type="submit">
												<Archive class="mr-1 size-3.5" /> Archive course
											</Button>
										</form>
									{:else}
										<form method="POST" action="?/unarchiveCourse">
											<input type="hidden" name="course" value={course.id} />
											<Button variant="ghost" size="sm" type="submit">
												<ArchiveRestore class="mr-1 size-3.5" /> Restore course
											</Button>
										</form>
									{/if}
								{/if}
							</div>

							{#if course.status === 'active'}
								{#if holesOf(course.id).length === 0}
									<p class="text-sm text-muted-foreground">No holes on this course yet.</p>
								{/if}
								{#each holesOf(course.id) as hole, holeIndex (hole.id)}
									<div
										class="flex flex-col gap-1.5 rounded-md border p-2 pl-3 {holeIndex % 2 === 0
											? 'bg-white'
											: 'bg-slate-300'}"
									>
										<div class="flex flex-wrap items-center justify-between gap-2">
											<div class="flex items-center gap-2 text-sm">
												<Flag class="size-3.5" />
												<span class="font-bold text-blue-900">Hole {hole.number} — {hole.name}</span
												>
												<Badge variant="outline" class="font-bold text-blue-900"
													>Par {hole.par}</Badge
												>
											</div>
											{#if canManage}
												<form method="POST" action="?/archiveHole">
													<input type="hidden" name="hole" value={hole.id} />
													<Button
														size="sm"
														type="submit"
														class="bg-red-700 text-white hover:bg-red-800"
													>
														<Trash2 class="size-4" aria-hidden="true" />
														Remove
													</Button>
												</form>
											{/if}
										</div>
										<div class="flex flex-wrap items-center gap-2 pl-6 text-sm">
											{#each positionsOf(hole.id) as position (position.id)}
												<span class="flex items-center gap-1 rounded-md border px-2 py-0.5">
													<Badge variant="secondary">{position.label}</Badge>
													{position.distance}
													{position.unit}
													{#if canManage}
														<form method="POST" action="?/archivePosition" class="inline">
															<input type="hidden" name="position" value={position.id} />
															<button
																type="submit"
																class="ml-1 inline-flex size-6 items-center justify-center rounded bg-red-700 text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2"
																aria-label="Remove {position.label} position"
															>
																<X class="size-3.5" aria-hidden="true" />
															</button>
														</form>
													{/if}
												</span>
											{/each}
											{#if positionsOf(hole.id).length === 0}
												<span class="text-muted-foreground">No positions yet.</span>
											{/if}
										</div>
										{#if canManage}
											<form
												method="POST"
												action="?/addPosition"
												class="flex flex-wrap items-end gap-2 pl-6"
											>
												<input type="hidden" name="hole" value={hole.id} />
												<div class="flex w-28 flex-col gap-1">
													<Label for="pos-label-{hole.id}" class="text-xs">Position</Label>
													<Input
														id="pos-label-{hole.id}"
														name="label"
														required
														maxlength={40}
														placeholder="red"
														class="h-8"
													/>
												</div>
												<div class="flex w-28 flex-col gap-1">
													<Label for="pos-distance-{hole.id}" class="text-xs">Distance</Label>
													<Input
														id="pos-distance-{hole.id}"
														name="distance"
														type="number"
														min="1"
														step="any"
														required
														class="h-8"
													/>
												</div>
												<div class="flex w-28 flex-col gap-1">
													<Label for="pos-unit-{hole.id}" class="text-xs">Unit</Label>
													<select
														id="pos-unit-{hole.id}"
														name="unit"
														required
														class="h-8 rounded-md border bg-background px-2 text-sm"
													>
														<option value="feet" selected>feet</option>
														<option value="meters">meters</option>
														<option value="yards">yards</option>
													</select>
												</div>
												<Button variant="outline" size="sm" type="submit">
													<Plus class="mr-1 size-3.5" /> Add position
												</Button>
											</form>
										{/if}
									</div>
								{/each}

								{#if canManage}
									<form
										method="POST"
										action="?/addHole"
										class="flex flex-wrap items-end gap-2 border-t pt-3"
									>
										<input type="hidden" name="course" value={course.id} />
										<div class="flex w-24 flex-col gap-1">
											<Label for="hole-number-{course.id}" class="text-xs">Hole #</Label>
											<Input
												id="hole-number-{course.id}"
												name="number"
												type="number"
												min="1"
												step="1"
												required
												class="h-8"
											/>
										</div>
										<div class="flex min-w-40 flex-1 flex-col gap-1">
											<Label for="hole-name-{course.id}" class="text-xs">Hole name</Label>
											<Input
												id="hole-name-{course.id}"
												name="name"
												required
												maxlength={120}
												class="h-8"
											/>
										</div>
										<div class="flex w-24 flex-col gap-1">
											<Label for="hole-par-{course.id}" class="text-xs">Par</Label>
											<Input
												id="hole-par-{course.id}"
												name="par"
												type="number"
												min="1"
												step="1"
												value="3"
												required
												class="h-8"
											/>
										</div>
										<Button variant="outline" size="sm" type="submit">
											<Plus class="mr-1 size-3.5" /> Add hole
										</Button>
									</form>
								{/if}
							{/if}
						</div>
					</details>
				{/each}

				{#if !canManage}
					<p class="text-sm text-muted-foreground">
						Your role ({myRole}) can view course layouts but not manage them.
					</p>
				{/if}
			</div>
		</div>
	</details>
</div>
