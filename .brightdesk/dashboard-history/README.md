# Brightdesk Dashboard History

This private branch stores durable, structured pull-request dashboard snapshots for the owner-approved Brightdesk repository portfolio.

## Storage rules

- One JSON file per allowlisted repository and pull-request number.
- File path: `.brightdesk/dashboard-history/<owner>/<repository>/pull-<number>.json`.
- Each file contains schema-versioned snapshots, newest last.
- Current schema version: `1`.
- Retention: keep the latest 100 snapshots per pull request at most; the current writer default is 100.
- Unchanged status refreshes are not written as new commits.
- A changed record must have a later UTC observation timestamp.
- The writer must use the current Git blob SHA when updating an existing file. A conflict must be surfaced, never silently overwritten.

## Allowed record contents

Only minimal review metadata is stored: approved repository identifier, PR number and canonical GitHub URL, observed head SHA, UTC observation time, deterministic status, check/review count summaries, unresolved conversation count and unresolved high-severity finding count.

Do not store pull-request titles or descriptions, issue or review comments, source files, diffs, raw CI logs, credentials, access tokens, customer data or detailed sensitive security findings.

## Ownership and access

The storage repository is private `conz20/Brightdesk-Developer-Tools`. The dashboard reads monitored repositories without writing to them. GitHub permissions are repository-scoped; the application additionally restricts writes to the canonical dashboard-history JSON paths. That path restriction is an application guard, not a GitHub authorization boundary.

This branch is machine-readable history storage, not a second source of truth for source code, release assets or product data.
