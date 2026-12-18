# Private Start here media

The guide lives at `/development/planning/start-here`. Its two players request
`tour.mp4`, `tour.vtt`, `voice.mp4` and `voice.vtt` below the same route.
The page loads `tour.txt` and `voice.txt` server-side for the expandable transcripts.
Both recordings already contain visible captions.

## Release configuration

The server needs a private HTTPS directory containing those six filenames.
Use the approved revised Studio tour and the continuous season-purse conversation.
The SHA-256 values in `src/lib/server/planning/guide.ts` identify the reviewed bytes.
Do not put recordings under static, commit them, use public object URLs or embed
secrets in URLs. Verify the origin denies anonymous reads.

Set these server runtime variables only in the intended environment.

| Variable                    | Purpose                                                                     |
| --------------------------- | --------------------------------------------------------------------------- |
| `FLIHUB_PLANNING_ENABLED`   | Set to `true` to enable the planning gate.                                  |
| `FLIHUB_EXECUTIVE_MODE`     | Set to `roles`. The deployed guide never accepts the development allowlist. |
| `FLIHUB_STUDIO_MEDIA_URL`   | Private HTTPS directory URL without credentials, query or fragment.         |
| `FLIHUB_STUDIO_MEDIA_TOKEN` | Read-only bearer token for that directory from the server secret store.     |

The application fetches a complete object (up to 4 MiB) per request before
returning the requested bytes. The origin must return HTTP 200 without redirecting.
Each page, video and caption request checks the current verified session and
Executive Leadership or Technology Leadership grant. Manager rights alone do
not qualify. The guide remains available independently of Studio activation.
The editor and Jev remain gated separately. Development previews use
`FLIHUB_STUDIO_MEDIA_DIR` on the server outside the checkout.

## Proposed isolated Studio preview

Status: local implementation only; hosted deployment and database activation
require separate owner approval. Do not register the staged planning migrations
or hooks in the production PocketBase directories.

The app requires a verified Executive Leadership or Technology Leadership grant,
`FLIHUB_STUDIO_HOSTED_ENABLED=true`, `FLIHUB_PLANNING_ENABLED=true`,
`FLIHUB_EXECUTIVE_MODE=roles`, `FLIHUB_PLANNING_STORAGE=pocketbase` and
`FLIHUB_PLANNING_JEV_MODE=offline`. Its server also requires Netlify's
request-provided `platform.context.deploy.context` to be `deploy-preview` and
`published` to be `false`. Missing or unknown values fail closed. Local
development continues to use its existing gate. The production guide is not
itself enabled or disabled by the new Studio flag.

Netlify documents [`CONTEXT` as a build variable](https://docs.netlify.com/build/configure-builds/environment-variables/#build-metadata),
not a [serverless runtime variable](https://docs.netlify.com/build/functions/environment-variables/#netlify-read-only-variables).
The app instead uses the [function's trusted deploy context and published status](https://docs.netlify.com/build/functions/api/#deploy)
passed through [SvelteKit's Netlify adapter](https://svelte.dev/docs/kit/adapter-netlify#Netlify-alternatives-to-SvelteKit-functionality-Netlify-Functions).
This must be verified on the actual isolated preview before activation; no
request header or user-defined environment variable substitutes for that context.

After separate authorization, the activation operator must:

1. Identify a dedicated Netlify preview and a separate Railway PocketBase
   service with a persistent volume, no production data, and no connection to
   shared port 8090. Verify service identity, backups and rollback ownership.
2. Independently review and rehearse both staged planning migrations and hooks
   on disposable PocketBase and mail capture infrastructure. Verify migration
   ledger ordering, locked collection rules, role enforcement, transaction
   failures, offline Jev, persistence across restarts and safe rollback. The
   same-prefix platform migration must remain distinct in the ledger.
3. Only on the isolated PocketBase instance, install the reviewed staged files
   with explicit migration approvals. Set `FLIHUB_PLANNING_HOSTED_PREVIEW=true`,
   `FLIHUB_PLANNING_ENABLED=true`, `FLIHUB_PLANNING_STORAGE=pocketbase`,
   `FLIHUB_EXECUTIVE_MODE=roles`, and `FLIHUB_PLANNING_JEV_MODE=offline`.
   Do not set `FLIHUB_PLANNING_DEVELOPMENT=true`; the preview hook rejects it.
   PocketBase cannot verify Netlify's context: service isolation and ensuring
   these staged files and settings never reach production are mandatory.
4. Configure the app variables and protected media only for the isolated
   preview. Keep the hosted activation flag absent in production. Redeploy
   the preview for Netlify runtime variable changes to take effect.
5. Before granting access, verify the actual request context and exercise
   synthetic authorized, manager-only and signed-out accounts, direct reads
   and mutations, restarts, all six pinned media hashes, bearer-token denial,
   playback and seeking. Confirm production and published deploys remain
   disabled. Do not use real accounts or production records for these checks.

Rollback: disable the app flag and redeploy the preview, verify direct Studio
requests and navigation are denied, and preserve the isolated volume and
records. Schema rollback requires a separate reviewed decision; the staged
down migrations refuse to remove nonempty planning history.

## Release verification

- Confirm the deployment target can read all six approved objects privately.
  Check that the origin refuses anonymous requests and the app rejects missing
  or mismatched media. A local fixture does not verify this configuration.
- Test the built app with a disposable database. Verify both players, captions,
  transcripts, seeking and direct range requests. Check direct access as a
  signed-out visitor, a manager without Studio roles and an ordinary account.
- Verify the forward audit migration on a cold disposable copy with the original
  migration recorded. Compare grants and history before and after, repeat
  migration, then exercise bootstrap, grant, revoke and missing accounts.
  Do not rewrite the migration ledger. The simulated legacy fixture in
  `tests/executive-planning-migration.test.mjs` covers missing select options
  and creation timestamps. It does not establish provenance of an earlier build.
- Before any role cutover verify the intended executive accounts and saved
  discussion history. Keep production activation and deployment separate.

## Migration provenance

The available persistent shared PocketBase migration ledger was inspected
read-only and contains no Executive Access migration entry. No migration was
run against the shared service. The migration test uses disposable storage for
both fresh creation and a synthetic previously-recorded schema; its passing
legacy-upgrade case is not evidence that a deployed database has the older
schema. This supports test-only use in the available environment. If the
deployment target is a different database, inspect that target's ledger before
upgrade rather than assuming it matches the shared instance.

The six reviewed media objects are present outside Git and match the pinned
SHA-256 values. The deployed private origin and its server-side read token are
not configured in this workspace, so the production media release check remains
open.
