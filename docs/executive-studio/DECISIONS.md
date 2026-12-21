# Executive Studio Decisions

Status: planning decisions for the Executive Studio governance model.

This document records the architecture and policy decisions that guide Executive Studio development. It is intentionally explicit about what stays advisory, what stays owned by FliHub, and how future implementations should remain reviewable and safe.

## Decision 1 — Jev is advisory, not authoritative

Jev may support research, objective framing, planning summaries, and opportunity analysis. It does not gain decision ownership for application behavior, merge authority, business approval, or production execution.

Resulting boundary:

- Jev can recommend;
- humans approve;
- FliHub enforces the actual authorization and workflow state.

This is consistent with the repository’s intelligence architecture and roadmap documentation.

## Decision 2 — Andrew owns business acceptance

Andrew is the business owner for the objective. He should eventually be able to review the result in Executive Studio and record whether the feature or workflow meets the intended business goal.

This acceptance is tied to the exact reviewed implementation and is invalidated by material changes to the objective or implementation.

## Decision 3 — Dustin owns technical oversight and production merge authority

Dustin remains the exclusive authority for production merge readiness and final technical signoff.

This boundary is preserved server-side and is not weakened by the existence of a browser-based planning surface.

## Decision 4 — One branch per development objective

Development work should be organized around one approved branch per objective instead of a permanent personal branch per executive.

This supports:

- multiple independent development objectives,
- clearer review and branch history,
- stronger issue and assignment linkage,
- safer preview and merge control.

## Decision 5 — Assignment records are durable and recoverable

The repository must retain durable assignment records that can survive interruptions, manual handoff issues, and local session resets.

Required elements:

- assignment ID,
- objective link,
- exact reviewed text,
- approval digest,
- branch and preview association,
- completion-report association,
- evidence assessment history.

The previous assignment-hand-off recovery problem with `065d93b7eb03de0c94af` demonstrates why this is necessary.

## Decision 6 — Approvals are exact and revision-bound

Approvals are not generic; they apply to a specific reviewed revision. If the implementation changes materially, the prior approval must be treated as stale.

Examples of material changes:

- objective scope changes,
- security or data-access changes,
- feature behavior changes,
- preview or deployment path changes,
- approval-critical logic changes.

## Decision 7 — Preview environments are isolated and objective-scoped

Andrew must be able to review a feature in a preview associated with the correct objective, not in a production-like environment containing live business data.

Preview environments must support:

- safe fixtures or isolated data,
- objective and branch linkage,
- no production business-record access,
- no production credential exposure,
- no live financial transaction data.

## Decision 8 — Live Jev remains separately authorized and off by default

The smallest useful live Jev implementation remains future work and must be disabled by default until explicit owner approval is in place.

Until that approval is granted:

- live provider calls are not assumed to be available,
- offline-safe fallback remains the default,
- mock provider tests remain the appropriate validation path,
- no live business data may be sent to a provider.

## Decision 9 — GitHub issue governance remains the source-of-truth project structure

Executive Studio should not create a parallel, independent issue tracker or bypass the repository’s issue, milestone, branch, and approval records.

The work remains linked to issue #124 and its associated objective flow. Issues #127 through #133 are the existing canonical issues for phases 3B through 4E. Phase 3A.1's child issue has not yet been created. These references do not assert that native GitHub hierarchy or project metadata has been completed.

## Decision 10 — Context and evidence remain separate from authority

The architecture keeps planning context, recommendations, evidence, and approvals distinct from the authority to merge or deploy. This prevents the system from confusing information quality with execution authority.

This matters because users can review proposals and evidence without granting the proposal engine any right to execute production work.

## Decision 11 — Server-side enforcement is mandatory

UI visibility, preview access, route gating, and other approval indications must not rely on client-side-only logic.

The runtime must enforce:

- user identity,
- session verification,
- application or objective access rules,
- branch and preview boundaries,
- authorization of the requested objective or feature area.

This guardrail preserves both business ownership and technical review expectations.

## Decision 12 — Documentation must reference, not replace, governing repo docs

The Executive Studio documents should expand the planning context without duplicating or overriding:

- [AGENTS.md](../../AGENTS.md)
- [INTELLIGENCE-ROADMAP.md](../INTELLIGENCE-ROADMAP.md)
- [INTELLIGENCE-WORKFLOW-ARCHITECTURE.md](../INTELLIGENCE-WORKFLOW-ARCHITECTURE.md)
- [PLATFORM-DEVELOPMENT-ROADMAP.md](../PLATFORM-DEVELOPMENT-ROADMAP.md)
- broader repository architecture and issue governance.

The governing repo documents remain authoritative for standards, security, and approval expectations.

## Decision 13 — Executive identity and access direction

The following records the original design checkpoint. See the [December update](ROADMAP.md#technology-studio-dependencies) for subsequent access work.

Phase 3A.1 is an owner-approved design direction, not implemented functionality. Reuse existing PocketBase user authentication and investigate existing platform authorization patterns before implementation. Keep executive roles separate from organization memberships, supporting multiple users per role and multiple roles per user.

Executive Leadership and Technology Leadership are the initial role categories. Executive Advisor and Executive Administrator are proposed future categories. A future Admin → Executive Access interface should grant, modify, and revoke access without code changes or redeployment. Access and permissions must be enforced server-side, and durable role-based authorization must replace the development account-ID allowlist before production activation.

Preserve existing objectives, discussions, attribution, and revision history. Andrew retains business acceptance authority, and Dustin retains exclusive production merge authority; Technology Leadership membership does not automatically grant production merge authority. Jev may use authorized role context but remains advisory. Production activation and live TypeSafe calls remain separately authorized.

## Decision 14 — Shared Studios and separate approvals

Andrew’s Executive Studio and Dustin’s Technology Studio are role-aware views of shared objectives, discussion, evidence and revision history. A person may hold multiple responsibilities and switch context. Show the active responsibility and the scope of each action. Adapt onboarding to responsibilities, experience and unfinished tasks. Allow replay, skipping and manual navigation. Preferences and onboarding never confer permissions.

Andrew records business acceptance. Dustin records technical and security acceptance and retains exclusive production merge authority. Track each decision separately against the exact revision and evidence. Invalidate affected approvals on changes and require fresh review. Neither approval triggers merge or deployment. Multiple roles do not collapse the two decisions.

## Decision 15 — Interaction and voice

FliAgent is the user-facing assistant. Jev advises on development. FliHub owns verified facts, rules, authorization and execution. Use distinct, identifiable assistant voice profiles. Personal voices require explicit, purpose-specific, revocable consent from the speaker before capture or use. Disable use on withdrawal and offer a standard voice or text. Resolve audio retention, deletion, provider processing and consent records before implementation.

A transcript, spoken response or proactive question cannot authorize an operation. Preserve accessible structured controls and exact review for every input mode. Intelligence remains optional, server-only and disabled by default.

## Open status

The [#140 evidence record](../INTELLIGENCE-ROADMAP.md#intelligence-foundation--december-21-2026) covers local contracts and testing. The shared Studio and voice decisions describe planned behavior. Access cutover, PR #138, provider use and production activation each retain separate review and approval.
