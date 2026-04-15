#!/bin/bash
# Analyzes cached MRs against issue state to find stale/orphaned MRs.
# Usage: ./analyze-mrs.sh <project_id>
# Example: ./analyze-mrs.sh 3346420
#
# Requires: mr-cache.json (run fetch-open-mrs.sh first)
# Output: pipe-delimited lines: category|iid|issue_nid|title|web_url|updated_at|details
#
# Checks issue status from:
#   1. Local state JSON files (fast)
#   2. Drupal.org API for any issue not in local state (cached locally)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$SCRIPT_DIR/../../.."
CACHE_FILE="$PROJECT_ROOT/stale-mrs/mr-cache.json"
ISSUE_API_CACHE_DIR="$PROJECT_ROOT/stale-mrs/issue-status-cache"
PROJECT_ID="${1:?Usage: analyze-mrs.sh <project_id>}"
STATE_DIR="$PROJECT_ROOT/drupal-issue-hygiene-helper/state/$PROJECT_ID/latest_state"

if [ ! -f "$CACHE_FILE" ]; then
  echo "Error: MR cache not found. Run fetch-open-mrs.sh first." >&2
  exit 1
fi

mkdir -p "$ISSUE_API_CACHE_DIR"

# Build a lookup of issue statuses from local JSON files
echo "Building issue status lookup from local state..." >&2
declare -A ISSUE_STATUS
declare -A ISSUE_TITLE
while IFS=$'\t' read -r nid status title; do
  ISSUE_STATUS["$nid"]="$status"
  ISSUE_TITLE["$nid"]="$title"
done < <(
  if [ -d "$STATE_DIR" ]; then
    for f in "$STATE_DIR"/*.json; do
      jq -r '[.nid, .status_name, .title] | @tsv' "$f" 2>/dev/null
    done
  fi
)
echo "  Loaded ${#ISSUE_STATUS[@]} issues from local state" >&2

# Function to look up issue status via Drupal.org API (with local cache).
#
# Caching policy: only cache successful lookups. Transient errors (rate limits,
# PerimeterX, network) are NOT cached so the next run can retry. Real 404s
# (the API returns an HTTP 404 with empty body) are also retried because we
# can't reliably distinguish "deleted" from "blocked" from a curl response.
lookup_issue_status() {
  local nid="$1"
  local cache_file="$ISSUE_API_CACHE_DIR/${nid}.json"

  # Check local API cache (valid for 24 hours).
  if [ -f "$cache_file" ]; then
    local cache_age=$(( $(date +%s) - $(stat -c %Y "$cache_file" 2>/dev/null || echo 0) ))
    if [ "$cache_age" -lt 86400 ]; then
      cat "$cache_file"
      return 0
    fi
  fi

  # Fetch from Drupal.org API. Capture HTTP status separately so we can
  # distinguish a real 404 (issue doesn't exist) from a network/rate-limit
  # failure (don't cache, let next run retry).
  local response http_code
  response=$(curl -s --max-time 15 -w '\n%{http_code}' \
    -A 'Mozilla/5.0 (X11; Linux x86_64) drupal-issue-helper/1.0' \
    "https://www.drupal.org/api-d7/node/${nid}.json" 2>/dev/null)
  http_code=$(echo "$response" | tail -n1)
  response=$(echo "$response" | sed '$d')

  if [ "$http_code" = "404" ]; then
    # Real 404 — cache this so we don't keep asking.
    echo '{"status":"not_found","title":"Unknown"}' > "$cache_file"
    echo '{"status":"not_found","title":"Unknown"}'
    return 1
  fi

  if [ "$http_code" != "200" ] || [ -z "$response" ] || ! echo "$response" | jq -e '.nid' >/dev/null 2>&1; then
    # Transient failure (rate limit, PerimeterX, network). Do NOT cache —
    # return a sentinel that the caller treats as "skip" instead of stale.
    echo "{\"status\":\"lookup_failed\",\"title\":\"Unknown\",\"http_code\":\"$http_code\"}"
    return 2
  fi

  # Extract status and title, map numeric status to name
  local status_code
  status_code=$(echo "$response" | jq -r '.field_issue_status // empty')
  local title
  title=$(echo "$response" | jq -r '.title // "Unknown"')

  local status_name
  case "$status_code" in
    1)  status_name="active" ;;
    2)  status_name="fixed" ;;
    3)  status_name="closed (duplicate)" ;;
    4)  status_name="postponed" ;;
    5)  status_name="closed (won't fix)" ;;
    6)  status_name="closed (works as designed)" ;;
    7)  status_name="closed (fixed)" ;;
    8)  status_name="needs review" ;;
    13) status_name="needs work" ;;
    14) status_name="reviewed & tested by the community" ;;
    15) status_name="patch (to be ported)" ;;
    16) status_name="postponed (maintainer needs more info)" ;;
    17) status_name="closed (outdated)" ;;
    18) status_name="closed (cannot reproduce)" ;;
    *)  status_name="unknown ($status_code)" ;;
  esac

  # Cache the result
  jq -n --arg status "$status_name" --arg title "$title" \
    '{status: $status, title: $title}' > "$cache_file"

  cat "$cache_file"
  return 0
}

# Determine if a status is "closed"
is_closed_status() {
  local status="$1"
  case "$status" in
    "fixed"|"closed (fixed)"|"closed (duplicate)"|"closed (won't fix)"|"closed (works as designed)"|"closed (outdated)"|"closed (cannot reproduce)")
      return 0 ;;
    *)
      return 1 ;;
  esac
}

# Count for progress
TOTAL_MRS=$(jq 'length' "$CACHE_FILE")
CURRENT=0
API_LOOKUPS=0

# Process each MR
echo "Analyzing $TOTAL_MRS MRs..." >&2

jq -r '.[] | [.iid, .title, .source_branch, .web_url, .updated_at, .draft, .has_conflicts, (.description // "")] | @tsv' "$CACHE_FILE" | \
while IFS=$'\t' read -r iid title branch web_url updated_at draft has_conflicts description; do
  CURRENT=$((CURRENT + 1))

  # Extract issue number from branch name (common pattern: 1234567-description)
  issue_nid=$(echo "$branch" | grep -oE '^[0-9]{4,}' | head -1)

  # If not in branch, try title (patterns: #1234567, Issue #1234567, Resolve #1234567)
  if [ -z "$issue_nid" ]; then
    issue_nid=$(echo "$title" | grep -oE '#([0-9]{4,})' | head -1 | tr -d '#')
  fi

  # If not in title, try description
  if [ -z "$issue_nid" ]; then
    issue_nid=$(echo "$description" | grep -oE 'issues/([0-9]{4,})' | head -1 | grep -oE '[0-9]+')
  fi

  # Also try description for #nid pattern
  if [ -z "$issue_nid" ]; then
    issue_nid=$(echo "$description" | grep -oE '#([0-9]{4,})' | head -1 | tr -d '#')
  fi

  # Skip if we can't find an issue number
  if [ -z "$issue_nid" ]; then
    echo "no_issue|$iid||$title|$web_url|$updated_at|No issue number found in branch, title, or description"
    continue
  fi

  # Look up issue status - first from local state
  status="${ISSUE_STATUS[$issue_nid]}"

  # If not in local state, check the Drupal.org API (with cache)
  if [ -z "$status" ]; then
    API_LOOKUPS=$((API_LOOKUPS + 1))
    if [ "$((API_LOOKUPS % 10))" = "0" ]; then
      echo "  API lookups: $API_LOOKUPS (MR $CURRENT/$TOTAL_MRS)" >&2
    fi

    api_result=$(lookup_issue_status "$issue_nid")
    status=$(echo "$api_result" | jq -r '.status')
    api_title=$(echo "$api_result" | jq -r '.title')

    if [ "$status" = "not_found" ]; then
      echo "unknown_issue|$iid|$issue_nid|$title|$web_url|$updated_at|Issue #$issue_nid not found on Drupal.org (HTTP 404)"
      continue
    fi
    if [ "$status" = "lookup_failed" ]; then
      # Don't classify as stale on a transient API failure.
      echo "lookup_failed|$iid|$issue_nid|$title|$web_url|$updated_at|Could not determine status (transient API error, will retry next run)" >&2
      continue
    fi

    # Rate limit: small delay between API calls (skip if cached)
    local_cache="$ISSUE_API_CACHE_DIR/${issue_nid}.json"
    cache_age=$(( $(date +%s) - $(stat -c %Y "$local_cache" 2>/dev/null || echo 0) ))
    if [ "$cache_age" -lt 2 ]; then
      sleep 0.3
    fi
  fi

  # Check for closed statuses
  if is_closed_status "$status"; then
    echo "closed_issue|$iid|$issue_nid|$title|$web_url|$updated_at|Issue status: $status"
    continue
  fi

  # Check for postponed
  if [ "$status" = "postponed" ] || [ "$status" = "postponed (maintainer needs more info)" ]; then
    echo "postponed_issue|$iid|$issue_nid|$title|$web_url|$updated_at|Issue status: $status"
    continue
  fi

  # Issue is open - check for other staleness indicators
  if [ "$has_conflicts" = "true" ]; then
    echo "has_conflicts|$iid|$issue_nid|$title|$web_url|$updated_at|MR has merge conflicts (issue status: $status)"
  fi
done

echo "" >&2
echo "Checking for duplicate MRs..." >&2

# Find duplicate MRs (multiple open MRs for the same issue)
jq -r '.[] | .source_branch' "$CACHE_FILE" | \
  grep -oE '^[0-9]{4,}' | \
  sort | uniq -d | \
while read -r dup_issue; do
  mrs=$(jq -r --arg issue "$dup_issue" \
    '[.[] | select(.source_branch | startswith($issue))] | sort_by(.updated_at) | reverse | .[] | [.iid, .title, .web_url, .updated_at] | @tsv' \
    "$CACHE_FILE")

  count=$(echo "$mrs" | wc -l)
  if [ "$count" -gt 1 ]; then
    echo "$mrs" | tail -n +2 | while IFS=$'\t' read -r iid title web_url updated_at; do
      echo "duplicate|$iid|$dup_issue|$title|$web_url|$updated_at|$count MRs exist for issue #$dup_issue (this is not the most recent)"
    done
  fi
done

echo "Done." >&2
