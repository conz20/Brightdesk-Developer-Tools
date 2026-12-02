# Read-only GitHub issue triage

The issue-triage module accepts already-fetched, normalized GitHub issue metadata. It provides deterministic human-attention ranking and candidate duplicate suggestions. It does not fetch from GitHub, write issue metadata, close issues, apply labels, assign people, or make merge decisions.

## Ranking

`rankGitHubIssues(issues, { now })` orders open issues using explicit priority/security labels, bug labels, age and discussion volume. Closed issues remain deferred. The score is a review aid, not an SLA, severity finding or automated action.

## Duplicate suggestions

`findPotentialDuplicateIssues(issues, { threshold })` compares normalized title-token sets using Jaccard similarity. It defaults to 0.8 and requires at least three meaningful tokens. Only open issues are considered. Results are suggestions for human review; title similarity cannot establish that two issues have the same scope or resolution.

## Evidence and safety boundaries

- Input must be normalized metadata with canonical GitHub issue URLs and valid timestamps.
- Missing evidence must not be converted into a successful or empty portfolio result by the caller.
- No network calls, GitHub writes, model calls, comments, labels, closures or assignments occur here.
- Do not send private issue bodies, comments, diffs or customer content to external model providers.
- Keep the existing repository allowlist and read-only GitHub client as the only source of portfolio issue metadata.
- This module is independent of the existing pull-request evaluator; PR readiness and merge authority remain unchanged.
