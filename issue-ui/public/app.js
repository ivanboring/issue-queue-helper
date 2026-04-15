'use strict';

const PAGE_SIZE = 25;

const state = {
  issues: [],
  filtered: [],
  page: 1,
  search: '',
  statuses: new Set(),
  categories: new Set(),
  priorities: new Set(),
  component: '',
  prereviewOnly: false,
  outdatedOnly: false,
  mrOnly: false,
  suggestedOnly: false,
  suggestedDiffOnly: false,
  effortOnly: false,
  stuckAssignedOnly: false,
  sortBy: 'changed-desc',
};

// Map a Drupal status code to a CSS class for color coding.
function statusClass(status) {
  switch (status) {
    case 1: return 'status-active';
    case 8: return 'status-needs-review';
    case 13: return 'status-needs-work';
    case 14: return 'status-rtbc';
    default: return 'status-other';
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(unix) {
  if (!unix) return '';
  const d = new Date(unix * 1000);
  return d.toISOString().slice(0, 10);
}

async function loadIssues() {
  const res = await fetch('/api/issues');
  if (!res.ok) {
    throw new Error(`Failed to load issues: ${res.status}`);
  }
  const data = await res.json();
  state.issues = data.issues || [];
  readStateFromUrl();
  populateFilters();
  syncControlsFromState();
  applyFilters();
}

// Keys kept in the URL. Sets are stored comma-joined.
const URL_SET_KEYS = ['statuses', 'categories', 'priorities'];
const URL_STRING_KEYS = ['search', 'component', 'sortBy'];
const URL_BOOL_KEYS = [
  'prereviewOnly', 'outdatedOnly', 'mrOnly',
  'suggestedOnly', 'suggestedDiffOnly', 'effortOnly',
  'stuckAssignedOnly',
];

function readStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  for (const k of URL_SET_KEYS) {
    const v = params.get(k);
    state[k] = new Set(v ? v.split(',').filter(Boolean) : []);
  }
  for (const k of URL_STRING_KEYS) {
    if (params.has(k)) state[k] = params.get(k);
  }
  for (const k of URL_BOOL_KEYS) {
    if (params.has(k)) state[k] = params.get(k) === '1';
  }
}

function writeStateToUrl() {
  const params = new URLSearchParams();
  for (const k of URL_SET_KEYS) {
    if (state[k] && state[k].size > 0) params.set(k, [...state[k]].join(','));
  }
  for (const k of URL_STRING_KEYS) {
    if (!state[k]) continue;
    if (k === 'sortBy' && state[k] === 'changed-desc') continue;
    params.set(k, state[k]);
  }
  for (const k of URL_BOOL_KEYS) {
    if (state[k]) params.set(k, '1');
  }
  const qs = params.toString();
  const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  window.history.replaceState(null, '', url);
}

// After reading state from the URL on load, reflect it in the DOM controls.
// Multi-select checkboxes are populated later in fillMultiSelect (which
// reads from state directly), so only single inputs need syncing here.
function syncControlsFromState() {
  const search = document.getElementById('search');
  if (search) search.value = state.search || '';
  const component = document.getElementById('component-filter');
  if (component) component.value = state.component || '';
  const sortBy = document.getElementById('sort-by');
  if (sortBy) sortBy.value = state.sortBy || 'changed-desc';
  const map = {
    'filter-prereview': 'prereviewOnly',
    'filter-outdated': 'outdatedOnly',
    'filter-mr': 'mrOnly',
    'filter-suggested': 'suggestedOnly',
    'filter-suggested-diff': 'suggestedDiffOnly',
    'filter-effort': 'effortOnly',
    'filter-stuck-assigned': 'stuckAssignedOnly',
  };
  for (const [id, key] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.checked = !!state[key];
  }
}

function populateFilters() {
  const statuses = new Map();
  const categories = new Map();
  const priorities = new Map();
  const components = new Set();

  for (const issue of state.issues) {
    if (issue.status != null) statuses.set(issue.status, issue.statusLabel);
    if (issue.category != null) categories.set(issue.category, issue.categoryLabel);
    if (issue.priority != null) priorities.set(issue.priority, issue.priorityLabel);
    if (issue.component) components.add(issue.component);
  }

  fillMultiSelect('status-filter', sortMapEntries(statuses), 'statuses', 'status', 'statuses');
  fillMultiSelect('category-filter', sortMapEntries(categories), 'categories', 'category', 'categories');
  fillMultiSelect('priority-filter', sortMapEntries(priorities, true), 'priorities', 'priority', 'priorities');
  fillSelect('component-filter', [...components].sort().map((c) => [c, c]));
}

function fillMultiSelect(id, entries, stateKey, singularLabel, pluralLabel) {
  const root = document.getElementById(id);
  const panel = root.querySelector('.multi-select-panel');
  panel.innerHTML = '';

  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'multi-select-empty';
    empty.textContent = 'No options';
    panel.appendChild(empty);
    updateMultiSelectLabel(id, stateKey, singularLabel, pluralLabel);
    return;
  }

  for (const [value, label] of entries) {
    const lbl = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = String(value);
    cb.checked = state[stateKey].has(String(value));
    cb.addEventListener('change', () => {
      if (cb.checked) {
        state[stateKey].add(cb.value);
      } else {
        state[stateKey].delete(cb.value);
      }
      updateMultiSelectLabel(id, stateKey, singularLabel, pluralLabel);
      applyFilters();
    });
    lbl.appendChild(cb);
    const span = document.createElement('span');
    span.textContent = label;
    lbl.appendChild(span);
    panel.appendChild(lbl);
  }

  updateMultiSelectLabel(id, stateKey, singularLabel, pluralLabel);
}

function updateMultiSelectLabel(id, stateKey, singularLabel, pluralLabel) {
  const root = document.getElementById(id);
  const labelEl = root.querySelector('.ms-label');
  const count = state[stateKey].size;
  if (count === 0) {
    labelEl.textContent = `All ${pluralLabel}`;
  } else if (count === 1) {
    labelEl.textContent = `1 ${singularLabel} selected`;
  } else {
    labelEl.textContent = `${count} ${pluralLabel} selected`;
  }
}

function sortMapEntries(map, numericAsc = false) {
  const entries = [...map.entries()];
  if (numericAsc) {
    entries.sort((a, b) => a[0] - b[0]);
  } else {
    entries.sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  }
  return entries;
}

function fillSelect(id, entries) {
  const sel = document.getElementById(id);
  // Preserve the first "all" option.
  const first = sel.options[0];
  sel.innerHTML = '';
  sel.appendChild(first);
  for (const [value, label] of entries) {
    const opt = document.createElement('option');
    opt.value = String(value);
    opt.textContent = label;
    sel.appendChild(opt);
  }
}

function applyFilters() {
  const q = state.search.trim().toLowerCase();
  state.filtered = state.issues.filter((issue) => {
    if (state.statuses.size > 0 && !state.statuses.has(String(issue.status))) return false;
    if (state.categories.size > 0 && !state.categories.has(String(issue.category))) return false;
    if (state.priorities.size > 0 && !state.priorities.has(String(issue.priority))) return false;
    if (state.component !== '' && issue.component !== state.component) return false;
    if (state.prereviewOnly && !issue.hasPreReview) return false;
    if (state.outdatedOnly && !issue.outdated) return false;
    if (state.mrOnly && !issue.hasMergeRequest) return false;
    if (state.suggestedOnly && !issue.suggestedPriority) return false;
    if (state.suggestedDiffOnly) {
      if (!issue.suggestedPriority) return false;
      if (issue.suggestedPriority.priority === issue.priorityLabel) return false;
    }
    if (state.effortOnly && !issue.effort) return false;
    if (state.stuckAssignedOnly && !issue.stuckAssigned) return false;
    if (q) {
      const haystack = (
        issue.title + ' ' +
        issue.nid + ' ' +
        (issue.component || '') + ' ' +
        (issue.bodyText || '')
      ).toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  applySort();
  state.page = 1;
  writeStateToUrl();
  render();
}

/**
 * Sort the filtered list in place. Effort sorts push items without an
 * estimate to the bottom (regardless of asc/desc) so the ranked items
 * always come first.
 */
function applySort() {
  const cmp = {
    'changed-desc': (a, b) => (b.changed || 0) - (a.changed || 0),
    'created-desc': (a, b) => (b.created || 0) - (a.created || 0),
    'created-asc':  (a, b) => (a.created || 0) - (b.created || 0),
    'effort-asc': (a, b) => {
      const av = a.effort ? a.effort.effort : Infinity;
      const bv = b.effort ? b.effort.effort : Infinity;
      if (av !== bv) return av - bv;
      return (b.changed || 0) - (a.changed || 0);
    },
    'effort-desc': (a, b) => {
      const av = a.effort ? a.effort.effort : -Infinity;
      const bv = b.effort ? b.effort.effort : -Infinity;
      if (av !== bv) return bv - av;
      return (b.changed || 0) - (a.changed || 0);
    },
  };
  const fn = cmp[state.sortBy] || cmp['changed-desc'];
  state.filtered.sort(fn);
}

function render() {
  renderStats();
  renderSummary();
  renderList();
  renderPager();
}

function renderStats() {
  const total = state.issues.length;
  const reviewed = state.issues.filter((i) => i.hasPreReview).length;
  const outdated = state.issues.filter((i) => i.outdated).length;
  const suggested = state.issues.filter((i) => i.suggestedPriority).length;
  const effort = state.issues.filter((i) => i.effort).length;
  document.getElementById('stats').textContent =
    `${total} open · ${reviewed} pre-reviewed · ${outdated} outdated · ${suggested} priority suggestions · ${effort} effort estimates`;
}

function renderSummary() {
  const el = document.getElementById('results-summary');
  const total = state.filtered.length;
  if (total === 0) {
    el.textContent = 'No issues match the current filters.';
    return;
  }
  const start = (state.page - 1) * PAGE_SIZE + 1;
  const end = Math.min(state.page * PAGE_SIZE, total);
  el.textContent = `Showing ${start}–${end} of ${total} issues`;
}

function renderList() {
  const list = document.getElementById('issue-list');
  list.innerHTML = '';

  if (state.filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No issues match.';
    list.appendChild(empty);
    return;
  }

  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = state.filtered.slice(start, start + PAGE_SIZE);

  for (const issue of pageItems) {
    list.appendChild(buildCard(issue));
  }
}

function buildCard(issue) {
  const card = document.createElement('div');
  card.className = `issue-card ${statusClass(issue.status)}`;

  const nid = document.createElement('span');
  nid.className = 'issue-nid';
  nid.textContent = `#${issue.nid}`;

  // Title opens the in-app preview modal. The drupal.org link lives on a
  // separate badge so a click on the title never accidentally navigates away.
  const title = document.createElement('button');
  title.type = 'button';
  title.className = 'issue-title';
  title.textContent = issue.title;
  title.title = 'Preview issue body and comments';
  title.addEventListener('click', () => openIssuePreview(issue));

  const meta = document.createElement('div');
  meta.className = 'issue-meta';
  const metaParts = [];
  if (issue.categoryLabel) metaParts.push(issue.categoryLabel);
  if (issue.priorityLabel) metaParts.push(issue.priorityLabel);
  if (issue.component) metaParts.push(issue.component);
  if (issue.version) metaParts.push(issue.version);
  if (issue.changed) metaParts.push(`updated ${formatDate(issue.changed)}`);
  for (const part of metaParts) {
    const span = document.createElement('span');
    span.className = 'issue-meta-item';
    span.textContent = part;
    meta.appendChild(span);
  }

  const badges = document.createElement('div');
  badges.className = 'issue-badges';

  const statusBadge = document.createElement('span');
  statusBadge.className = `badge ${statusClass(issue.status)}`;
  statusBadge.textContent = issue.statusLabel;
  badges.appendChild(statusBadge);

  // Dedicated "open on drupal.org" link, separate from the title so clicking
  // the title is unambiguously a preview action.
  const openLink = document.createElement('a');
  openLink.className = 'badge open-link';
  openLink.href = issue.url;
  openLink.target = '_blank';
  openLink.rel = 'noopener';
  openLink.textContent = 'Open ↗';
  openLink.title = 'Open this issue on drupal.org';
  badges.appendChild(openLink);

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'badge delete-btn';
  deleteBtn.textContent = '✕';
  deleteBtn.title = 'Delete this issue from the local state';
  deleteBtn.setAttribute('aria-label', `Delete issue #${issue.nid}`);
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    confirmDeleteIssue(issue);
  });
  badges.appendChild(deleteBtn);

  if (issue.hasMergeRequest && issue.mergeRequestUrls.length > 0) {
    // Sort URLs by MR ID descending so the newest MR is the primary link.
    const sortedUrls = [...issue.mergeRequestUrls].sort((a, b) => {
      const ida = parseInt((a.match(/(\d+)\/?$/) || [])[1] || '0', 10);
      const idb = parseInt((b.match(/(\d+)\/?$/) || [])[1] || '0', 10);
      return idb - ida;
    });

    for (const url of sortedUrls) {
      const idMatch = url.match(/merge_requests\/(\d+)/);
      const id = idMatch ? idMatch[1] : '';
      const mrLink = document.createElement('a');
      mrLink.className = 'badge mr';
      mrLink.href = url;
      mrLink.target = '_blank';
      mrLink.rel = 'noopener';
      const statusSuffix = issue.ciStatus
        ? ` · ${issue.ciStatus}`
        : (issue.mrStatus ? ` · ${issue.mrStatus}` : '');
      mrLink.textContent = id ? `MR !${id}${statusSuffix}` : `MR${statusSuffix}`;
      mrLink.title = 'Open merge request';
      badges.appendChild(mrLink);
    }
  } else if (issue.hasMergeRequest) {
    // Fallback: flag exists but no URL recorded.
    const mrBadge = document.createElement('span');
    mrBadge.className = 'badge mr';
    mrBadge.textContent = 'MR';
    badges.appendChild(mrBadge);
  } else {
    const noMr = document.createElement('span');
    noMr.className = 'badge no-mr';
    noMr.textContent = 'No MR';
    badges.appendChild(noMr);
  }

  if (issue.hasPreReview) {
    const prBadge = document.createElement('span');
    prBadge.className = 'badge prereview';
    prBadge.textContent = 'Pre-review';
    prBadge.title = 'Click to view the pre-review';
    prBadge.addEventListener('click', () => openReview(issue.nid));
    badges.appendChild(prBadge);
  }

  if (issue.outdated) {
    const outBadge = document.createElement('span');
    outBadge.className = 'badge outdated';
    outBadge.textContent = `Outdated: ${issue.outdated.category}`;
    outBadge.title = issue.outdated.reason || '';
    badges.appendChild(outBadge);
  }

  if (issue.suggestedPriority) {
    const sp = issue.suggestedPriority;
    const changed = sp.priority !== issue.priorityLabel;
    const spBadge = document.createElement('span');
    spBadge.className = `badge suggested-priority p-${sp.priority.toLowerCase()}${changed ? ' changed' : ''}`;
    spBadge.textContent = changed
      ? `Suggested: ${issue.priorityLabel} → ${sp.priority}`
      : `Suggested: ${sp.priority}`;
    spBadge.title = sp.details || 'No additional details';
    badges.appendChild(spBadge);
  }

  if (issue.stuckAssigned) {
    const stuckBadge = document.createElement('span');
    stuckBadge.className = 'badge stuck-assigned';
    const who = issue.assignedName || `uid ${issue.assignedUid}`;
    stuckBadge.textContent = `Stuck ${issue.daysSinceStatusChange}d · ${who}`;
    stuckBadge.title = `Assigned to ${who} with no status change in ${issue.daysSinceStatusChange} days`;
    badges.appendChild(stuckBadge);
  }

  if (issue.effort) {
    const eBadge = document.createElement('span');
    eBadge.className = `badge effort effort-${issue.effort.effort}`;
    eBadge.textContent = `Effort ${issue.effort.effort}/5`;
    const tooltip = issue.effort.rationale
      ? `${issue.effort.rationale}\n\nClick to see the suggested solution.`
      : 'Click to see the suggested solution.';
    eBadge.title = tooltip;
    if (issue.effort.hasSolution) {
      eBadge.style.cursor = 'pointer';
      eBadge.addEventListener('click', () => openSolution(issue.nid));
    }
    badges.appendChild(eBadge);
  }

  card.appendChild(nid);
  card.appendChild(title);
  card.appendChild(badges);
  card.appendChild(meta);
  return card;
}

function renderPager() {
  const pager = document.getElementById('pager');
  pager.innerHTML = '';
  const total = state.filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (totalPages <= 1) return;

  const addBtn = (label, page, opts = {}) => {
    const btn = document.createElement('button');
    btn.textContent = label;
    if (opts.active) btn.classList.add('active');
    if (opts.disabled) btn.disabled = true;
    btn.addEventListener('click', () => {
      state.page = page;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    pager.appendChild(btn);
  };

  const addEllipsis = () => {
    const span = document.createElement('span');
    span.className = 'ellipsis';
    span.textContent = '…';
    pager.appendChild(span);
  };

  addBtn('‹ Prev', state.page - 1, { disabled: state.page === 1 });

  // Show first, last, current, and a window around current.
  const pages = new Set([1, totalPages, state.page, state.page - 1, state.page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) addEllipsis();
    addBtn(String(p), p, { active: p === state.page });
    prev = p;
  }

  addBtn('Next ›', state.page + 1, { disabled: state.page === totalPages });
}

async function openReview(nid) {
  await openTextModal(`/api/review/${nid}`, 'review');
}

async function openSolution(nid) {
  await openTextModal(`/api/solution/${nid}`, 'solution');
}

/**
 * Open the in-app issue preview: shows the full issue body HTML + the
 * comments thread, with a single "Open on drupal.org" button as the only way
 * to leave the app. Falls back to the issue card data if /api/issue/{nid}
 * cannot reach the local state file.
 */
async function openIssuePreview(issue) {
  const modal = document.getElementById('issue-preview-modal');
  const titleEl = document.getElementById('issue-preview-title');
  const metaEl = document.getElementById('issue-preview-meta');
  const openBtn = document.getElementById('issue-preview-open');
  const bodyEl = document.getElementById('issue-preview-body');
  const commentsEl = document.getElementById('issue-preview-comments');
  const commentsHeading = document.getElementById('issue-preview-comments-heading');

  titleEl.textContent = `#${issue.nid} — ${issue.title}`;
  metaEl.textContent = [
    issue.statusLabel,
    issue.categoryLabel,
    issue.priorityLabel,
    issue.component,
    issue.changed ? `updated ${formatDate(issue.changed)}` : '',
  ].filter(Boolean).join(' · ');
  openBtn.href = issue.url;
  bodyEl.textContent = 'Loading…';
  commentsEl.innerHTML = '';
  commentsHeading.textContent = 'Comments';
  modal.hidden = false;

  try {
    const res = await fetch(`/api/issue/${issue.nid}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    bodyEl.innerHTML = data.body || '<em>No body</em>';
    renderComments(commentsEl, data.comments || []);
    commentsHeading.textContent = `Comments (${(data.comments || []).length})`;
  } catch (err) {
    bodyEl.textContent = `Failed to load issue: ${err.message}`;
  }
}

function renderComments(container, comments) {
  if (comments.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'preview-empty';
    empty.textContent = 'No comments.';
    container.appendChild(empty);
    return;
  }
  for (const c of comments) {
    const item = document.createElement('article');
    item.className = 'comment';
    const head = document.createElement('div');
    head.className = 'comment-head';
    const author = document.createElement('strong');
    author.textContent = c.author || 'unknown';
    head.appendChild(author);
    if (c.date) {
      const date = document.createElement('span');
      date.className = 'comment-date';
      date.textContent = c.date.replace(/T/, ' ').replace(/\+.*/, '');
      head.appendChild(date);
    }
    item.appendChild(head);
    const body = document.createElement('div');
    body.className = 'comment-body';
    // Comment "content" is plain text (often containing "[Issue changes: ...]"
    // markers). Use textContent so we never inject untrusted HTML.
    body.textContent = c.content || '';
    item.appendChild(body);
    container.appendChild(item);
  }
}

function closeIssuePreview() {
  document.getElementById('issue-preview-modal').hidden = true;
}

/**
 * Show a confirm modal before DELETE /api/issue/{nid}. On confirm, remove the
 * issue from local state + re-render without a full reload.
 */
function confirmDeleteIssue(issue) {
  const modal = document.getElementById('confirm-modal');
  const msg = document.getElementById('confirm-message');
  const ok = document.getElementById('confirm-ok');
  msg.textContent =
    `Remove issue #${issue.nid} (${issue.title}) from local state? ` +
    `This deletes the JSON file under drupal-issue-hygiene-helper/ and hides the issue here. ` +
    `The drupal.org issue is not affected.`;
  modal.hidden = false;

  // Replace listener per-invocation so we don't accumulate handlers.
  const newOk = ok.cloneNode(true);
  ok.parentNode.replaceChild(newOk, ok);
  newOk.addEventListener('click', async () => {
    newOk.disabled = true;
    try {
      const res = await fetch(`/api/issue/${issue.nid}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      state.issues = state.issues.filter((i) => i.nid !== issue.nid);
      closeConfirm();
      applyFilters();
    } catch (err) {
      msg.textContent = `Failed to delete: ${err.message}`;
      newOk.disabled = false;
    }
  });
}

function closeConfirm() {
  document.getElementById('confirm-modal').hidden = true;
}

/**
 * Generic text-modal opener used by both pre-reviews and effort solutions.
 */
async function openTextModal(url, label) {
  const modal = document.getElementById('review-modal');
  const content = document.getElementById('review-content');
  content.textContent = 'Loading…';
  modal.hidden = false;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${label} not found`);
    content.textContent = await res.text();
  } catch (err) {
    content.textContent = `Failed to load ${label}: ${err.message}`;
  }
}

function closeReview() {
  document.getElementById('review-modal').hidden = true;
}

function debounce(fn, ms) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), ms);
  };
}

function bindControls() {
  document.getElementById('search').addEventListener(
    'input',
    debounce((e) => {
      state.search = e.target.value;
      applyFilters();
    }, 120)
  );

  document.getElementById('component-filter').addEventListener('change', (e) => {
    state.component = e.target.value;
    applyFilters();
  });

  // Close any open multi-select dropdown when clicking outside it.
  document.addEventListener('click', (e) => {
    document.querySelectorAll('details.multi-select[open]').forEach((d) => {
      if (!d.contains(e.target)) d.open = false;
    });
  });

  document.getElementById('filter-prereview').addEventListener('change', (e) => {
    state.prereviewOnly = e.target.checked;
    applyFilters();
  });
  document.getElementById('filter-outdated').addEventListener('change', (e) => {
    state.outdatedOnly = e.target.checked;
    applyFilters();
  });
  document.getElementById('filter-mr').addEventListener('change', (e) => {
    state.mrOnly = e.target.checked;
    applyFilters();
  });
  document.getElementById('filter-suggested').addEventListener('change', (e) => {
    state.suggestedOnly = e.target.checked;
    applyFilters();
  });
  document.getElementById('filter-suggested-diff').addEventListener('change', (e) => {
    state.suggestedDiffOnly = e.target.checked;
    applyFilters();
  });
  document.getElementById('filter-effort').addEventListener('change', (e) => {
    state.effortOnly = e.target.checked;
    applyFilters();
  });
  document.getElementById('filter-stuck-assigned').addEventListener('change', (e) => {
    state.stuckAssignedOnly = e.target.checked;
    applyFilters();
  });
  document.getElementById('sort-by').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    applyFilters();
  });

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', closeReview);
  });
  document.querySelectorAll('[data-close-preview]').forEach((el) => {
    el.addEventListener('click', closeIssuePreview);
  });
  document.querySelectorAll('[data-close-confirm]').forEach((el) => {
    el.addEventListener('click', closeConfirm);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeReview();
      closeIssuePreview();
      closeConfirm();
    }
  });
}

bindControls();
loadIssues().catch((err) => {
  document.getElementById('issue-list').innerHTML =
    `<div class="empty">Failed to load issues: ${escapeHtml(err.message)}</div>`;
});
