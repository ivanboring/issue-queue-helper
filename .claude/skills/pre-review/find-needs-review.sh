#!/bin/bash
# Finds all issues with status_name "needs review" from the latest state JSON files.
# Outputs one line per issue: nid|title|url
# Note: Do not rely on has_merge_request from JSON - always check the issue page for MRs.
# Usage: ./find-needs-review.sh

STATE_DIR="$(dirname "$0")/../../../drupal-issue-hygiene-helper/state/3346420/latest_state"

for f in "$STATE_DIR"/*.json; do
  jq -r 'select(.status_name == "needs review") | [.nid, .title, .url] | join("|")' "$f" 2>/dev/null
done
