#!/usr/bin/env bash
#
# Finds open Drupal issues that are assigned to a contributor but have not had
# a status change in N days. Reads local state JSON files; only hits the
# Drupal.org API to resolve user IDs to usernames (cached forever).
#
# Usage: find-stuck-assigned.sh [--days N] [--project-id ID]
# Output: nid|days_stuck|assignee|status|priority|component|title|url

set -euo pipefail

DAYS=14
PROJECT_ID=3346420

while [ $# -gt 0 ]; do
  case "$1" in
    --days)        DAYS="$2"; shift 2 ;;
    --days=*)      DAYS="${1#*=}"; shift ;;
    --project-id)  PROJECT_ID="$2"; shift 2 ;;
    --project-id=*) PROJECT_ID="${1#*=}"; shift ;;
    -h|--help)
      grep -E '^# ' "$0" | sed 's/^# \?//'
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 64
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
STATE_DIR="$PROJECT_ROOT/drupal-issue-hygiene-helper/state/$PROJECT_ID/latest_state"
USER_CACHE_DIR="$PROJECT_ROOT/stuck-assigned-finder/user-cache"

if [ ! -d "$STATE_DIR" ]; then
  echo "State directory not found: $STATE_DIR" >&2
  echo "Run: php drupal-issue-hygiene-helper/issue.php update-issues --project=AI" >&2
  exit 1
fi

mkdir -p "$USER_CACHE_DIR"

NOW=$(date +%s)
THRESHOLD_SECONDS=$(( DAYS * 86400 ))

# Open statuses we care about. Closed issues are excluded.
# 1=active, 4=postponed, 8=needs review, 13=needs work, 14=rtbc, 16=postponed-mni
OPEN_STATUSES_REGEX='^(1|4|8|13|14|16)$'

# Status code -> human label.
status_label() {
  case "$1" in
    1)  echo "active" ;;
    4)  echo "postponed" ;;
    8)  echo "needs review" ;;
    13) echo "needs work" ;;
    14) echo "RTBC" ;;
    16) echo "postponed-mni" ;;
    *)  echo "?($1)" ;;
  esac
}

# Resolve a UID to a username, caching forever.
resolve_user() {
  local uid="$1"
  local cache="$USER_CACHE_DIR/${uid}.txt"

  if [ -f "$cache" ]; then
    cat "$cache"
    return 0
  fi

  local name
  name=$(curl -sf --max-time 10 \
    -A 'Mozilla/5.0 drupal-issue-helper/1.0' \
    "https://www.drupal.org/api-d7/user/${uid}.json" 2>/dev/null \
    | jq -r '.name // empty' 2>/dev/null || true)

  if [ -z "$name" ]; then
    name="user-${uid}"
  fi

  printf '%s' "$name" > "$cache"
  printf '%s' "$name"
}

# Walk every state file, picking out stuck-assigned issues.
declare -i scanned=0
declare -i with_assignee=0
declare -i missing_field=0
declare -i stuck=0

# Use a temp file so we can sort by days_stuck before printing.
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT

for f in "$STATE_DIR"/*.json; do
  [ -e "$f" ] || continue
  scanned=$((scanned + 1))

  # Pull the fields we need in one jq call to keep it fast. We use ASCII 0x1F
  # (Unit Separator) instead of tab because bash treats whitespace IFS
  # specially: consecutive tabs collapse into one delimiter, which would
  # destroy empty field_issue_assigned / field_issue_last_status_change values
  # and shift the URL into the wrong column. 0x1F is non-whitespace so
  # consecutive separators correctly produce empty fields.
  IFS=$'\x1f' read -r nid status priority component title assigned last_status_change url \
    < <(jq -r '
        [
          .nid // "",
          (.status // "" | tostring),
          (.field_issue_priority_name // .field_issue_priority // ""),
          (.field_issue_component // ""),
          (.title // ""),
          ((.field_issue_assigned // "") | tostring),
          ((.field_issue_last_status_change // "") | tostring),
          (.url // "")
        ] | join("\u001f")
      ' "$f")

  # Only consider open statuses.
  [[ "$status" =~ $OPEN_STATUSES_REGEX ]] || continue

  # Need an assignee.
  if [ -z "$assigned" ] || [ "$assigned" = "null" ] || [ "$assigned" = "0" ]; then
    continue
  fi
  with_assignee=$((with_assignee + 1))

  # Need a last status change timestamp.
  if [ -z "$last_status_change" ] || [ "$last_status_change" = "null" ]; then
    missing_field=$((missing_field + 1))
    continue
  fi

  age=$(( NOW - last_status_change ))
  if [ "$age" -lt "$THRESHOLD_SECONDS" ]; then
    continue
  fi

  days_stuck=$(( age / 86400 ))
  username=$(resolve_user "$assigned")

  printf '%d\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
    "$days_stuck" "$nid" "$username" \
    "$(status_label "$status")" "$priority" "$component" "$title" "$url" \
    >> "$tmp"
  stuck=$((stuck + 1))
done

# Sort by days_stuck descending and emit pipe-delimited rows.
sort -k1,1nr "$tmp" | while IFS=$'\t' read -r days_stuck nid username status priority component title url; do
  echo "${nid}|${days_stuck}|${username}|${status}|${priority}|${component}|${title}|${url}"
done

# Summary on stderr.
{
  echo ""
  echo "Scanned:        $scanned state files"
  echo "With assignee:  $with_assignee open issues"
  echo "Stuck > ${DAYS}d:  $stuck"
  if [ "$missing_field" -gt 0 ]; then
    echo ""
    echo "WARNING: $missing_field assigned issue(s) had no field_issue_last_status_change."
    echo "         Run: php drupal-issue-hygiene-helper/issue.php update-issues --all --project=AI"
    echo "         to refresh local state with the new fields."
  fi
} >&2
