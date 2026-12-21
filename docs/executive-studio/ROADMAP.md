# Executive Studio Roadmap

## Technology Studio dependencies

December 21, 2026. See the [verified report index and Project #21 status](../INTELLIGENCE-ROADMAP.md#intelligence-foundation--december-21-2026). The December 20 review recorded [PR #138](https://github.com/FLI-Golf/FliHub-3/pull/138) open and unmerged. Owner-confirmed preview checks covered persistent objective editing, restoration, navigation, protected video playback and expected access denials. Do not repeat completed checks without a specific reason. Neither walkthrough evidence nor #140 grants PR approval, production approval or closure of #124.

1. **Verify access and reuse.** Account for executive access work delivered through #135 and #136. Verify #134 cutover, grant revocation and server-side isolation before activation. Reuse #128 discovery of existing capabilities and evidence. Its assessment was accepted with completion pending. Keep #127 live review separately gated.
2. **Establish trusted context.** #140 at `d4f481e` implements contracts locally. Independent focused tests passed 5/5. Formal Jev completion remains pending. Resolve [lifecycle decisions](../INTELLIGENCE-ARCHITECTURE.md#knowledge-lifecycle), approve storage and test authorized retrieval before [Teach FliAgent and Test FliAgent](../APPLICATION-INTELLIGENCE-ROADMAP.md#knowledge-workflows).
3. **Build shared workflows incrementally.** A minimal role-authorized Technology Studio and controlled offline conversation interface may be developed in parallel with durable knowledge infrastructure once minimum interaction and authorization contracts are ready. Clearly identify unavailable capabilities. Give Dustin a Technology Studio for inspecting evidence, testing corrections and reviewing technical changes. Give Andrew an Executive Studio for priorities and business acceptance on the same revision. Reuse components for source cards, comparisons and approval panels. Define reusable actions with typed inputs, eligibility and exact review. Compose them into deterministic workflows with recovery and evidence history (#129–#133). Apply [responsibility and approval rules](DECISIONS.md#decision-14--shared-studios-and-separate-approvals).
4. **Combine controls and conversation.** Keep keyboard, form and button paths alongside optional text and speech. Let FliAgent ask dismissible proactive questions about missing evidence or conflicting requirements. Show the resulting proposed edits before review. Jev supplies development advice only. FliHub owns verified facts, rules, authorization and execution.
5. **Add voice after consent and accessibility review.** Reuse distinct [voice profiles](DECISIONS.md#decision-15--interaction-and-voice) for FliAgent and Jev. Provide opt-in microphone access with visible recording state, stop, cancel and editable transcript. Offer playback with pause, replay, speed, mute and captions. Resume an authorized draft on mobile after rechecking grants and revision. Never resume recording or approval automatically. Test denied microphone access, screen readers, interrupted sessions and text-only completion before Dustin’s voice-enabled walkthrough.

### Planned video review

Reuse Playwright capture, protected media delivery, narration and synchronized captions across three explicitly labeled outputs. Use synthetic fixtures and review for private data before sharing.

- **HTML concept** shows a proposed sequence using static screens.
- **Component prototype** exercises isolated controls with simulated dependencies and identifies mocked results.
- **Verified functional video** records a passing end-to-end workflow on an identified build. Link the test result, revision and environment. Reverify after changes. Only this mode demonstrates working integration within the tested scope.

Owners still need to select the first walkthrough, approve knowledge and audio policies and decide release readiness independently. A video cannot substitute for either executive decision.

## Historical phase baseline

The phase descriptions and sequencing below preserve the original status at planning time, including then-uncommitted work, provider names and issue creation notes. The December update above governs later evidence.

Status: Phase 3A worktree foundation accepted offline; Phase 3A.1 design direction approved; later phases planned.

This document defines the planning and implementation phases for Executive Studio under issue #124. Phase 3A has an uncommitted, undeployed application foundation; the remaining phases are not implemented or live.

This roadmap is designed to complement the governing repository documents rather than replace them. It should be read with [AGENTS.md](../../AGENTS.md), [docs/INTELLIGENCE-ROADMAP.md](../INTELLIGENCE-ROADMAP.md), [docs/INTELLIGENCE-WORKFLOW-ARCHITECTURE.md](../INTELLIGENCE-WORKFLOW-ARCHITECTURE.md), [docs/PLATFORM-DEVELOPMENT-ROADMAP.md](../PLATFORM-DEVELOPMENT-ROADMAP.md), and the relevant issue and roadmap references for the active workstream.

Issue #124 remains the overarching initiative. Issues #127 through #133 are the canonical issues for phases 3B through 4E. Phase 3A.1's child issue has not yet been created. These references do not claim that native GitHub hierarchy or project metadata has been completed.

## Objectives

Executive Studio is designed to support a controlled development loop in which Andrew can:

- propose a business objective,
- collaborate with Jev on framing and research,
- approve a bounded development assignment,
- review isolated preview functionality,
- request refinements and record business acceptance,
- maintain a traceable history without direct terminal access.

Dustin retains technical oversight and production merge authority. Jev remains advisory and never bypasses authorization boundaries.

## Phase 3A — Offline Jev integration

Status: Andrew and Dustin completed persistent collaboration and offline Jev browser acceptance. Startup infrastructure was committed separately at `c316e4f`. The application foundation remains uncommitted and undeployed in the active worktree and must not be treated as a merged baseline.

Verified closeout evidence: 28 service-manager tests and 13 Executive Studio regression tests passed; application type checking reported zero errors and warnings; lint and the production build passed. Known private account IDs were absent from the proposed application files. These are previously verified results, not a claim that the documentation-only closeout reran those checks.

Objective: establish a reliable, offline-first Jev planning experience with persisted business context and explicit user access controls.

Existing foundations:

- guarded planning and access code already exists in the active Executive Studio worktree,
- the repository already documents offline-first and synthetic-only intelligence patterns,
- the app has a server-side gating model for executive access.

Prerequisites:

- required runtime environment values are present,
- Executive Studio is served from the correct worktree and branch,
- persistent data and recovery artifacts remain intact,
- browser acceptance and review evidence are preserved.

Scope:

- persistent objective and discussion records,
- offline Jev responses with explicit disclosure,
- user allowlist and server-side access checks,
- preserved collaboration history,
- safe recovery and revalidation of working state.

Exclusions:

- live provider calls,
- production deployment,
- broader feature backlog beyond this planning scope,
- any bypass of app authorization or business-record mutation.

Acceptance criteria:

- Andrew and Dustin can access Executive Studio under the correct conditions,
- persistent planning conversation survives sign-in and route reload boundaries,
- uploaded or saved objective revisions remain intact,
- Jev responses are clearly disclosed as offline demonstration output,
- the implementation remains isolated from live provider execution.

Required verification:

- route and access tests,
- route-level navigation tests,
- offline Jev behavior tests,
- preserved collaboration-record checks,
- environment and worktree verification.

## Phase 3A.1 — Executive Identity, Roles & Access Management

Status: owner-approved design direction under parent issue #124, not implemented functionality. Its child GitHub issue has not yet been created. This phase precedes Phase 3B.

Objective: replace development-only identity gating with durable executive access management while preserving the existing collaboration record and human authority boundaries.

Prerequisites and scope:

- Reuse existing PocketBase user authentication and investigate existing platform authorization patterns before implementation.
- Keep executive roles separate from organization memberships; support multiple users per executive role and multiple roles per user.
- Use Executive Leadership and Technology Leadership as initial role categories. Executive Advisor and Executive Administrator are proposed future categories.
- Provide a future Admin → Executive Access interface to grant, modify, and revoke access without code changes or redeployment.
- Enforce access and permissions server-side. Replace the development account-ID allowlist with durable role-based authorization before production activation.
- Preserve existing objectives, discussions, attribution, and revision history through any transition.
- Preserve Andrew's business acceptance authority and Dustin's exclusive production merge authority. Technology Leadership membership must not automatically grant production merge authority.
- Jev may use authorized role context but remains advisory.

Acceptance requires verification of role assignment and revocation, multiple users and roles, server-side enforcement, history preservation, and the distinct human authority boundaries. Production activation and live TypeSafe calls each require separate authorization.

## Phase 3B — Live contextual Jev intelligence

GitHub issue: #127 — [3B — Executive Studio: Live contextual Jev intelligence](https://github.com/FLI-Golf/FliHub-3/issues/127)

Status: planned future work only. Not implemented, not activated, and not approved for live provider use.

Objective: enable a single approved, bounded, server-side live Jev capability for a reviewed objective with strict provider controls.

This phase is intentionally constrained. It is not a general-purpose release of live Jev into the application.

Existing foundations:

- offline Jev patterns and documentation,
- approved server-side architecture and provider guardrails,
- existing repository intelligence and authorization boundaries.

Prerequisites:

- Phase 3A.1 executive access direction addressed before this phase; durable role-based authorization is required before production activation,
- explicit owner approval for live usage,
- secure TypeSafe environment configuration,
- vetted request scoping and provider usage controls,
- offline fallback design and provider mock tests.

Scope:

- one approved objective at a time,
- bounded conversation context only,
- server-side TypeSafe integration,
- secure configuration and local secret handling,
- usage and cost controls,
- contextual recommendations with explicit disclosure,
- offline fallback handling and testing.

Exclusions:

- broad live provider adoption,
- automatic merge or deployment,
- sending unrestricted business data,
- live calls without separate authorization,
- any change to production business record permissions.

Acceptance criteria:

- the selected objective is explicit and approved,
- request context is narrow and reviewable,
- provider calls stay server-side and authorized,
- requests are logged with usage and cost controls,
- offline fallback remains available and clearly disclosed,
- no unrelated live capability is activated.

Required verification:

- provider mock tests,
- bounded input validation tests,
- no-live-call fallback tests,
- secure config and environment tests,
- independent acceptance review before live verification.

## Phase 3C — Repository intelligence

GitHub issue: #128 — [3C — Executive Studio: Repository intelligence and capability discovery](https://github.com/FLI-Golf/FliHub-3/issues/128)

Status: planned future work only. Not implemented or activated.

Objective: discover and classify existing FliHub capabilities, reusable implementation patterns, gaps, and dependencies using read-only repository analysis.

Existing foundations:

- repository docs and roadmaps,
- existing application and intelligence architecture,
- SvelteKit, PocketBase, and staged planning implementation.

Prerequisites:

- read-only repository analysis rules,
- architecture and roadmap review,
- explicit scoping for objective-dependent research.

Scope:

- identify reusable components and established patterns,
- map features to implementation status,
- document dependencies and business constraints,
- cite repository evidence and keep gaps explicit.

Exclusions:

- code changes,
- live provider calls,
- broad speculative roadmap expansion,
- production data access beyond read-only repository evidence.

Acceptance criteria:

- evidence-backed capability inventory,
- separation of verified vs proposed claims,
- explicit documentation of pending verification,
- clear linkage to governing documents and issue context.

Required verification:

- repo evidence review,
- source citation consistency,
- gap and status classification review,
- alignment with existing roadmap and issue boundaries.

## Phase 4A — Engineering assignments

GitHub issue: #129 — [4A — Executive Studio: Durable engineering assignments and handoff recovery](https://github.com/FLI-Golf/FliHub-3/issues/129)

Status: planned future work only. Not implemented or activated.

Objective: convert approved objectives into durable, reviewable development assignments with explicit scope, exclusions, acceptance criteria, and required verification.

Existing foundations:

- GitHub development management and issue governance,
- roadmap definitions and milestone requirements,
- existing objective records and assignment review flows.

Prerequisites:

- objective approved by Andrew,
- technical review and scope validation by Dustin where applicable,
- reference to a specific issue or objective and a bounded change path.

Scope:

- durable approved assignment storage,
- retrieval by assignment ID,
- searchable assignment history,
- exact approved text and approval digest,
- copy and export capabilities,
- manual Copilot handoff recovery,
- completion report association,
- evidence assessment and audit history.

Exclusions:

- live provider execution without explicit authorization,
- direct merge or deployment,
- broad issues unrelated to the approved objective,
- silent modifications to assignment approval or evidence records.

Acceptance criteria:

- each assignment has a durable record with an identifier,
- the exact reviewed text and approval digest are retained,
- retrieval and search remain available,
- recovery is possible after a manual handoff interruption,
- completion evidence can be associated with the approved assignment.

Required verification:

- persistence tests,
- ID-based retrieval tests,
- audit-history checks,
- assignment export and recovery tests,
- review of exact approval digest matching.

## Phase 4B — Feature branch governance

GitHub issue: #130 — [4B — Executive Studio: Objective-specific feature branches and controlled coding workers](https://github.com/FLI-Golf/FliHub-3/issues/130)

Status: planned future work only. Not implemented or activated.

Objective: support one approved branch per development objective rather than a permanent personal branch per executive.

Existing foundations:

- repo issue and milestone governance,
- branch ownership and worktree conventions,
- startup and preview environment rules.

Prerequisites:

- approved assignment and objective record,
- issue linkage and scope review,
- coordination with preview and merge controls.

Scope:

- one branch per objective,
- multiple independent objective branches,
- issue-assignment-branch linkage,
- preview environment association,
- merge protection and owner approval boundary.

Exclusions:

- direct changes to main without approval,
- branch creation unrelated to an approved objective,
- broad issue-manager automation outside the governed workflow.

Acceptance criteria:

- each objective has a distinct branch,
- branch status is visible and traceable,
- live preview and issue linkage remain consistent,
- no unauthorized direct write path circumvents the approval model.

Required verification:

- branch creation and linkage review,
- multiple-objective governance checks,
- merge-protection tests,
- objective-to-branch audit review.

## Phase 4C — Interactive preview environments

GitHub issue: #131 — [4C — Executive Studio: Isolated interactive previews and safe test data](https://github.com/FLI-Golf/FliHub-3/issues/131)

Status: planned future work only. Not implemented or activated.

Objective: allow Andrew to test a bounded objective-associated preview without exposing production business data, credentials, or financial operations.

Existing foundations:

- existing Netlify preview patterns and environment governance,
- branch-based development conventions,
- need to preserve production data isolation.

Prerequisites:

- approved objective and branch,
- isolated preview environment and safe fixture strategy,
- no production record access without explicit approval.

Scope:

- preview linked to the objective and GitHub issue,
- isolated test database or safe fixture data,
- review and refinement loop for Andrew,
- controlled access to preview state.

Exclusions:

- production data copying,
- production credential exposure,
- live financial or sensitive operational records,
- broad open preview access to unrelated data or features.

Acceptance criteria:

- preview is isolated from production records,
- access is controlled to the relevant objective,
- Andrew can test without terminal access,
- the preview remains associated with the exact assignment and branch.

Required verification:

- safe-fixture or isolated-db checks,
- preview health and target-route tests,
- data isolation and credential-protection review,
- issue and branch linkage verification.

## Phase 4D — Business and technical acceptance

GitHub issue: #132 — [4D — Executive Studio: Business acceptance and technical merge approval](https://github.com/FLI-Golf/FliHub-3/issues/132)

Status: planned future work only. Not implemented or activated.

Objective: define separate approval boundaries for business acceptance and technical merge authority.

Existing foundations:

- issue governance and approval review patterns,
- server-side authorization boundaries,
- repository rules for evidence, verification, and review.

Prerequisites:

- objective is implemented and evidence is recorded,
- Andrew has reviewed functionality and recorded business acceptance,
- Dustin has reviewed architecture, security, and test status.

Scope:

- Andrew acceptance on exact reviewed revision,
- Dustin technical review and exclusive merge authority,
- approvals recorded against exact reviewed content,
- material changes invalidate prior approvals.

Exclusions:

- Jev approval of business decisions,
- bypassing review or merge decisions,
- silent approval re-use across changed implementations.

Acceptance criteria:

- each approval is bound to a specific revision digest,
- material changes trigger fresh review,
- Andrew remains the business-acceptance owner,
- Dustin remains the sole production merge authority.

Required verification:

- approval-boundary tests,
- revision-digest validation,
- approval invalidation on material change,
- server-side enforcement review.

## Phase 4E — Development history

GitHub issue: #133 — [4E — Executive Studio: Development history and evidence audit trail](https://github.com/FLI-Golf/FliHub-3/issues/133)

Status: planned future work only. Not implemented or activated.

Objective: maintain an auditable development history for objectives, assignments, branches, previews, approvals, and implementation evidence without creating a duplicate independent issue tracker.

Existing foundations:

- repository issue tracking and milestone records,
- assignment persistence and audit evidence,
- approved review and merge governance.

Prerequisites:

- objective records and approval trails,
- GitHub issue or issue-like project linkage,
- durable assignment and preview records.

Scope:

- objective history,
- assignment records,
- branch history,
- preview associations,
- approval and evidence records,
- pull request and merge association as appropriate.

Exclusions:

- duplicate independent tracker creation,
- unreviewed or unapproved data mutation,
- production activity outside the approved scope.

Acceptance criteria:

- history is accessible by objective or assignment ID,
- approvals and evidence remain linked to the correct revisions,
- branch and preview links remain traceable,
- no duplicate tracker supplants the repo’s issue system.

Required verification:

- history retrieval tests,
- objective-to-issue linkage checks,
- evidence chain validation,
- duplicate-tracker avoidance review.

## Issue scope summaries

The following summaries provide planning context, not a claim that GitHub hierarchy or project metadata is complete. Phases 3B through 4E already have canonical issues #127 through #133, respectively. The 3A summary is not a claim that a separate child issue exists. Phase 3A.1 is described above; its child issue has not yet been created.

### Phase 3A — Offline Jev planning and persistent collaboration

Objective: establish the offline-first Executive Studio planning experience with persisted context and explicit executive access.
Dependencies: issue #124 and current project approval. Existing foundations: server-side auth checks and offline Jev patterns.
Scope: persistent discussions, route access, offline Jev responses, preserved history.
Exclusions: live provider calls, direct merge, production config changes.
Security requirements: keep all authorization server-side, preserve business records, no mutation without approval.
Acceptance criteria: authorized access only, persistent context survives route boundaries, offline disclosure is visible, prior collaboration history is preserved.
Required verification: access tests, route tests, offline content tests, preserved-history checks.

### Phase 3B — Bounded live Jev objective review (#127)

Objective: allow a single approved live Jev objective with constrained context and server-side controls.
Dependencies: 3A acceptance, Phase 3A.1 executive access direction, owner approval, secure provider configuration.
Scope: one live objective at a time, server-side TypeSafe integration, usage limits, no broad live rollout.
Exclusions: broad provider activation, unapproved data sharing, automatic merge, deployment.
Security requirements: secret-free local config, server-only provider access, strict usage and cost controls.
Acceptance criteria: live calls require explicit authorization, context is bounded and reviewed, offline fallback remains available.
Required verification: mock-provider tests, input validation tests, usage-cap tests, offline fallback tests.

### Phase 3C — Repository capability and dependency audit (#128)

Objective: classify available and proposed capabilities with citations to the repo.
Dependencies: 3A and 3B roadmap review; read-only repo analysis approved.
Scope: capability mapping, dependency review, gap classification, evidence citations.
Exclusions: code changes, live provider use, speculation disguised as fact.
Security requirements: read-only repository analysis only; no data exfiltration.
Acceptance criteria: each capability is classified as verified, proposed, pending verification, or unavailable evidence.
Required verification: source citation checks, gap classification review, repository consistency checks.

### Phase 4A — Durable assignment persistence and recovery (#129)

Objective: make approved assignments durable, searchable, and recoverable after handoff interruption.
Dependencies: 3A and issue governance documentation.
Scope: assignment IDs, retrieval, search, approval digests, manual handoff recovery, evidence association.
Exclusions: automatic dispatch, broader development orchestration, production merge authority.
Security requirements: exact approved text and digest retention; no silent approval rewriting.
Acceptance criteria: assignment records are recoverable and searchable; exact reviewed text and approval digest remain linked; manual handoff recovery works.
Required verification: persistence tests, search tests, recovery tests, evidence-association tests.

### Phase 4B — Objective-linked branch governance (#130)

Objective: keep one branch per approved objective and prevent branch drift.
Dependencies: 4A assignment persistence.
Scope: objective-to-branch association, multiple independent development streams, merge protection.
Exclusions: direct main writes, ad hoc personal branches, unrelated issue changes.
Security requirements: require issue and assignment linkage before branch creation and write operations.
Acceptance criteria: each objective has a distinct branch and no unapproved branch writes are made.
Required verification: policy and link tests, branch governance reviews.

### Phase 4C — Preview environment and safe fixture model (#131)

Objective: connect each approved objective to a preview environment with isolated data.
Dependencies: 4A and 4B.
Scope: preview URL, objective linkage, safe fixtures, review loop for Andrew.
Exclusions: production data copies, production credential exposure, direct financial records.
Security requirements: isolated databases or safe fixtures; no production shadow data without explicit approval.
Acceptance criteria: preview is isolated, linked to the objective, and safe for business review.
Required verification: safe-fixture and preview health validation, data-isolation review.

### Phase 4D — Business and technical approval gates (#132)

Objective: define separate business and technical approval records with revision-bound validation.
Dependencies: 4A through 4C.
Scope: Andrew acceptance, Dustin technical review, merge authority boundaries, revision invalidation.
Exclusions: Jev approval override, automatic merge, unreviewed rollback.
Security requirements: approvals must be server-side and tied to exact reviewed revisions.
Acceptance criteria: approvals are bound to the exact revision, material changes invalidate previous approvals.
Required verification: revision-digest checks, approval invalidation tests.

### Phase 4E — Development history and evidence audit trail (#133)

Objective: preserve the objective history without creating a second independent issue tracker.
Dependencies: 4A through 4D.
Scope: objective, assignment, branch, preview, approval, evidence, and merge history.
Exclusions: duplicate tracker creation, performance-optimizing changes outside scope.
Security requirements: maintain authoritative repo records while preserving approved evidence records.
Acceptance criteria: the objective trail is complete, searchable, and consistent with repo issue and assignment records.
Required verification: traceability and audit-history checks.

## Implementation sequencing

The recommended implementation sequence is:

1. preserve the verified 3A evidence and resolve the uncommitted application foundation through separately authorized review,
2. address the approved 3A.1 identity and access direction before 3B,
3. keep 3B on a tightly gated, explicitly authorized path,
4. complete 3C as a read-only repo evidence pass,
5. implement 4A assignment persistence and recovery,
6. implement 4B branch governance,
7. implement 4C preview environment safety,
8. implement 4D business and technical approval gates,
9. implement 4E audit history and cross-linkage.

This order keeps the roadmap aligned with the repository’s existing guardrails and avoids treating Jev as an execution authority.

## Relationship to issue #124

Issue #124 remains the umbrella objective. The roadmap phases and existing canonical issue references are subordinate to that overarching goal and do not replace the owner’s final approval or the repository’s current governance rules.
