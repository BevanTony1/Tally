#!/usr/bin/env bash
# Print what decides whether a PR can be merged, one JSON object per line. Only reads.
#   pr       its state, checks and who asked for changes
#   thread   an unresolved review thread where someone other than the PR's author wrote last
#   comment  a PR comment or review text by someone else, answered if the author commented on the PR later
# Usage: merge-check.sh <pr-number>   (run inside the repository)
set -euo pipefail

pr="${1:?usage: merge-check.sh <pr-number>}"

gh pr view "$pr" --json number,state,isDraft,author,baseRefName,headRefOid,mergeable,mergeStateStatus,reviewDecision,reviews,statusCheckRollup --jq '
  {
    type: "pr", number, state, isDraft, author: .author.login, base: .baseRefName, head: .headRefOid, mergeable, mergeStateStatus, reviewDecision,
    # A later comment does not take back a request for changes, only an approval or a dismissal does
    changes_requested_by: [.reviews | map(select(.state | IN("APPROVED", "CHANGES_REQUESTED", "DISMISSED"))) | group_by(.author.login)[] | max_by(.submittedAt) | select(.state == "CHANGES_REQUESTED") | .author.login],
    reviewed_by: ([.reviews[].author.login] | unique),
    unfinished_or_failed_checks: [.statusCheckRollup[] | {name: (.name // .context), result: (if (.conclusion // "") != "" then .conclusion else (.state // .status) end)} | select(.result | IN("SUCCESS", "NEUTRAL", "SKIPPED") | not)]
  }'

gh api graphql --paginate -F owner='{owner}' -F repo='{repo}' -F pr="$pr" -f query='
query($owner: String!, $repo: String!, $pr: Int!, $endCursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      author { login }
      reviewThreads(first: 50, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes { isResolved path comments(last: 1) { nodes { url body author { login } } } }
      }
    }
  }
}' --jq '
  .data.repository.pullRequest
  | .author.login as $me
  | .reviewThreads.nodes[]
  | select(.isResolved | not)
  | .path as $path | .comments.nodes[0]
  | select(.author.login != $me)
  | {type: "thread", path: $path, last_author: .author.login, url, body}'

gh pr view "$pr" --json author,comments,reviews --jq '
  .author.login as $me
  | ([.comments[] | select(.author.login == $me) | .createdAt] | max // "") as $answered
  | (.comments[] | {author: .author.login, at: .createdAt, url, body}), (.reviews[] | {author: .author.login, at: .submittedAt, url: null, state, body})
  | select(.author != $me and .body != "")
  | {type: "comment", answered: (.at < $answered)} + .'
