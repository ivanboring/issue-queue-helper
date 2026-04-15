#!/usr/bin/env bash
#
# Lists open issues that do not yet have a file under new-priority/.
# Output: nid|title|current_priority|status|category|component
#
# Open = Active(1), Needs review(8), Needs work(13), RTBC(14), Postponed(4), Postponed maintainer(16).

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
STATE_DIR="$ROOT_DIR/drupal-issue-hygiene-helper/state/3346420/latest_state"
OUT_DIR="$ROOT_DIR/new-priority"

if [ ! -d "$STATE_DIR" ]; then
  echo "State directory not found: $STATE_DIR" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

# Use node so we don't depend on jq.
node - "$STATE_DIR" "$OUT_DIR" <<'JS'
const fs = require('fs');
const path = require('path');

const [, , stateDir, outDir] = process.argv;
const OPEN_STATUSES = new Set([1, 4, 8, 13, 14, 16]);
const PRIORITY = { 100: 'Critical', 200: 'Major', 300: 'Normal', 400: 'Minor' };
const STATUS = {
  1: 'active', 4: 'postponed', 8: 'needs review',
  13: 'needs work', 14: 'rtbc', 16: 'postponed (maintainer needs more info)',
};
const CATEGORY = { 1: 'bug', 2: 'task', 3: 'feature', 4: 'support', 5: 'plan' };

const rows = [];
for (const file of fs.readdirSync(stateDir)) {
  if (!file.endsWith('.json')) continue;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(path.join(stateDir, file), 'utf8'));
  } catch {
    continue;
  }
  const status = parseInt(data.status, 10);
  if (!OPEN_STATUSES.has(status)) continue;
  const nid = String(data.nid);
  if (fs.existsSync(path.join(outDir, `${nid}.txt`))) continue;
  rows.push([
    nid,
    (data.title || '').replace(/\|/g, '/'),
    PRIORITY[parseInt(data.field_issue_priority, 10)] || '?',
    STATUS[status] || `?(${status})`,
    CATEGORY[parseInt(data.field_issue_category, 10)] || '?',
    (data.field_issue_component || '').replace(/\|/g, '/'),
  ]);
}

rows.sort((a, b) => parseInt(a[0], 10) - parseInt(b[0], 10));
for (const row of rows) console.log(row.join('|'));
JS
