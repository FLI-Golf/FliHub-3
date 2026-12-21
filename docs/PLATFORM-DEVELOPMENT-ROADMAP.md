# FliHub — Platform Development Roadmap

Date: November 26, 2026.

Status: Owner-directed development planning.

## December 21, 2026 coordination update

[Project #21 and issue #140](INTELLIGENCE-ROADMAP.md#intelligence-foundation--december-21-2026) track shared knowledge under #124. Local contracts at `d4f481e` passed five independent focused tests. Formal Jev completion is pending and production is unapproved. Keep the existing JAI-5F priority and charity, engineering and provider gates intact.

Reuse scoped knowledge and [Executive Studio components](executive-studio/ROADMAP.md#technology-studio-dependencies) for a future branded Organization Studio only after separate authorization, tenant isolation tests and branding decisions. Organization roles must never inherit executive or platform grants. Keep activity permissions distinct. Branding, platform administration and catalog expansion remain deferred.

## Purpose

Maintain a central inventory of FliHub development tracks,
future capabilities, dependencies and architectural priorities.

This roadmap coordinates existing development roadmaps.
It does not replace their requirements or authorize
implementation, activation, spending, merge or deployment.

## Platform vision

FliHub is a configurable platform for organizations,
sports, competitions, events, fundraising, sponsorships
and related operational workflows.

The platform should support different activity types
through reusable capabilities rather than treating
one sport as the universal application model.

Preserve existing working functionality while expanding
the platform incrementally.

## Governing intelligence principles

**FliAgent assists users. Jev supports development.**

**FliHub owns verified facts, rules, authorization and execution.**

Structured workflows remain the primary interaction model.

Optional contextual intelligence should improve decisions,
explanations, preparation and recommendations without
replacing deterministic business rules.

See [Embedded Intelligence Workflow Architecture](INTELLIGENCE-WORKFLOW-ARCHITECTURE.md).

## Development tracks

| Track                              | Current direction                                       |
| ---------------------------------- | ------------------------------------------------------- |
| Application intelligence           | Continue JAI-5F through JAI-5H                          |
| Engineering intelligence           | Preserve outstanding AI-1F qualification gates          |
| Intelligent Activity Configuration | Architecture documented. Implementation deferred.       |
| Platform Administration            | Architecture documented. Implementation deferred.       |
| Branding and media                 | Requirements captured; implementation deferred          |
| Activity catalog                   | Requirements captured; implementation deferred          |
| Charity events                     | Preserve CE-3D and subsequent deferred requirements     |
| Sponsorships and funding           | Preserve existing functionality and roadmap             |
| Competition and scoring            | Expand through approved activity implementations        |
| Fantasy competitions               | Preserve existing functionality and future requirements |
| Production readiness               | Complete applicable security and acceptance gates       |

These descriptions are planning summaries, not independent
verification of every development track.

Individual roadmaps remain authoritative for detailed
implementation and acceptance status.

## Current development priority

Continue application intelligence on
`feature/application-intelligence`.

JAI-5D exact operation review and JAI-5E protected synthetic execution completed local acceptance. The next implementation priority is **JAI-5F — Results, history, audit and visual polish**, followed by:

- JAI-5G: Integrated browser and security acceptance.
- JAI-5H: Protected workspace closeout.

Preserve this sequence while documenting deferred platform initiatives.

The current protected workspace remains offline,
synthetic-only and development-restricted.

## Platform branding initiative

Establish a reusable branding and media capability
for appropriate FliHub entities.

Distinguish brand identity, media assets, inheritance,
sponsor placements and public presentation.

Support contextual intelligence assistance where useful,
while retaining deterministic configuration and permissions.

See [Branding Roadmap](BRANDING-ROADMAP.md).

Proposed implementation branch:

`feature/branding-foundation`

Branch creation and implementation remain deferred.

## Activity catalog initiative

Expand and validate the activity catalog, competition
formats, competitor types, scoring methods and
capability compatibility rules.

Owner observations include:

- Soccer is missing from the activity selection.
- Bowling may lack appropriate team competition choices.

These observations require source inspection before
implementation. They are not yet verified catalog defects.

See [Activity Catalog Roadmap](ACTIVITY-CATALOG-ROADMAP.md).

Proposed implementation branch:

`feature/activity-catalog`

Branch creation and implementation remain deferred.

## Platform Administration initiative

Plan separately authorized platform oversight with distinct platform,
organization and activity scopes. Organization membership and activity
permissions continue to use their existing boundaries. Platform roles describe
responsibility and server-enforced capabilities determine authorized actions.

Platform Administration remains deferred. Capture its requirements without
changing the active application intelligence priorities or existing acceptance
gates. See [Platform Administration Roadmap](PLATFORM-ADMINISTRATION-ROADMAP.md).

## Intelligent Activity Configuration initiative

Plan activity-specific templates, structured guided requirements, deterministic
capability eligibility and an adaptive event wizard. Initial architecture
focuses on the established FLI disc golf format and charity run/walk under
existing gates. Ticketing, activity catalog expansion and Intelligent
Organization Configuration remain separate future work. This deferred
initiative preserves the JAI-5F priority. See [Intelligent Activity Configuration](INTELLIGENT-ACTIVITY-CONFIGURATION-ROADMAP.md).

## Assisted Development initiative

The proposed Assisted Development Mode supports human-directed engineering
with an offline Development Assignment Builder, reviewed export and evidence
review. Automated engineering remains governed by the existing AI-1F
qualification. Both the assisted implementation and any authenticated
dispatch require separate authorization.

Preserve JAI-5F through JAI-5H as the current implementation sequence and
retain all existing deferred platform initiatives. This proposal establishes
no new relative implementation priority.
See [Engineering operating modes](INTELLIGENCE-ARCHITECTURE.md#engineering-operating-modes)
and [proposed assisted development milestones](INTELLIGENCE-ROADMAP.md#proposed-assisted-development-milestones).

## Shared platform dependencies

Future capabilities should reuse appropriate foundations:

- Organization and tenant authorization.
- Registered activity and capability definitions.
- Deterministic configuration compatibility.
- Structured guided workflows.
- Optional contextual intelligence.
- Validated recommendations and manual fallback.
- Appropriate exact review and confirmation.
- Transactional domain operations.
- Independent verification and audit.
- Accessible registered presentation components.

Reuse must respect the actual requirements of each domain.

The existing synthetic operation engine is not a
persistent application execution engine.

## Future development priority review

After JAI-5H, review:

1. Branding architecture and media requirements.
2. Activity catalog completeness and compatibility.
3. Candidate embedded intelligence pilots.
4. Existing activity implementation dependencies.
5. Outstanding charity and engineering gates.
6. Production readiness and security requirements.

Select the next implementation track using actual
requirements, source inspection and owner approval.

Do not permanently establish the relative implementation
order of branding and activity expansion at this checkpoint.

An embedded intelligence pilot may require its underlying
domain capability to be implemented and accepted first.

## Development discipline

Capture newly identified requirements without
automatically interrupting active implementation.

Use dedicated feature branches for substantial initiatives.

Before implementation:

- Inspect existing source and data contracts.
- Identify reusable functionality.
- Document requirements and unresolved decisions.
- Establish implementation and acceptance checkpoints.
- Obtain applicable authorization.

Do not represent catalog entries, planned features
or architectural proposals as operational functionality.

## Existing roadmap references

- [Application Intelligence](APPLICATION-INTELLIGENCE-ROADMAP.md)
- [Protected Intelligence Workspace](APPLICATION-INTELLIGENCE-WORKSPACE.md)
- [Embedded Intelligence Architecture](INTELLIGENCE-WORKFLOW-ARCHITECTURE.md)
- [Intelligence Roadmap](INTELLIGENCE-ROADMAP.md)
- [Intelligence Architecture](INTELLIGENCE-ARCHITECTURE.md)
- [Charity Events](CHARITY-EVENT-ROADMAP.md)
- [Funding](FUNDING-ROADMAP.md)
- [Application Capability Catalog](APPLICATION-CAPABILITY-CATALOG.md)
- [Design Patterns](FLIHUB-DESIGN-PATTERNS.md)
- [Platform Administration](PLATFORM-ADMINISTRATION-ROADMAP.md)
- [Intelligent Activity Configuration](INTELLIGENT-ACTIVITY-CONFIGURATION-ROADMAP.md)
- [Branding](BRANDING-ROADMAP.md)
- [Activity Catalog](ACTIVITY-CATALOG-ROADMAP.md)

## Preserved boundaries

No existing acceptance requirements are waived.

AI-1F, AI-2, CE-3D and subsequent charity requirements
remain governed by their existing roadmaps.

No new provider disclosure, paid requests, persistent
operations, engineering dispatch, merge or deployment
are authorized by this planning document.
