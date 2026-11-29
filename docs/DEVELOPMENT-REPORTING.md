# Deterministic development reporting

Create new completion reports under `/workspaces/flihub-reports/` as local Markdown files. Use a unique basename per assignment and checkpoint, with an explicit revision suffix for corrections. Create the file exclusively and retain earlier versions, including historical reports that predate these commands. Keep new reports private (mode `0600`). Keep raw reports and confidential evidence off GitHub. Publish only separately authorized, sanitized summaries.

## Completion report structure

Start with `# FliHub development completion report` and `Report format version: 1`. Include the following sections in order. Mark unavailable evidence and inapplicable requirements explicitly.

1. **Assignment and scope** — assignment or milestone identifier, branch, starting and ending Git checkpoints, and scope exclusions. Identify any working tree changes beyond the ending commit.
2. **Completed work and changed files** — summarize what was implemented and inventory changed paths.
3. **Verification** — map acceptance criteria to commands, exit codes and evidence, identifying who observed the results and in which environment.
4. **Security outcomes and limitations** — state verified boundaries, deviations, blockers and incomplete work.
5. **Git status** — record the final working tree status, synchronization evidence and applicable PR or CI status.
6. **Completion and acceptance** — state implementation status, independent evidence review status, formal owner acceptance status and the next authorized checkpoint.

The workflow hashes exact bytes. Record generation when writing the report. Capture validation, integrity recording and observed editor delivery in the command transcript and in the handoff after finalization. Keep the finalized report bytes intact.

## Commands

All commands use top-level, case-sensitive `.md` or `.txt` names with ASCII letters, digits, dots, underscores and hyphens, starting with a letter or digit. Files must be regular operator-owned files with one link. Finalization accepts nonblank UTF-8 text up to 1 MiB. The recommended structure applies to new reports. Historical text can be finalized as written. An integrity record tracks exact bytes and local UTC finalization time. Independently check assignment identity, checkpoints, evidence provenance and completion criteria during review.

| Command                                          | Behavior                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev:report:finalize -- <name> [--open]` | Validates a saved file, publishes a SHA-256 record in the private `.integrity/` subdirectory without replacing any existing record, and verifies the current bytes. An identical retry succeeds and retains its original finalization time. A modified report fails and retains the original digest. Save corrections under a new name. |
| `npm run dev:report:latest [-- --open]`          | Prints the absolute path of the newest finalized report after verifying it. Uses recorded UTC time descending, breaking ties by basename descending in ASCII order. Fails if the selected report is missing or fails verification.                                                                                                      |
| `npm run dev:report:list`                        | Lists paths by basename in ascending ASCII order, including historical files and records whose files are missing. Labels entries `recorded` or `unrecorded` based on record presence. An empty store yields no rows. Use `npm run --silent dev:report:list` for only the rows.                                                          |
| `npm run dev:report:verify -- <name>`            | Compares the current file's SHA-256 with its recorded digest and prints the path and matching digest on success. A missing record, missing file or mismatch fails.                                                                                                                                                                      |

Exit codes are `0` for success, `1` for a report, integrity, or filesystem error (including an empty input to finalize or no finalized report for latest), `2` for invalid arguments, and `3` when an expressly requested editor launch fails after integrity verification. Identical contents under different basenames are separate reports. Listing is an inventory operation. If a report exceeds the read limit or fails file safety checks, verification fails before comparing digests.

Use `--open` to attempt the Codespace `code` launcher. Exit `0` from the launcher establishes only the launcher result. A launcher error, signal, timeout or nonzero exit leaves the verified report and integrity record usable. Finalize prints a copy-ready `code -- 'absolute-path'` command for regular Codespace Bash even when editor delivery fails. Latest prints that fallback when opening is requested. The report directory should be managed by a trusted local operator. Local integrity records detect changes against the saved digest and provide no independent attestation against an operator replacing both files.

Fixture tests set `FLIHUB_REPORT_FIXTURE_ROOT` to an existing private directory created with `mkdtemp` under `/tmp/flihub-report-fixtures-*`. Run them with `node --test tests/development-report-cli.test.mjs`.

## Completion reply

Start with a clickable Markdown link to the exact report's absolute Codespace path. Immediately follow it with a brief summary of the outcome, verification checks, commit and formal acceptance status. State the observed editor launcher result and give one copy-ready `code -- 'absolute-path'` command for regular Codespace Bash.

Keep detailed checks and limitations in the report and the recorded SHA-256 in its integrity record. Put any digest or read-only verification command after the summary so the report remains easy to find.

## Implementation completion and owner acceptance

Record implementation completion against the actual checkpoint after running applicable checks. Record independent verification separately. Formal acceptance requires the owner's explicit decision for the reviewed scope and exact checkpoint. Successful finalization and editor delivery establish local artifact outcomes only. Keep integrated enforcement of assignment identity, evidence and acceptance gates in ADM-6F. Preserve all existing independent and live qualification gates.

For an exported and imported assignment, use option **10 Assess completion evidence** in `npm run jev:develop`. The console checks the exact assignment and report digests, retained import, Git checkpoint ancestry, declared scope and reported file inventory. A failed check or declared incomplete work keeps completion pending. When those checks pass, a trusted operator can record independently observed passing results that cover the displayed assignment requirements and provide a privacy-safe evidence reference. Use the separate verification confirmation to bind that attestation to the exact assessment.

Record owner acceptance only after receiving the owner's explicit decision for the same assignment and ending checkpoint. The completion confirmation binds the checkpoint, owner decision reference and independent evidence digest. The final review confirmation rechecks the inputs before saving the private, append-only assessment. Missing evidence or missing or mismatched owner confirmation leaves completion pending. The terminal records human attestations. It does not authenticate the owner separately or execute reported commands. Hosted enforcement remains separately gated.
