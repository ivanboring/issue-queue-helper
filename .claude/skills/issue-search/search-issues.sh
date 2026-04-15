#!/bin/bash
# Searches issue state JSON files for a given term in title and body.
# Usage: ./search-issues.sh <project_id> "<search_term>"
# Example: ./search-issues.sh 3346420 "guardrails"
#
# Output: nid|status_name|title|url  (one line per match)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ID="${1:?Usage: search-issues.sh <project_id> \"<search_term>\"}"
SEARCH_TERM="${2:?Usage: search-issues.sh <project_id> \"<search_term>\"}"

# Navigate from .claude/skills/issue-search/ up to project root
PROJECT_ROOT="$SCRIPT_DIR/../../.."
STATE_DIR="$PROJECT_ROOT/drupal-issue-hygiene-helper/state/$PROJECT_ID/latest_state"

if [ ! -d "$STATE_DIR" ]; then
  echo "Error: State directory not found: $STATE_DIR" >&2
  exit 1
fi

SEARCH_LOWER=$(echo "$SEARCH_TERM" | tr '[:upper:]' '[:lower:]')

for f in "$STATE_DIR"/*.json; do
  jq -r --arg term "$SEARCH_LOWER" '
    select(
      (.title | ascii_downcase | contains($term)) or
      (.body | ascii_downcase | contains($term))
    ) | [.nid, .status_name, .title, .url] | join("|")
  ' "$f" 2>/dev/null
done
