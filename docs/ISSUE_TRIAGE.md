# Read-only GitHub issue triage

The issue-triage module ranks normalized issue metadata and suggests similar open issues. The live adapter reuses the existing checked-in repository allowlist and the existing fixed GET-only GitHub CLI transport. No new credential, scope, dependency, repository, server or service is added.

## Commands

- `brightdesk-dev issues` lists open issue metadata across the approved portfolio.
- `brightdesk-dev issues --rank` produces a deterministic human-attention priority list.
- `brightdesk-dev issues --duplicates` returns potential duplicate pairs for human review.
- Add `--json` to any mode for structured local output.

The GitHub Issues REST endpoint also returns pull requests. The adapter filters those entries out before ranking or duplicate comparisons. It paginates the raw endpoint response correctly, uses the existing rate-limit handling, and reports inaccessible repositories as incomplete rather than as empty.

## Ranking

`rankGitHubIssues(issues, { now })` orders open issues using explicit priority/security labels, bug labels, age and discussion volume. Closed issues remain deferred. The score is a human-attention aid, not an SLA, a security determination, or an automated action.

## Duplicate suggestions

`findPotentialDuplicateIssues(issues, { threshold })` compares normalized title-token sets using Jaccard similarity. It defaults to 0.8 and requires at least three meaningful tokens. Only open issues are considered. Results are suggestions for human review; title similarity cannot establish that two issues have the same scope or resolution.

## Evidence and safety boundaries

- The adapter reads issue number, title, canonical URL, state, timestamps, labels and comment count only.
- It does not read issue bodies, comment bodies, attachments, review content or source diffs.
- It accepts only GET requests to the exact allowlisted `/repos/conz20/<repository>/issues` endpoint using the same fixed pagination query as the PR queue.
- Pull requests returned by the Issues endpoint are excluded using GitHub's `pull_request` field.
- Missing evidence, rate limits and inaccessible repositories remain visible and incomplete.
- No GitHub writes, model calls, comments, labels, closures, assignments, merges or releases occur.
- Duplicate suggestions are never automatically acted upon.
- Do not send private issue bodies, comments, diffs or customer content to external model providers.
- Issue titles are displayed only in the operator's local CLI report; issue bodies and comments are neither persisted nor forwarded to a model.
- The module is independent of the existing pull-request evaluator; PR readiness and merge authority remain unchanged.

## Follow-on integration

Brightdesk-AI's existing read-and-propose development worker is the intended consumer for selected engineering tasks after this interface and its tests are reviewed. The worker must continue to use its existing private-data/local-Qwen policy, bounded source-file allowlists, no-execution/no-write behaviour and owner-approval gate. The issue queue does not itself create tasks, branches or pull requests.
