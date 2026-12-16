# Executive Studio

Status: Phase 3A worktree foundation accepted offline; subsequent operating-model capabilities remain planned.

This directory documents how Executive Studio supports Andrew and Dustin as they plan, approve, and coordinate FliHub development work without giving Jev authority to act on behalf of the business or the platform.

This document complements the repository’s governing guidance and does not replace it. Follow the repository rules in `AGENTS.md`, the intelligence roadmap, the application architecture, and applicable GitHub governance before any implementation or production decision.

## Purpose

Executive Studio is the collaboration surface for objective planning and approval. It is intended to let Andrew:

- propose features and objectives,
- discuss scope and context with Jev,
- request controlled development work,
- open isolated preview environments,
- review functionality against business goals,
- record acceptance and refinements,
- track approved plans without terminal access.

The same environment also supports Dustin’s technical oversight and exclusive production merge authority. Jev remains advisory and cannot bypass authorization, add production workflow authority, or directly change protected application state.

## Phase status snapshot

- Phase 3A: Andrew and Dustin completed persistent collaboration and offline Jev browser acceptance. Startup infrastructure was committed separately at `c316e4f`; the application foundation remains uncommitted and undeployed, not a merged baseline.
- Phase 3A.1: Executive Identity, Roles & Access Management is an owner-approved design direction, not implemented functionality. Its child issue under #124 has not yet been created.
- Phases 3B through 4E: planned future capability work only. These phases are not implemented, activated, or live at this point.

## Operating model

Executive Studio sits above the existing application workflows and GitHub governance. It does not replace system-of-record ownership. Instead it coordinates:

- business objective capture,
- review and refinement,
- assignment persistence,
- branch and preview governance,
- evidence and approval records,
- structured implementation handoff.

## Participants and responsibilities

### Andrew

Andrew is the business owner for planning and acceptance. He should eventually be able to perform the full executive workflow without terminal access:

- propose a feature or objective,
- collect Jev research and recommendations within approved scope,
- approve a bounded assignment,
- review an objective-specific preview,
- test and refine the behavior,
- record business acceptance or request changes,
- keep approval tied to the exact reviewed revision.

### Dustin

Dustin retains technical oversight and exclusive production merge authority. Dustin is the final gate for architecture, security, verification, and merge readiness. Dustin validates that implementation matches the approved scope and that risks are understood before any production merge.

### Jev

Jev acts as a planning and research assistant. It may recommend next steps, summarize evidence, and help structure the objective, but it must never:

- bypass FliHub authorization,
- alter production database records,
- grant access,
- merge code,
- deploy or approve production releases,
- decide security or merge authority that belongs to the human owner.

### Codex and Copilot

Approved implementation workers may act only within explicitly bounded, authorized work. The system keeps assignment and approval records separate from provider output content.

## Governing documents

Use these as the authoritative references for scope, security, and operational boundaries:

- [AGENTS.md](../../AGENTS.md)
- [docs/INTELLIGENCE-ROADMAP.md](../INTELLIGENCE-ROADMAP.md)
- [docs/INTELLIGENCE-WORKFLOW-ARCHITECTURE.md](../INTELLIGENCE-WORKFLOW-ARCHITECTURE.md)
- [docs/PLATFORM-DEVELOPMENT-ROADMAP.md](../PLATFORM-DEVELOPMENT-ROADMAP.md)
- [docs/INTELLIGENCE-ARCHITECTURE.md](../INTELLIGENCE-ARCHITECTURE.md)
- [docs/DECISIONS.md](../DECISIONS.md)
- [Issue #124](https://github.com/FLI-Golf/FliHub-3/issues/124)

## Alignment with repository rules

This directory does not replace the repository’s established rules for:

- protected intelligence boundaries,
- offline default behavior,
- server-side authorization,
- issue and milestone governance,
- manual approval and merge controls,
- evidence-driven execution.

Executive Studio should extend those boundaries, not contradict them.

## Related documents

- [ROADMAP.md](./ROADMAP.md)
- [WORKFLOW.md](./WORKFLOW.md)
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DECISIONS.md](./DECISIONS.md)

## Status and next review gate

The Executive Studio documentation records the accepted Phase 3A worktree foundation and the owner-approved Phase 3A.1 design direction alongside future capability work. Neither the application foundation nor Phase 3A.1 has been deployed.

The current direction is to keep the documentation aligned with the existing repository governance while preparing the roadmap for later controlled implementation under explicit owner approval.
