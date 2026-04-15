#!/bin/bash
# Finds issues that are in "needs review" AND do not yet have a review file.
# Outputs one line per unreviewed issue: nid|title|url
# Note: Do not rely on has_merge_request from JSON - always check the issue page for MRs.
# Usage: ./find-unreviewed.sh

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
STATE_DIR="$SCRIPT_DIR/../../../drupal-issue-hygiene-helper/state/3346420/latest_state"
REVIEWS_DIR="$SCRIPT_DIR/../../../reviews"

for f in "$STATE_DIR"/*.json; do
  line=$(jq -r 'select(.status_name == "needs review") | [.nid, .title, .url] | join("|")' "$f" 2>/dev/null)
  if [ -n "$line" ]; then
    nid=$(echo "$line" | cut -d'|' -f1)
    if [ ! -f "$REVIEWS_DIR/${nid}.md" ]; then
      echo "$line"
    fi
  fi
done
