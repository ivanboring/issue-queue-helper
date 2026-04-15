#!/bin/bash
# Fetches all open merge requests from git.drupalcode.org/project/ai via GitLab API.
# Caches results locally to avoid repeated API calls.
# Usage: ./fetch-open-mrs.sh [--force]
#   --force: Bypass cache and re-fetch from API
#
# Output: JSON array of MRs written to cache file. Prints cache file path.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CACHE_DIR="$SCRIPT_DIR/../../../stale-mrs"
CACHE_FILE="$CACHE_DIR/mr-cache.json"
CACHE_META="$CACHE_DIR/mr-cache-meta.json"
MAX_AGE_HOURS=4

mkdir -p "$CACHE_DIR"

# Check if --force flag is passed
FORCE=0
if [ "$1" = "--force" ]; then
  FORCE=1
fi

# Check if cache is fresh enough
if [ "$FORCE" = "0" ] && [ -f "$CACHE_FILE" ] && [ -f "$CACHE_META" ]; then
  CACHE_TIME=$(jq -r '.fetched_at' "$CACHE_META" 2>/dev/null)
  if [ -n "$CACHE_TIME" ] && [ "$CACHE_TIME" != "null" ]; then
    NOW=$(date +%s)
    AGE=$(( NOW - CACHE_TIME ))
    MAX_AGE=$(( MAX_AGE_HOURS * 3600 ))
    if [ "$AGE" -lt "$MAX_AGE" ]; then
      echo "$CACHE_FILE"
      exit 0
    fi
  fi
fi

echo "Fetching open MRs from git.drupalcode.org..." >&2

# GitLab API - project/ai URL-encoded is project%2Fai
API_BASE="https://git.drupalcode.org/api/v4/projects/project%2Fai/merge_requests"
PER_PAGE=100
PAGE=1
ALL_MRS="[]"

while true; do
  RESPONSE=$(curl -s --max-time 30 \
    "${API_BASE}?state=opened&per_page=${PER_PAGE}&page=${PAGE}&order_by=updated_at&sort=desc" \
    2>/dev/null)

  # Check if response is valid JSON array
  if ! echo "$RESPONSE" | jq -e 'type == "array"' >/dev/null 2>&1; then
    echo "Error: Invalid API response on page $PAGE" >&2
    echo "$RESPONSE" | head -5 >&2
    break
  fi

  COUNT=$(echo "$RESPONSE" | jq 'length')
  if [ "$COUNT" = "0" ]; then
    break
  fi

  # Extract only the fields we need to keep cache small
  EXTRACTED=$(echo "$RESPONSE" | jq '[.[] | {
    iid: .iid,
    title: .title,
    state: .state,
    source_branch: .source_branch,
    target_branch: .target_branch,
    web_url: .web_url,
    created_at: .created_at,
    updated_at: .updated_at,
    author: .author.username,
    draft: .draft,
    merge_status: .merge_status,
    has_conflicts: .has_conflicts,
    labels: .labels,
    description: (.description // "" | .[0:500])
  }]')

  ALL_MRS=$(echo "$ALL_MRS" "$EXTRACTED" | jq -s '.[0] + .[1]')

  echo "  Fetched page $PAGE ($COUNT MRs)" >&2

  if [ "$COUNT" -lt "$PER_PAGE" ]; then
    break
  fi

  PAGE=$((PAGE + 1))

  # Rate limit courtesy
  sleep 0.5
done

TOTAL=$(echo "$ALL_MRS" | jq 'length')
echo "  Total open MRs: $TOTAL" >&2

# Write cache
echo "$ALL_MRS" > "$CACHE_FILE"
jq -n --arg ts "$(date +%s)" --arg count "$TOTAL" --arg date "$(date -Iseconds)" \
  '{fetched_at: ($ts | tonumber), total: ($count | tonumber), date: $date}' > "$CACHE_META"

echo "$CACHE_FILE"
