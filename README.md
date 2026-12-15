# FliHub-3

FliHub is a multi-tenant platform for managing sports organizations, leagues, events, fantasy competitions, sponsorships and charity events.

## Platform

- Organization management, membership and role-based permissions.
- Leagues, seasons, teams, athletes and event scheduling.
- Mobile scorekeeping, official results, standings and public pages.
- Fantasy leagues, live drafts and competition results.
- Sponsorship quotes, agreements, payments and funding conditions.
- Expenses, reimbursements and receipt management.
- Charity organization and participant management (in development).

## Technology

| Layer                   | Technology                  |
| ----------------------- | --------------------------- |
| Frontend                | SvelteKit, TypeScript       |
| UI                      | Tailwind CSS, shadcn-svelte |
| Backend and database    | PocketBase                  |
| Development email       | Mailpit                     |
| Intelligence            | Jev by TypeSafe AI          |
| AI engineering          | OpenAI Codex                |
| Development environment | GitHub Codespaces           |

## Getting started

Use Node.js 24 and compatible PocketBase and Mailpit binaries in `pocketbase/`. Configure the local environment using `.env.example` as a reference.

```bash
cd /workspaces/FliHub-3-dev-startup
npm ci
npm run dev:all
```

### Startup profiles

Run all service commands from `/workspaces/FliHub-3-dev-startup` (`feature/dev-startup-profiles`), the authoritative startup checkout. Older managers in other worktrees may use separate locks and ownership records or stop shared PocketBase while another frontend still needs it. Each named profile uses its designated worktree and requires the matching, checked-out branch.

```bash
npm run dev:all -- --profile landing
npm run dev:all -- --profile admin
npm run dev:all -- --profile both
```

| Command                                         | Purpose                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `npm run dev:all`                               | Start or reuse legacy Vite dev on `5173`, shared PocketBase and Mailpit    |
| `npm run dev:all -- --profile landing`          | Start or reuse the Landing Studio Vite preview on `4174`                   |
| `npm run dev:all -- --profile admin`            | Start or reuse the Admin client Vite development server on `5174`          |
| `npm run dev:all -- --profile executive-studio` | Start or reuse the Executive Studio Vite dev server on `5174`              |
| `npm run dev:all -- --profile both`             | Start or reuse Landing and Admin together with one shared PocketBase       |
| `npm run dev:status -- --profile both`          | Show readiness, worktree and branch checks, ownership and Codespaces URLs  |
| `npm run dev:refresh -- --profile landing`      | Build and refresh only Landing Studio on `4174`                            |
| `npm run dev:verify -- --profile both`          | Require verified listeners, configuration and persistent database identity |
| `npm run dev:stop -- --profile both`            | Stop managed frontends and retain shared PocketBase                        |
| `npm run dev:restart -- --profile both`         | Restart managed frontends with the existing shared PocketBase              |
| `npm run jev:develop`                           | Open the development director                                              |

| Profile          | Codespace worktree                            | Required branch                         |
| ---------------- | --------------------------------------------- | --------------------------------------- |
| Landing          | `/workspaces/FliHub-3-97-landing-page`        | `feature/97-customer-landing-page`      |
| Admin            | `/workspaces/FliHub-3-admin-organizations`    | `feature/admin-organizations`           |
| Executive Studio | `/workspaces/FliHub-3-124-executive-planning` | `feature/124-executive-planning-studio` |

Startup and status show each frontend’s checked-out branch and short SHA. Compared with the local `origin/main`, **current** means identical commits, **behind** means only main has newer commits, **ahead** means only the frontend has additional commits, and **diverged** means both have unique commits. **Unknown** means Git could not compare them. No fetch runs. The comparison is informational and never blocks startup. Branch and preview checks still apply.

Landing requires a current SvelteKit build in that worktree. Use the explicit refresh command below after changing its source, static assets or build configuration. The manager checks the preview artifacts in `.svelte-kit/output` on startup and verification. `both` checks both worktrees. `--worktree PATH` optionally asserts a designated worktree for the selected profile.

All profiles use PocketBase on `8090` with `/workspaces/FliHub-3/pocketbase/pb_data/data.db`. The manager sets `POCKETBASE_URL=http://127.0.0.1:8090` for frontend processes. Only Executive Studio reads the operator-approved authorization from `~/.flihub-dev-guardrail/executive-studio.env`; that file is outside the Git repository, is operator-owned with mode `0600`, and is configured locally by the operator. It may contain `POCKETBASE_URL=http://127.0.0.1:8090`, `FLIHUB_PLANNING_DEVELOPMENT=true`, `FLIHUB_PLANNING_ENABLED=true`, `FLIHUB_PLANNING_IDS=<account-id-1>,<account-id-2>`, `FLIHUB_PLANNING_STORAGE=pocketbase`, and `FLIHUB_PLANNING_JEV_MODE=offline`. The manager does not hardcode or write account IDs, and other profiles do not load or receive these authorization values. If the file is missing, malformed, empty, insecure or conflicts with inherited values, Executive Studio startup fails closed with clear operator guidance rather than silently widening authorization. A verified external service can be reused and remains under the operator’s control. Records from earlier versions without a verified manager launch are treated as external. Named stops and restarts retain PocketBase. Legacy stop and restart also retain it while any frontend is listening. Startup is manual and independent of intelligence workflows.

Mailpit uses `8025` for its web UI and `1025` for SMTP. Add `--mailpit` to opt in for a named profile, or `--no-mailpit` to skip it for the legacy stack. Named profile summaries show URLs for ready services when Codespaces forwarding variables are available. The default status command continues to return JSON.

### Refresh Landing Studio

From the authoritative startup checkout, run `npm run dev:refresh -- --profile landing` when the Landing source or routes have changed. This is an explicit build and preview replacement. A browser reload alone cannot update the route table of an old Vite preview. Use `npm run dev:status -- --profile landing` for inspection.

Only the explicit Landing profile is accepted, with an optional `--worktree PATH` assertion. The shared service lock covers the entire operation. The manager checks the designated branch and worktree and requires either a free port or a verified manager-owned preview. For an external or uncertain listener, ask its operator to reconcile ownership before retrying. Refresh never adopts or stops an external process.

The manager runs `npm run build` on a private copy of the Landing build inputs under `.svelte-kit`, using the installed dependencies and local PocketBase URL. Check that the checkout and build scripts are trusted before running. A failed build, missing or stale output, or changed inputs aborts before shutdown. The previous preview and its output remain in place, even if status flags the old output as stale. Correct the build or inputs before retrying.

After validation the manager replaces only Landing on `4174`. It checks process identity, ownership, configuration, freshness and HTTP readiness before printing the local URL and, when available, a standalone Codespaces URL. If activation fails after shutdown, the command fails and reports the previous output location when available. Inspect status and the Landing log and reconcile interrupted operations before retrying. Do not assume a failed activation is serving traffic. Refresh does not start, stop or verify Admin, Mailpit or shared PocketBase.

### Development director

The development director also offers an offline isolated source exercise when the Linux Bubblewrap preflight passes. Use option 6 in `npm run jev:develop`. For its limits, authorization and review export, see the [intelligence architecture](docs/INTELLIGENCE-ARCHITECTURE.md#isolated-source-engineering-and-review).

## AI-directed development

FliHub is developing a reusable intelligence architecture that combines human direction, structured AI decisions and automated engineering.

```mermaid
flowchart TD
    A[Product Owner] --> B[ChatGPT: Planning and Architecture]
    B --> C[Jev: Development Director]
    C <--> D[Orchestration and Guardrails]
    D <--> E[Codex: Software Engineering]
    E --> F[Independent Verification]
    F --> D
```

Jev selects authorized development actions, Codex performs engineering tasks, and deterministic controls enforce permissions, scope, budgets and acceptance criteria. Humans retain final authority.

**Current status:** The repository owner accepted the offline FliHub tee-time pilot through option 7 in `npm run jev:develop`, including isolated verification and review-only patch export. The earlier live Jev exercise used Codex CLI against a synthetic endpoint. Authenticated Codex engineering and final AI-1F acceptance remain pending. The director defaults to offline operation. Live Jev use requires explicit authorization and a private `TYPESAFE_API_KEY`.

## Verification

```bash
npm run check
npm run lint
node --test --test-isolation=none tests/*.test.mjs
npm run test:integration
npm run build
```

## Documentation

- [Development instructions](AGENTS.md)
- [Intelligence roadmap](docs/INTELLIGENCE-ROADMAP.md)
- [Intelligence architecture](docs/INTELLIGENCE-ARCHITECTURE.md)
- [Intelligence provider notes](docs/INTELLIGENCE-PROVIDER-EVALUATION.md)
- [Charity event roadmap](docs/CHARITY-EVENT-ROADMAP.md)
- [Funding roadmap](docs/FUNDING-ROADMAP.md)

## Development principles

Security by design. Tenant isolation. Human authorization. Independent verification. Documented decisions. Incremental delivery.

For the proposed real-project pilot and pending authenticated dispatch requirements, see the [AI-1F authenticated engineering checkpoint](docs/INTELLIGENCE-ARCHITECTURE.md#ai-1f-authenticated-engineering-checkpoint).
