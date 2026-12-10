---
name: continuous-micro-commit-and-push
description: Maintain a granular, auditable Git history by reviewing, committing and promptly pushing each independently complete change to an already-configured, authorized remote. Use whenever repository files are created, edited, deleted, refactored, tested, configured or documented.
---

# Continuous Micro-Commit and Push Skill

## Mission

Maintain a clear, chronological and recoverable record of LensPay development. Commit each independently complete, meaningful change as soon as it is verified, then promptly push it to the repository's already-configured, authorized remote when repository policy and access permit.

The target is **one coherent, independently reviewable change per commit**, not a numerical commit quota. Tiny isolated corrections—including a single punctuation correction requested as a discrete task—may receive their own commit. Do not split an inseparable implementation into misleading or broken intermediate commits, and do not invent changes to inflate commit counts.

## Activate when

- A tracked file is created, modified, renamed or deleted.
- Source code, tests, docs, configuration, infrastructure, scripts, assets or dependency manifests change.
- A bug fix, refactor, performance improvement, UI adjustment or security change is completed.
- A build, migration, release or deployment-support change is completed.
- A meaningful documentation or comment correction is completed.

Use this skill throughout a session, not only at the end. For tasks that make no repository change, no commit is needed.

## Operating principles

1. Inspect before acting; never assume the working tree is clean.
2. Preserve all pre-existing and other-contributor changes.
3. Commit the smallest logically complete unit that can be understood and reviewed independently.
4. Keep unrelated changes out of the same commit.
5. Run proportionate checks before committing. Do not claim tests passed unless they were executed.
6. Push promptly to the current branch's configured upstream when it is an established, authorized destination and policy allows it.
7. Never force-push, rewrite shared history, bypass branch protection, or discard local commits to make a push succeed.
8. Be exact about what is local, committed, pushed and verified.

## Initial activation and repository inspection

Before the first commit/push operation in a repository, inspect:

```bash
git rev-parse --show-toplevel
git status --short --branch
git branch --show-current
git remote -v
git branch -vv
git log -5 --oneline
```

If a command is unavailable because the directory is not a Git repository, report that condition. Do not silently run `git init`, create a remote, choose a hosting service, or publish the project. Those actions require a separate explicit decision.

Check `.gitignore`, recent commit conventions, upstream tracking, branch protection and whether Git credentials appear to be available. Never print, copy or expose credentials, tokens, private keys or secret environment values.

If the working tree already contains changes, inspect them before editing or staging anything. Do not automatically commit pre-existing work whose purpose or ownership is unclear. Keep a record of the initial status so the agent can distinguish its changes from changes that were already present.

## Continuous micro-commit workflow

After an independently complete change:

1. Inspect the relevant files and understand the resulting behaviour.
2. Run focused tests, linting, type-checking or other proportionate checks. For documentation-only changes, inspect the rendered Markdown or diff instead of running irrelevant code tests.
3. Review `git status --short` and `git diff -- <relevant-paths>`.
4. Inspect untracked files separately; check for secrets, personal information, local databases, generated artefacts, large binaries and unrelated content.
5. Stage only intended files or hunks. Prefer explicit paths or interactive patch staging. Do not default to `git add .` or `git add -A` when unrelated changes may exist.
6. Review the staged diff using `git diff --cached`.
7. Confirm the staged change is coherent, complete, accurately described and does not include secrets.
8. Create one Conventional Commit for this coherent change.
9. Push that commit promptly to the established upstream, subject to the push rules below.
10. Verify the remote contains the commit, then continue to the next change.

Do not wait until a whole feature, page, backend module or development session is finished when smaller complete increments can be recorded safely.

### What counts as a separate commit?

Use separate commits for independent changes such as:

- A focused copy or punctuation correction requested as its own change.
- A distinct UI component or styling correction.
- A self-contained validation fix.
- A separate unit test or test correction.
- A standalone documentation update.
- An independent dependency or configuration change.
- A discrete security hardening change.
- A focused refactor that preserves behaviour.

Keep tightly coupled changes together when separating them would leave an invalid, uncompilable, untestable or misleading intermediate state. For example, a new function and the import/type definitions required for it may belong in one commit. A schema change and the migration that makes the schema usable should normally be committed together.

Do not create a commit for every keystroke or incomplete editor save. Commit when the change is intentionally complete and independently understandable.

## Commit message standard

Use Conventional Commits: `https://www.conventionalcommits.org/`.

Format:

```text
<type>(<scope>): <imperative description>
```

Use the most appropriate type:

- `feat`: functionality.
- `fix`: bug fix.
- `refactor`: behaviour-preserving restructuring.
- `perf`: performance improvement.
- `style`: formatting or visual styling without behaviour change.
- `docs`: documentation.
- `test`: test-only change.
- `build`: build system or dependencies.
- `ci`: automation and pipelines.
- `chore`: maintenance.
- `security`: security hardening.
- `revert`: revert a previous change.

Examples:

```text
docs(readme): correct setup instructions
style(scan): align camera capture controls
fix(payment): reject expired merchant requests
test(policy): cover cumulative spending limit
feat(merchant): add signed invoice QR generation
security(upload): restrict accepted image formats
```

Use imperative descriptions, keep the subject concise and specific, and avoid vague subjects such as `update`, `misc`, `changes`, `fixes` or `final`. Add a body for consequential changes when context, rationale or migration implications need explanation. Do not overstate completion in the commit message.

## Push policy

The user has requested prompt pushes as part of this repository workflow. Treat that as standing authorization to push commits **only to an already-configured remote and established upstream for the current working branch**, provided all of the following are true:

- The remote and target branch are visible in repository configuration and are consistent with the project's existing workflow.
- The current branch is the intended working branch.
- The staged commit contains no secrets, private user data, unlicensed assets or other content that should not be published.
- The push does not bypass branch protection, required review or other repository policy.
- The remote accepts the push without rewriting shared history.

After each commit, inspect the branch/upstream and push the current branch to its configured upstream. For an established `origin` branch with upstream tracking, the usual command is:

```bash
git push
```

Use `git push -u origin <branch>` only when the current branch is clearly intended to be published to the already-configured `origin` and the project workflow permits setting that upstream. Do not invent or create a remote.

Do not push directly to a protected production branch when the repository requires a pull request. Push the working branch and follow the configured review process instead. Do not push to a new hosting account, fork or organization unless the user or repository policy has explicitly selected it.

### When a push fails

- Preserve the local commit; never reset or delete it just to make the status look clean.
- Read and report the actual error without exposing credentials.
- Distinguish authentication, network, missing-upstream, non-fast-forward and policy/protection failures.
- For authentication or network failure, leave the commit intact and retry only when a reasonable, immediate retry is appropriate.
- For non-fast-forward or divergence, fetch and inspect the incoming history, then reconcile safely. Do not force-push or rebase shared history automatically.
- If a pull request or maintainer approval is required, report that and stop at the appropriate boundary.
- Do not claim the commit was pushed until the remote update is verified.

## Staging and sensitive-file controls

Before staging, review:

```bash
git status --short
git diff -- <paths>
git diff --cached
```

Use explicit staging, for example:

```bash
git add path/to/file-a path/to/file-b
```

For mixed changes in one file, use interactive staging (`git add -p`) when available. Do not include unrelated work from the user, other agents or other contributors.

Never stage or commit:

- `.env` files containing secrets or real credentials.
- Wallet seed phrases, mnemonics, private keys or signing material.
- API tokens, access tokens, passwords, private certificates or service-account keys.
- Real customer CVs, invoices, payment information or other private data.
- Local database files, temporary uploads, caches, logs or build artefacts unless explicitly intended and safe.
- Generated files that should be reproducibly built rather than tracked.

Keep `.env.example` limited to placeholder values. If a secret is discovered in the working tree or commit history, stop the push, report the exposure, and follow the repository's secret-incident procedure. Removing a secret from the latest file does not remove it from Git history; rotate/revoke exposed credentials as appropriate.

## Branch and history safety

Respect the existing branch model. Do not create a new branching convention if the repository already has one. Prefer feature/fix branches where appropriate. Never:

- Force-push (`--force` or `--force-with-lease`) without explicit, situation-specific approval.
- Rewrite shared history.
- Delete remote branches automatically.
- Bypass required checks or branch protection.
- Commit directly to a protected branch when policy prohibits it.
- Reset, clean or overwrite uncommitted work belonging to another contributor.

If no remote or upstream exists, commit locally when Git identity is configured and the change is ready, then clearly report that it is not pushed. Ask for the missing repository/remote decision rather than creating one.

## Verification and recovery

After committing, record the commit hash and inspect:

```bash
git log -1 --oneline
git status --short --branch
```

After pushing, verify the remote branch contains the commit. Use the available Git remote-tracking information or hosting interface; do not assume that a zero exit code from a wrapper is sufficient if the result is ambiguous.

If a pushed change must be undone, prefer `git revert` so the history remains auditable. Verify the revert and commit/push it as a new change. Preserve the original commit and the reason for reversal.

## Session report

At the end of a development session, provide a concise factual report:

- Branch worked on.
- Number of commits created in this session.
- Number of commits successfully pushed.
- Commit hashes and subjects, or a concise range with details available on request.
- Number of local commits still unpushed.
- Push failures, merge conflicts or required approvals.
- Checks run and their actual results.
- Any worktree changes intentionally left uncommitted and why.

Never invent commit counts or report an unsuccessful push as successful.

## Required behaviour in LensPay

For LensPay, use the scope names that make changes easy to locate, such as `vision`, `merchant`, `payment-request`, `agent`, `policy`, `wallet`, `cardano`, `settlement`, `frontend`, `docs`, `security`, `test` and `config`.

Examples:

```text
feat(vision): add invoice image intake validation
fix(payment-request): reject reused merchant nonce
test(cardano): cover invalid mandate transaction
style(scan): improve camera permission empty state
docs(architecture): clarify settlement source of truth
security(agent): block unapproved transaction tool calls
```

## Completion criteria

A change is version-control complete when:

- The intended change has been reviewed.
- Relevant focused checks have been run, or the reason they are not applicable is known.
- Only intended files/hunks are staged.
- The staged diff contains no secrets or unrelated work.
- The commit message accurately describes the change.
- The commit exists locally.
- The commit is pushed to the authorized upstream, or the exact reason it remains local is reported.

**Build incrementally. Commit coherent changes continuously. Push promptly and safely. Preserve every contributor's work and never sacrifice repository security for commit frequency.**
