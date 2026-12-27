#!/usr/bin/env bash
# Print every unresolved review thread started by CodeRabbit, one JSON object per line.
# Usage: threads.sh <pr-number>   (run inside the repository)
set -euo pipefail

pr="${1:?usage: threads.sh <pr-number>}"

# GraphQL reports the bot as "coderabbitai", REST as "coderabbitai[bot]".
gh api graphql --paginate -F owner='{owner}' -F repo='{repo}' -F pr="$pr" -f query='
query($owner: String!, $repo: String!, $pr: Int!, $endCursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      reviewThreads(first: 50, after: $endCursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id isResolved isOutdated path line originalLine
          comments(first: 100) { nodes { databaseId url body author { login } } }
        }
      }
    }
  }
}' --jq '
  .data.repository.pullRequest.reviewThreads.nodes[]
  | select(.isResolved | not)
  | select(.comments.nodes[0].author.login // "" | test("^coderabbitai(\\[bot\\])?$"))
  | {
      thread: .id, path, line: (.line // .originalLine), outdated: .isOutdated,
      reply_to: .comments.nodes[0].databaseId, url: .comments.nodes[0].url,
      comments: [.comments.nodes[] | {author: .author.login, body}]
    }'
