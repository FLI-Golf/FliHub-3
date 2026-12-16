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
not qualify. The deployed navigation exposes only the guide. The development
editor and Jev remain gated separately. Development previews use
`FLIHUB_STUDIO_MEDIA_DIR` on the server outside the checkout.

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
