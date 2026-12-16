# Executive Studio Workflow

Status: proposed workflow for executive development coordination.

Issue #124 remains the overarching initiative for Executive Studio. This document describes how Executive Studio supports Andrew’s independent planning and review experience while preserving the repository’s approval and authorization boundaries. It is a workflow specification for future controlled implementation, not a claim that all workflow elements are already live.

## Governing documents

This workflow is intended to operate within the repository’s governing documents, especially [AGENTS.md](../../AGENTS.md), [docs/INTELLIGENCE-ROADMAP.md](../INTELLIGENCE-ROADMAP.md), [docs/INTELLIGENCE-WORKFLOW-ARCHITECTURE.md](../INTELLIGENCE-WORKFLOW-ARCHITECTURE.md), and [docs/PLATFORM-DEVELOPMENT-ROADMAP.md](../PLATFORM-DEVELOPMENT-ROADMAP.md).

## Core workflow

1. Andrew identifies the business objective.
2. Andrew optionally works with Jev to review context, constraints, and dependencies.
3. The proposal is reduced to a bounded, reviewable objective with clear exclusions.
4. Dustin reviews the technical risk, implementation scope, and merge implications.
5. The approved objective becomes a durable assignment record.
6. The assignment is connected to a GitHub issue or objective record and a dedicated branch.
7. Authorized implementation proceeds under the exact scope of the assignment.
8. A preview environment is created for the objective where relevant.
9. Andrew tests the behavior and records business acceptance or requests refinement.
10. Dustin reviews the final implementation and enforces the exclusive merge authority.
11. Evidence, approvals, and deployment state remain linked to the exact reviewed revision.

## Andrew’s independent development experience

Andrew should progressively be able to work without terminal access. The long-term goal is that a business owner can:

- create a feature or planning objective,
- describe business outcomes and constraints,
- discuss the objective with Jev within an approved bounded context,
- request a development assignment,
- receive a reviewable assignment package,
- inspect the affected objective linked to a branch and preview,
- test functionality in an isolated preview,
- request changes or clarifications,
- record business acceptance against the exact reviewed revision.

This experience must remain server-side controlled and must never override technical or authorization checks.

## Jev assignment persistence and recovery

The manual handoff recovery problem encountered with assignment `065d93b7eb03de0c94af` is a concrete example of why assignment persistence and recovery must be durable and explicit. The system must not rely on transient memory, hidden local state, or a single personal conversation as the only record of approval.

The required assignment model includes:

- durable approved assignment storage,
- retrieval by assignment ID,
- searchable assignment history,
- exact approved text and approval digest,
- copy and export capabilities,
- recovery from interrupted manual handoff workflows,
- completion report association,
- evidence assessment and audit history.

### Required persistence properties

Each approved assignment should retain:

- unique assignment identifier,
- originating objective or issue reference,
- exact reviewed text,
- approval digest or equivalent revision token,
- approver identity and approval timestamp,
- associated branch and preview information,
- completion report references,
- evidence-assessment references,
- human review notes and material-change warnings.

This preserves the approved decision even if the original conversation or single operator session ends or becomes interrupted.

### Recovery and continuity

If a manual handoff or assignment exchange fails or is interrupted, the system should support recovery by:

- reading the assignment record by ID,
- confirming the exact approved text and approval digest,
- verifying whether approval remains valid for the current revision,
- reattaching the work to the correct objective, branch, and preview,
- resuming a human review or a Copilot handoff from the exact approved state rather than reconstructing it from memory.

The recovery mode should preserve the original approval evidence while allowing the next operator to resume control with the reviewed state.

## Feature branch governance

Executive Studio should use a single branch per development objective instead of a long-lived personal branch per executive. This supports multiple independent objectives and keeps feature work traceable.

Each objective should be linked to:

- the GitHub issue or project objective,
- the assignment record,
- the branch name,
- the review and approval state,
- the preview environment if applicable,
- the pull request or merge state.

The branch model must ensure:

- objective-level isolation,
- no automatic cross-objective contamination,
- current linkages between assignment, branch, issue, and review,
- a clear owner of each review and approval gate.

## Preview environment safety

Andrew should be able to open an isolated preview associated with a development objective. The preview must be safe and bounded.

Requirements:

- isolated preview per objective or branch,
- safe fixture or isolated test database,
- no access to production business records,
- no exposure of credentials or financial transactions,
- no use of production tenant or production payment data in preview,
- clear separation from the current production state.

Work with existing Netlify preview infrastructure where it is already part of the repo’s deployment model, but verify that the preview environment is objective-scoped and not a direct portal to production data.

## Human authorization boundaries

### Andrew

Andrew owns business acceptance for the objective. He approves the business value and the reviewed flow against the intended outcome.

### Dustin

Dustin retains exclusive production merge authority. Dustin validates architecture, security, risk, and the correctness of the final implementation before any production merge.

### Executive access

Phase 3A.1 is an approved design direction, not an implemented workflow. It will reuse PocketBase authentication, subject to investigation of existing platform authorization patterns, and keep executive roles separate from organization memberships. Executive Leadership and Technology Leadership are the initial role categories; Executive Advisor and Executive Administrator are proposed future categories. Multiple users may hold each role and each user may hold multiple roles.

A future Admin → Executive Access interface should support granting, modifying, and revoking access without code changes or redeployment, with server-side enforcement. The development account-ID allowlist must be replaced with durable role-based authorization before production activation. Existing objectives, discussions, attribution, and revision history must be preserved. Technology Leadership membership does not automatically grant Dustin's exclusive production merge authority or change Andrew's business acceptance authority.

### Jev

Jev remains advisory only and may use authorized role context. It provides research, recommendations, and planning assistance, but it cannot:

- approve production changes,
- merge code,
- deploy to production,
- grant access,
- bypass server-side authorization,
- make decisions that replace the human approval boundaries.

These boundaries must be enforced server-side and must never depend on UI hiding or client-side checks alone.

## Approval model

Approvals must be recorded against exact reviewed revisions. The system should:

- record the exact text reviewed,
- record the digest or revision token for the reviewed state,
- bind acceptance to that specific revision,
- invalidate or require re-review when material changes are made.

Material changes include modifications to scope, data model, security behavior, approval path, or preview configuration. Any such change invalidates the original approval until it is re-reviewed and re-approved.

## Phase 3B live Jev scope

Phase 3B should be implemented only as a tightly bounded, separately authorized capability.

The smallest useful live Jev implementation is:

- one approved objective,
- bounded conversation context,
- server-side TypeSafe integration,
- secure environment configuration,
- usage and cost controls,
- contextual recommendations with meaningful business value,
- explicit offline fallback,
- provider mock tests,
- separate live verification under explicit approval.

The documentation must not describe this as implemented by default. It remains future work and must remain disabled by default. Production activation and live TypeSafe calls each require separate authorization.

## Review and continuation

The flow is not complete when a feature explanation is accepted in conversation. Completion is only established when the objective, assignment, branch, evidence, and approval records line up and remain valid for the exact reviewed revision.

This workflow ensures that Executive Studio acts as an accountable planning and approval layer without becoming a hidden source of authority for Jev or any automated system.
