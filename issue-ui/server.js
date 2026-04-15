const express = require('express');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const STATE_DIR = path.join(ROOT, 'drupal-issue-hygiene-helper', 'state', '3346420', 'latest_state');
const REVIEWS_DIR = path.join(ROOT, 'reviews');
const OUTDATED_INDEX = path.join(ROOT, 'outdated-issues', 'index.html');
const NEW_PRIORITY_DIR = path.join(ROOT, 'new-priority');
const EFFORT_DIR = path.join(ROOT, 'effort');
const STALE_MR_CACHE = path.join(ROOT, 'stale-mrs', 'mr-cache.json');
const STALE_MR_META = path.join(ROOT, 'stale-mrs', 'mr-cache-meta.json');
const ISSUE_STATUS_API_CACHE = path.join(ROOT, 'stale-mrs', 'issue-status-cache');
const MISSING_DOCS_DIR = path.join(ROOT, 'missing-documentation');
const MISSING_TESTS_DIR = path.join(ROOT, 'missing-testing');
const DRAFTS_DIR = path.join(ROOT, 'drafts');
const STUCK_USER_CACHE = path.join(ROOT, 'stuck-assigned-finder', 'user-cache');

// Open statuses eligible for the "stuck assigned" filter. Matches the statuses
// used by stuck-assigned-finder/find-stuck-assigned.sh.
const STUCK_OPEN_STATUSES = new Set([1, 4, 8, 13, 14, 16]);
const STUCK_DAYS_THRESHOLD = 14;

const VALID_PRIORITY_LABELS = new Set(['Critical', 'Major', 'Normal', 'Minor']);

const PORT = process.env.PORT || 4321;

// Drupal status code -> human label.
const STATUS_LABELS = {
  1: 'Active',
  2: 'Fixed',
  3: 'Closed (duplicate)',
  4: 'Postponed',
  5: "Closed (won't fix)",
  6: 'Closed (works as designed)',
  7: 'Closed (fixed)',
  8: 'Needs review',
  13: 'Needs work',
  14: 'Reviewed & tested by the community',
  15: 'Patch (to be ported)',
  16: 'Postponed (maintainer needs more info)',
  17: 'Closed (outdated)',
  18: 'Closed (cannot reproduce)',
};

// Statuses considered "fixed/closed" and excluded from the listing.
const EXCLUDED_STATUSES = new Set([2, 3, 5, 6, 7, 17, 18]);

const CATEGORY_LABELS = {
  1: 'Bug report',
  2: 'Task',
  3: 'Feature request',
  4: 'Support request',
  5: 'Plan',
};

const PRIORITY_LABELS = {
  100: 'Critical',
  200: 'Major',
  300: 'Normal',
  400: 'Minor',
};

/**
 * Build a Set of nids that have a pre-review file.
 */
function loadReviewedNids() {
  const reviewed = new Set();
  if (!fs.existsSync(REVIEWS_DIR)) {
    return reviewed;
  }
  for (const file of fs.readdirSync(REVIEWS_DIR)) {
    const match = file.match(/^(\d+)\.md$/);
    if (match) {
      reviewed.add(match[1]);
    }
  }
  return reviewed;
}

/**
 * Parse outdated-issues/index.html to build a map of nid -> { category, reason }.
 *
 * The index.html has h2 sections (e.g. "Likely Fixed (2)") followed by <ul>
 * lists with <li> entries like:
 *   <a href="3555447.html">#3555447: Title</a> - Reason
 */
function loadOutdatedIssues() {
  const outdated = {};
  if (!fs.existsSync(OUTDATED_INDEX)) {
    return outdated;
  }
  const html = fs.readFileSync(OUTDATED_INDEX, 'utf8');

  // Split into sections by h2.
  const sectionRegex = /<h2>([^<]+)<\/h2>([\s\S]*?)(?=<h2>|$)/g;
  let sectionMatch;
  while ((sectionMatch = sectionRegex.exec(html)) !== null) {
    const sectionTitle = sectionMatch[1].trim();
    // Strip parenthetical count: "Likely Fixed (2)" -> "Likely Fixed".
    const category = sectionTitle.replace(/\s*\(\d+\)\s*$/, '');
    const sectionBody = sectionMatch[2];

    const liRegex = /<li><a[^>]*href="(\d+)\.html"[^>]*>#\d+:\s*([^<]+)<\/a>\s*-\s*([^<]*)<\/li>/g;
    let liMatch;
    while ((liMatch = liRegex.exec(sectionBody)) !== null) {
      const nid = liMatch[1];
      const reason = liMatch[3].trim();
      outdated[nid] = { category, reason };
    }
  }
  return outdated;
}

/**
 * Build a map of nid -> { priority, reason } from new-priority/.
 *
 * Each file is `new-priority/{nid}.txt`. The first line is the suggested
 * priority (Critical/Major/Normal/Minor); the rest is human context.
 */
function loadNewPriorities() {
  const map = {};
  if (!fs.existsSync(NEW_PRIORITY_DIR)) {
    return map;
  }
  for (const file of fs.readdirSync(NEW_PRIORITY_DIR)) {
    const match = file.match(/^(\d+)\.txt$/);
    if (!match) continue;
    const nid = match[1];
    const content = fs.readFileSync(path.join(NEW_PRIORITY_DIR, file), 'utf8');
    const lines = content.split(/\r?\n/);
    const firstLine = (lines[0] || '').trim();
    if (!VALID_PRIORITY_LABELS.has(firstLine)) {
      continue;
    }
    map[nid] = {
      priority: firstLine,
      details: lines.slice(1).join('\n').trim(),
    };
  }
  return map;
}

/**
 * Build a map of nid -> { effort, rationale, hasMr, estimatedAt } from
 * effort/{nid}/effort.json. Files with an invalid or out-of-range `effort`
 * value are skipped so the UI never has to deal with bad data.
 */
function loadEffortEstimates() {
  const map = {};
  if (!fs.existsSync(EFFORT_DIR)) {
    return map;
  }
  for (const entry of fs.readdirSync(EFFORT_DIR)) {
    if (!/^\d+$/.test(entry)) continue;
    const nid = entry;
    const effortJsonPath = path.join(EFFORT_DIR, nid, 'effort.json');
    if (!fs.existsSync(effortJsonPath)) continue;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(effortJsonPath, 'utf8'));
    } catch (err) {
      console.warn(`Invalid effort.json for ${nid}: ${err.message}`);
      continue;
    }
    const effort = parseInt(data.effort, 10);
    if (!Number.isInteger(effort) || effort < 1 || effort > 5) {
      continue;
    }
    map[nid] = {
      effort,
      rationale: typeof data.rationale === 'string' ? data.rationale : '',
      hasMr: !!data.has_mr,
      estimatedAt: data.estimated_at || null,
      hasSolution: fs.existsSync(path.join(EFFORT_DIR, nid, 'solution.txt')),
    };
  }
  return map;
}

/**
 * Return a function that resolves a Drupal uid to a username using the
 * stuck-assigned-finder cache on disk. Unknown uids fall back to `user-{uid}`.
 */
function buildUserResolver() {
  const memo = new Map();
  return function (uid) {
    if (!uid) return '';
    const key = String(uid);
    if (memo.has(key)) return memo.get(key);
    const cacheFile = path.join(STUCK_USER_CACHE, `${key}.txt`);
    let name = '';
    if (fs.existsSync(cacheFile)) {
      try {
        name = fs.readFileSync(cacheFile, 'utf8').trim();
      } catch {
        name = '';
      }
    }
    if (!name) name = `user-${key}`;
    memo.set(key, name);
    return name;
  };
}

/**
 * Aggregate all issue JSON files into a flat list with annotations.
 */
function loadIssues() {
  const reviewedNids = loadReviewedNids();
  const outdated = loadOutdatedIssues();
  const newPriorities = loadNewPriorities();
  const effortEstimates = loadEffortEstimates();
  const resolveUser = buildUserResolver();
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (!fs.existsSync(STATE_DIR)) {
    return [];
  }

  const issues = [];
  for (const filename of fs.readdirSync(STATE_DIR)) {
    if (!filename.endsWith('.json')) continue;
    const filepath = path.join(STATE_DIR, filename);
    let data;
    try {
      data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
    } catch (err) {
      console.warn(`Skipping invalid JSON: ${filename}`);
      continue;
    }
    const nid = String(data.nid);
    const status = parseInt(data.status, 10);
    if (EXCLUDED_STATUSES.has(status)) {
      continue;
    }
    const category = parseInt(data.field_issue_category, 10);
    const priority = parseInt(data.field_issue_priority, 10);
    // Prefer labels that the helper already saved; fall back to the local map for older state files.
    const categoryLabelFromState = data.field_issue_category_name
      ? capitalize(data.field_issue_category_name)
      : null;
    const priorityLabelFromState = data.field_issue_priority_name || null;

    const assignedUid =
      data.field_issue_assigned && String(data.field_issue_assigned) !== '0'
        ? String(data.field_issue_assigned)
        : null;
    const lastStatusChange = data.field_issue_last_status_change
      ? parseInt(data.field_issue_last_status_change, 10)
      : null;
    let daysSinceStatusChange = null;
    let stuckAssigned = false;
    if (assignedUid && lastStatusChange && STUCK_OPEN_STATUSES.has(status)) {
      daysSinceStatusChange = Math.floor((nowSeconds - lastStatusChange) / 86400);
      if (daysSinceStatusChange >= STUCK_DAYS_THRESHOLD) {
        stuckAssigned = true;
      }
    }

    issues.push({
      nid,
      title: data.title || '',
      url: data.url || `https://www.drupal.org/project/ai/issues/${nid}`,
      status,
      statusLabel: STATUS_LABELS[status] || `Unknown (${status})`,
      category,
      categoryLabel: categoryLabelFromState || CATEGORY_LABELS[category] || 'Unknown',
      priority,
      priorityLabel: priorityLabelFromState || PRIORITY_LABELS[priority] || 'Unknown',
      component: data.field_issue_component || '',
      version: data.field_issue_version || '',
      created: data.created ? parseInt(data.created, 10) : null,
      changed: data.changed ? parseInt(data.changed, 10) : null,
      hasMergeRequest: !!data.has_merge_request,
      mergeRequestUrls: Array.isArray(data.merge_request_urls) ? data.merge_request_urls : [],
      mergeRequestIds: Array.isArray(data.merge_request_ids) ? data.merge_request_ids : [],
      mrStatus: data.mr_status || null,
      ciStatus: data.ci_status || null,
      hasPatch: !!data.has_patch,
      hasPreReview: reviewedNids.has(nid),
      outdated: outdated[nid] || null,
      suggestedPriority: newPriorities[nid] || null,
      effort: effortEstimates[nid] || null,
      assignedUid,
      assignedName: assignedUid ? resolveUser(assignedUid) : null,
      lastStatusChange,
      daysSinceStatusChange,
      stuckAssigned,
      // Strip HTML for client-side body search but keep it short.
      bodyText: stripHtml(data.body || '').slice(0, 2000),
    });
  }

  // Default sort: most recently changed first.
  issues.sort((a, b) => (b.changed || 0) - (a.changed || 0));
  return issues;
}

function capitalize(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function stripHtml(html) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

const app = express();

// Allow the browser extension (and any localhost dev tool) to hit /api/*.
app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.get('/api/issues', (req, res) => {
  try {
    const issues = loadIssues();
    res.json({
      total: issues.length,
      issues,
      generatedAt: Date.now(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ----- Stale MR finder ------------------------------------------------------

// Status names that mean the issue is closed and an MR for it is stale.
const CLOSED_STATUS_NAMES = new Set([
  'fixed',
  'closed (fixed)',
  'closed (duplicate)',
  "closed (won't fix)",
  'closed (works as designed)',
  'closed (outdated)',
  'closed (cannot reproduce)',
]);

const POSTPONED_STATUS_NAMES = new Set([
  'postponed',
  'postponed (maintainer needs more info)',
]);

// Numeric status code -> the lowercase status name analyze-mrs.sh uses.
const NUMERIC_STATUS_TO_NAME = {
  1: 'active',
  2: 'fixed',
  3: 'closed (duplicate)',
  4: 'postponed',
  5: "closed (won't fix)",
  6: 'closed (works as designed)',
  7: 'closed (fixed)',
  8: 'needs review',
  13: 'needs work',
  14: 'reviewed & tested by the community',
  15: 'patch (to be ported)',
  16: 'postponed (maintainer needs more info)',
  17: 'closed (outdated)',
  18: 'closed (cannot reproduce)',
};

/**
 * Build a Map of nid -> { statusName, title } from local state files plus
 * the issue-status-cache that the stale-mr-finder skill maintains.
 */
function loadIssueStatusLookup() {
  const map = new Map();

  if (fs.existsSync(STATE_DIR)) {
    for (const filename of fs.readdirSync(STATE_DIR)) {
      if (!filename.endsWith('.json')) continue;
      try {
        const data = JSON.parse(fs.readFileSync(path.join(STATE_DIR, filename), 'utf8'));
        const nid = String(data.nid);
        const statusName =
          (data.status_name && String(data.status_name).toLowerCase()) ||
          NUMERIC_STATUS_TO_NAME[parseInt(data.status, 10)] ||
          '';
        map.set(nid, { statusName, title: data.title || '' });
      } catch {
        // ignore unreadable file
      }
    }
  }

  if (fs.existsSync(ISSUE_STATUS_API_CACHE)) {
    for (const filename of fs.readdirSync(ISSUE_STATUS_API_CACHE)) {
      const m = filename.match(/^(\d+)\.json$/);
      if (!m) continue;
      const nid = m[1];
      // Local state takes precedence — only fill in misses.
      if (map.has(nid)) continue;
      try {
        const data = JSON.parse(fs.readFileSync(path.join(ISSUE_STATUS_API_CACHE, filename), 'utf8'));
        map.set(nid, { statusName: data.status || '', title: data.title || '' });
      } catch {
        // ignore
      }
    }
  }

  return map;
}

/**
 * Extract the issue nid associated with an MR. Mirrors the precedence used
 * in analyze-mrs.sh: branch prefix → title #nid → description issues/nid →
 * description #nid.
 */
function extractIssueNidFromMr(mr) {
  const branch = mr.source_branch || '';
  const branchMatch = branch.match(/^(\d{4,})/);
  if (branchMatch) return branchMatch[1];

  const title = mr.title || '';
  const titleMatch = title.match(/#(\d{4,})/);
  if (titleMatch) return titleMatch[1];

  const description = mr.description || '';
  const descIssues = description.match(/issues\/(\d{4,})/);
  if (descIssues) return descIssues[1];

  const descHash = description.match(/#(\d{4,})/);
  if (descHash) return descHash[1];

  return null;
}

function classifyIssueStatus(statusName) {
  if (!statusName) return 'unknown';
  if (CLOSED_STATUS_NAMES.has(statusName)) return 'closed';
  if (POSTPONED_STATUS_NAMES.has(statusName)) return 'postponed';
  return 'open';
}

function buildBaseMrRecord(mr, issueNid, issueInfo) {
  return {
    iid: mr.iid,
    title: mr.title || '',
    webUrl: mr.web_url,
    sourceBranch: mr.source_branch || '',
    targetBranch: mr.target_branch || '',
    author: mr.author || '',
    createdAt: mr.created_at || null,
    updatedAt: mr.updated_at || null,
    draft: !!mr.draft,
    hasConflicts: !!mr.has_conflicts,
    mergeStatus: mr.merge_status || null,
    issueNid: issueNid || null,
    issueUrl: issueNid ? `https://www.drupal.org/project/ai/issues/${issueNid}` : null,
    issueTitle: issueInfo ? issueInfo.title : '',
    issueStatus: issueInfo ? issueInfo.statusName : null,
  };
}

/**
 * Analyse the cached open MRs and return the list of stale / problematic
 * ones, broken into the same categories analyze-mrs.sh produces.
 *
 * Categories: closed_issue, postponed_issue, has_conflicts, no_issue,
 * unknown_issue, duplicate.
 */
function loadStaleMrs() {
  if (!fs.existsSync(STALE_MR_CACHE)) {
    return {
      error: 'mr-cache.json not found. Run stale-mr-finder/fetch-open-mrs.sh first.',
      mrs: [],
    };
  }

  let cache;
  try {
    cache = JSON.parse(fs.readFileSync(STALE_MR_CACHE, 'utf8'));
  } catch (err) {
    return { error: `Failed to parse mr-cache.json: ${err.message}`, mrs: [] };
  }

  const issueLookup = loadIssueStatusLookup();
  const results = [];

  // First pass: classify each MR individually.
  for (const mr of cache) {
    const nid = extractIssueNidFromMr(mr);

    if (!nid) {
      results.push({
        ...buildBaseMrRecord(mr, null, null),
        category: 'no_issue',
        categoryLabel: 'No issue',
        details: 'No issue number found in branch, title, or description',
      });
      continue;
    }

    const issueInfo = issueLookup.get(nid);
    const base = buildBaseMrRecord(mr, nid, issueInfo);

    if (!issueInfo || !issueInfo.statusName) {
      // analyze-mrs.sh would call the API here. We can't from the request
      // path, but the API cache may already say "not_found".
      const apiCacheFile = path.join(ISSUE_STATUS_API_CACHE, `${nid}.json`);
      if (fs.existsSync(apiCacheFile)) {
        try {
          const data = JSON.parse(fs.readFileSync(apiCacheFile, 'utf8'));
          if (data.status === 'not_found') {
            results.push({
              ...base,
              category: 'unknown_issue',
              categoryLabel: 'Unknown issue',
              details: `Issue #${nid} not found on Drupal.org (HTTP 404)`,
            });
            continue;
          }
        } catch {
          // ignore, fall through
        }
      }
      // Status genuinely unknown — don't list as stale.
      continue;
    }

    const cls = classifyIssueStatus(issueInfo.statusName);

    if (cls === 'closed') {
      results.push({
        ...base,
        category: 'closed_issue',
        categoryLabel: 'Closed issue',
        details: `Issue status: ${issueInfo.statusName}`,
      });
      continue;
    }

    if (cls === 'postponed') {
      results.push({
        ...base,
        category: 'postponed_issue',
        categoryLabel: 'Postponed issue',
        details: `Issue status: ${issueInfo.statusName}`,
      });
      continue;
    }

    // Issue is still open — only flag if the MR has merge conflicts.
    if (mr.has_conflicts) {
      results.push({
        ...base,
        category: 'has_conflicts',
        categoryLabel: 'Has conflicts',
        details: `MR has merge conflicts (issue status: ${issueInfo.statusName})`,
      });
    }
  }

  // Second pass: duplicate MRs. Group by branch nid prefix; any group with
  // more than one MR has its older entries flagged as duplicate.
  const byBranchNid = new Map();
  for (const mr of cache) {
    const m = (mr.source_branch || '').match(/^(\d{4,})/);
    if (!m) continue;
    const nid = m[1];
    if (!byBranchNid.has(nid)) byBranchNid.set(nid, []);
    byBranchNid.get(nid).push(mr);
  }

  for (const [nid, mrs] of byBranchNid.entries()) {
    if (mrs.length <= 1) continue;
    const sorted = [...mrs].sort((a, b) => {
      const ta = a.updated_at ? Date.parse(a.updated_at) : 0;
      const tb = b.updated_at ? Date.parse(b.updated_at) : 0;
      return tb - ta;
    });
    const issueInfo = issueLookup.get(nid);
    for (const mr of sorted.slice(1)) {
      results.push({
        ...buildBaseMrRecord(mr, nid, issueInfo),
        category: 'duplicate',
        categoryLabel: 'Duplicate MR',
        details: `${mrs.length} MRs exist for issue #${nid} (this is not the most recent)`,
      });
    }
  }

  // Sort by updatedAt ascending — oldest stale entries first.
  results.sort((a, b) => {
    const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
    const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
    return ta - tb;
  });

  let cacheUpdatedAt = null;
  try {
    cacheUpdatedAt = fs.statSync(STALE_MR_CACHE).mtimeMs;
  } catch {
    // ignore
  }

  let cacheMeta = null;
  if (fs.existsSync(STALE_MR_META)) {
    try {
      cacheMeta = JSON.parse(fs.readFileSync(STALE_MR_META, 'utf8'));
    } catch {
      // ignore
    }
  }

  return {
    mrs: results,
    totalOpenMrs: cache.length,
    generatedAt: Date.now(),
    cacheUpdatedAt,
    cacheMeta,
  };
}

app.get('/api/stale-mrs', (req, res) => {
  try {
    const data = loadStaleMrs();
    if (data.error) {
      return res.status(404).json(data);
    }
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Return the full issue body + comments for a single nid, sourced from the
 * latest_state file. Used by the in-app preview modal so users don't have to
 * leave the issue browser to read context.
 */
app.get('/api/issue/:nid', (req, res) => {
  const nid = req.params.nid;
  if (!/^\d+$/.test(nid)) {
    return res.status(400).json({ error: 'Invalid nid' });
  }
  if (!fs.existsSync(STATE_DIR)) {
    return res.status(404).json({ error: 'No state directory' });
  }
  let match = null;
  for (const filename of fs.readdirSync(STATE_DIR)) {
    if (filename.endsWith(`_${nid}.json`)) {
      match = path.join(STATE_DIR, filename);
      break;
    }
  }
  if (!match) {
    return res.status(404).json({ error: 'Issue not found in local state' });
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(match, 'utf8'));
  } catch (err) {
    return res.status(500).json({ error: `Failed to parse state: ${err.message}` });
  }
  const status = parseInt(data.status, 10);
  res.json({
    nid: String(data.nid),
    title: data.title || '',
    url: data.url || `https://www.drupal.org/project/ai/issues/${nid}`,
    status,
    statusLabel: STATUS_LABELS[status] || `Unknown (${status})`,
    body: data.body || '',
    comments: Array.isArray(data.comments)
      ? data.comments.map((c) => ({
          id: c.id || null,
          author: c.author && typeof c.author === 'object' ? (c.author.name || '') : (c.author || ''),
          date: c.date || null,
          content: c.content || '',
          statusChange: c.status_change || null,
        }))
      : [],
  });
});

/**
 * Delete the latest_state file(s) for a given nid so the issue disappears
 * from the UI. Only touches `drupal-issue-hygiene-helper/state/.../latest_state`
 * — reviews, effort estimates, priority suggestions, etc. stay on disk.
 */
app.delete('/api/issue/:nid', (req, res) => {
  const nid = req.params.nid;
  if (!/^\d+$/.test(nid)) {
    return res.status(400).json({ error: 'Invalid nid' });
  }
  if (!fs.existsSync(STATE_DIR)) {
    return res.status(404).json({ error: 'No state directory' });
  }
  const removed = [];
  for (const filename of fs.readdirSync(STATE_DIR)) {
    if (filename.endsWith(`_${nid}.json`)) {
      const filepath = path.join(STATE_DIR, filename);
      try {
        fs.unlinkSync(filepath);
        removed.push(filename);
      } catch (err) {
        return res.status(500).json({ error: `Failed to delete ${filename}: ${err.message}` });
      }
    }
  }
  if (removed.length === 0) {
    return res.status(404).json({ error: 'Issue not found in local state' });
  }
  res.json({ nid, removed });
});

app.get('/api/review/:nid', (req, res) => {
  const nid = req.params.nid;
  if (!/^\d+$/.test(nid)) {
    return res.status(400).json({ error: 'Invalid nid' });
  }
  const reviewPath = path.join(REVIEWS_DIR, `${nid}.md`);
  if (!fs.existsSync(reviewPath)) {
    return res.status(404).json({ error: 'No review found' });
  }
  res.type('text/plain').send(fs.readFileSync(reviewPath, 'utf8'));
});

app.get('/api/missing-docs', (req, res) => {
  try {
    if (!fs.existsSync(MISSING_DOCS_DIR)) {
      return res.json({ files: [] });
    }
    const files = [];
    for (const filename of fs.readdirSync(MISSING_DOCS_DIR).sort()) {
      if (!filename.endsWith('.md')) continue;
      const filepath = path.join(MISSING_DOCS_DIR, filename);
      let stat;
      try {
        stat = fs.statSync(filepath);
      } catch {
        continue;
      }
      const content = fs.readFileSync(filepath, 'utf8');
      files.push({
        filename,
        content,
        updatedAt: stat.mtimeMs,
      });
    }
    res.json({ files, generatedAt: Date.now() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/missing-tests', (req, res) => {
  try {
    if (!fs.existsSync(MISSING_TESTS_DIR)) {
      return res.json({ files: [] });
    }
    const files = [];
    for (const filename of fs.readdirSync(MISSING_TESTS_DIR).sort()) {
      if (!filename.endsWith('.md')) continue;
      const filepath = path.join(MISSING_TESTS_DIR, filename);
      let stat;
      try {
        stat = fs.statSync(filepath);
      } catch {
        continue;
      }
      const content = fs.readFileSync(filepath, 'utf8');
      files.push({
        filename,
        content,
        updatedAt: stat.mtimeMs,
      });
    }
    res.json({ files, generatedAt: Date.now() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * List all issue draft files. Each draft is returned with its filename, a
 * parsed `meta` object (YAML frontmatter: title/project/category/priority),
 * and the raw `body` (HTML that goes into the drupal.org issue description).
 *
 * The browser extension uses this to show a dropdown of available drafts on
 * the issue submission page. See issue-browser-plugin/.
 */
app.get('/api/drafts', (req, res) => {
  try {
    if (!fs.existsSync(DRAFTS_DIR)) {
      return res.json({ drafts: [] });
    }
    const drafts = [];
    for (const filename of fs.readdirSync(DRAFTS_DIR).sort()) {
      if (!/\.(md|html)$/i.test(filename)) continue;
      const filepath = path.join(DRAFTS_DIR, filename);
      let stat;
      try {
        stat = fs.statSync(filepath);
      } catch {
        continue;
      }
      const raw = fs.readFileSync(filepath, 'utf8');
      const parsed = parseDraft(raw);
      drafts.push({
        filename,
        meta: parsed.meta,
        body: parsed.body,
        updatedAt: stat.mtimeMs,
      });
    }
    res.json({ drafts, generatedAt: Date.now() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Fetch a single draft by filename (for the extension's "reload" flow).
 */
app.get('/api/drafts/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9_.-]+\.(md|html)$/i.test(filename)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  const filepath = path.join(DRAFTS_DIR, filename);
  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ error: 'Draft not found' });
  }
  const raw = fs.readFileSync(filepath, 'utf8');
  const parsed = parseDraft(raw);
  res.json({
    filename,
    meta: parsed.meta,
    body: parsed.body,
  });
});

/**
 * Parse a draft file. If it has YAML frontmatter (enclosed by `---` lines),
 * the frontmatter is parsed into `meta` (simple key: value only, no nested
 * maps) and the remainder becomes `body`. If no frontmatter is present, the
 * whole content becomes `body` and `meta` is empty.
 */
function parseDraft(raw) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const meta = {};
  let body = raw;
  if (lines[0] && lines[0].trim() === '---') {
    let endIdx = -1;
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() === '---') {
        endIdx = i;
        break;
      }
    }
    if (endIdx > 0) {
      for (let i = 1; i < endIdx; i++) {
        const line = lines[i];
        const m = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.*)$/);
        if (!m) continue;
        const key = m[1];
        let value = m[2].trim();
        // Strip surrounding quotes.
        if (/^"(.*)"$/.test(value) || /^'(.*)'$/.test(value)) {
          value = value.slice(1, -1);
        }
        // Coerce integers.
        if (/^-?\d+$/.test(value)) {
          value = parseInt(value, 10);
        }
        meta[key] = value;
      }
      body = lines.slice(endIdx + 1).join('\n').replace(/^\n+/, '');
    }
  }
  return { meta, body };
}

app.get('/api/solution/:nid', (req, res) => {
  const nid = req.params.nid;
  if (!/^\d+$/.test(nid)) {
    return res.status(400).json({ error: 'Invalid nid' });
  }
  const solutionPath = path.join(EFFORT_DIR, nid, 'solution.txt');
  if (!fs.existsSync(solutionPath)) {
    return res.status(404).json({ error: 'No solution found' });
  }
  res.type('text/plain').send(fs.readFileSync(solutionPath, 'utf8'));
});

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`Issue UI running at http://localhost:${PORT}`);
});
