# Executive Studio Architecture

Status: proposed architecture for the executive planning and approval model.

This document describes the intended software architecture for Executive Studio and its coordination with SvelteKit, PocketBase, Jev, and the repository’s issue and approval model. It is architectural planning, not a statement that every part of the model is already live or merged.

## Architectural principles

- FliHub owns the actual workflow progression and authorization decisions.
- Jev supplies advisory context and recommendations only.
- Server-side authorization remains the source of truth.
- Human approvals remain revision-bound and exact.
- Objective, assignment, branch, preview, and approval data remain traceable.
- The application keeps production data, credentials, and financial state isolated from preview and non-production review flows.

## System boundaries

### Application boundary

Executive Studio lives inside the SvelteKit application. It is a server-controlled surface that resolves:

- the authenticated actor,
- organization or role context,
- the current objective and assignment state,
- whether the user is authorized for the objective,
- whether the app is in development/offline-safe mode.

This is intentionally different from a browser-only UI control that could be bypassed or spoofed.

### Data boundary

Persistent data must remain in a managed source of truth, such as the PocketBase-backed objective and collaboration records, rather than in transient browser state or ad hoc local files.

The store should preserve:

- objective content,
- discussion history,
- assignment records,
- review and approval digests,
- branch and preview metadata,
- evidence references.

### Intelligence boundary

Jev is confined to optional advisory support. It may help Andrew frame an objective, analyze context, or produce a recommendation using bounded data, but provider output must never become a source of authorization, execution, or merge authority.

The application must keep the intelligence layer server-side and separate from the execution path. Any live provider usage remains explicitly authorized and separately reviewed.

## Server-side authorization requirements

The server must resolve all authorization before rendering or exposing Executive Studio navigation and route access.

This includes:

- development context or safe mode checks,
- the current development account-ID allowlist or, before production activation, durable executive role-based policy,
- verification state and actor identity,
- scope matching against the requested objective or feature area,
- review of whether the actor is entitled to view, propose, or modify the objective.

UI hiding alone is never sufficient. Authorization is enforced in the server and must be preserved in the runtime environment and persisted configuration for the active worktree.

### Phase 3A.1 identity and access direction

The owner-approved direction is to reuse PocketBase user authentication and investigate existing platform authorization patterns before implementation. Executive roles are separate from organization memberships and must support multiple users per role and multiple roles per user. Executive Leadership and Technology Leadership are the initial categories; Executive Advisor and Executive Administrator are proposed future categories.

A future Admin → Executive Access interface should grant, modify, and revoke access without code changes or redeployment. The server must enforce access and permissions, replacing the development account-ID allowlist with durable role-based authorization before production activation. Existing objectives, discussions, attribution, and revision history must be preserved. Andrew retains business acceptance authority and Dustin retains exclusive production merge authority; Technology Leadership membership alone must not grant merge authority. Jev may use authorized role context but remains advisory.

This is an approved design direction, not implemented functionality. Production activation and live TypeSafe calls require separate authorization.

## Objective workflow model

Each objective proceeds through a clear lifecycle:

1. objective proposal,
2. Jev context and review,
3. assignment preparation,
4. implementation scope approval,
5. branch creation,
6. preview or validation environment,
7. Andrew acceptance,
8. Dustin technical review,
9. merge authority decision,
10. evidence association and historical traceability.

This lifecycle should be represented as structured records rather than rely on informal conversation state.

## Assignment and evidence model

Assignments should be durably stored with the following characteristics:

- unique assignment ID,
- objective and issue association,
- exact approved text,
- approval digest or revision token,
- approver identity and timestamp,
- contained scope and exclusions,
- required verification and evidence checks,
- completion-report association,
- audit and recovery trace.

This supports recovery after manual handoff interruption and allows later review of whether the current implementation still matches the exact approved objective.

## Preview environment safety

Preview environments must remain isolated from production records and credentials. They should be associated with an objective and a dedicated feature branch, not with an executive’s personal workspace alone.

The preview must provide:

- objective-bound functionality,
- safe fixtures or isolated test data,
- no exposure of production business records,
- no access to payment, financial, or sensitive operational data,
- no direct link to trusted credentials or deploy infrastructure.

Where Netlify or similar preview infrastructure is used, it should be treated as a review surface only and must not be the authority for business data or production system access.

## Branch and issue governance model

The architecture should support one branch per approved objective rather than a permanent personal branch per executive. Each branch should be associated with:

- GitHub issue or issue-like project reference,
- assignment record,
- preview environment,
- implementation status,
- approval history,
- pull request or merge state.

This allows multiple independent objectives to progress without branch overlap or hidden cross-objective contamination.

## Phase 3B live capability guardrails

The architecture for live Jev access should remain a bounded pattern:

- one approved objective at a time,
- server-side provider integration only,
- limited request context and explicit sanitization,
- usage and cost validation,
- explicit offline fallback,
- separate approval before live verification.

Until that approval exists, the architecture remains future-oriented and should remain disabled by default.

## Safety and evidence requirements

The application should treat approval, assignment, and preview records as durable evidence. This means:

- approvals are stored with exact reviewed revision data,
- material changes invalidate earlier approval records,
- audit history remains available,
- completion reports are linked back to the original approved assignment,
- manual handoff recovery can locate the exact approved state.

This turns the Executive Studio into an evidence-backed operating layer instead of a casual planning aid.

## Implementation boundaries

This architecture does not authorize the following without explicit human approval:

- live provider calls,
- database mutation or reset,
- merge or deployment,
- branch changes outside scope,
- direct access to production records from preview environments,
- broad automation outside the reviewed objective.

## Repository alignment

This architecture aligns with the repository’s governing rules and existing roadmap boundaries, especially:

- [AGENTS.md](../../AGENTS.md)
- [docs/INTELLIGENCE-ROADMAP.md](../INTELLIGENCE-ROADMAP.md)
- [docs/INTELLIGENCE-WORKFLOW-ARCHITECTURE.md](../INTELLIGENCE-WORKFLOW-ARCHITECTURE.md)
- [docs/PLATFORM-DEVELOPMENT-ROADMAP.md](../PLATFORM-DEVELOPMENT-ROADMAP.md)

It should expand the existing structure without replacing it.
