'use strict';

const PAGE_SIZE = 50;

const CATEGORY_LABELS = {
  closed_issue: 'Closed issue',
  postponed_issue: 'Postponed issue',
  has_conflicts: 'Has conflicts',
  duplicate: 'Duplicate MR',
  no_issue: 'No issue',
  unknown_issue: 'Unknown issue',
};

const CATEGORY_ORDER = [
  'closed_issue',
  'postponed_issue',
  'has_conflicts',
  'duplicate',
  'no_issue',
  'unknown_issue',
];

const state = {
  mrs: [],
  filtered: [],
  page: 1,
  search: '',
  category: '',
  sortBy: 'updated-asc',
  cacheUpdatedAt: null,
  totalOpenMrs: 0,
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIsoDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function daysAgo(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

async function loadStaleMrs() {
  const res = await fetch('/api/stale-mrs');
  if (!res.ok) {
    let body = {};
    try { body = await res.json(); } catch {}
    throw new Error(body.error || `Failed to load stale MRs: ${res.status}`);
  }
  const data = await res.json();
  state.mrs = data.mrs || [];
  state.cacheUpdatedAt = data.cacheUpdatedAt || null;
  state.totalOpenMrs = data.totalOpenMrs || 0;
  populateCategoryFilter();
  applyFilters();
}

function populateCategoryFilter() {
  const sel = document.getElementById('category-filter');
  const counts = new Map();
  for (const mr of state.mrs) {
    counts.set(mr.category, (counts.get(mr.category) || 0) + 1);
  }
  // Preserve "all" option
  const first = sel.options[0];
  sel.innerHTML = '';
  sel.appendChild(first);
  for (const cat of CATEGORY_ORDER) {
    if (!counts.has(cat)) continue;
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = `${CATEGORY_LABELS[cat] || cat} (${counts.get(cat)})`;
    sel.appendChild(opt);
  }
}

function applyFilters() {
  const q = state.search.trim().toLowerCase();
  state.filtered = state.mrs.filter((mr) => {
    if (state.category && mr.category !== state.category) return false;
    if (q) {
      const haystack = (
        (mr.title || '') + ' ' +
        (mr.issueTitle || '') + ' ' +
        (mr.sourceBranch || '') + ' ' +
        (mr.author || '') + ' ' +
        (mr.issueNid || '') + ' ' +
        (mr.iid || '')
      ).toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  applySort();
  state.page = 1;
  render();
}

function applySort() {
  const cmp = {
    'updated-asc': (a, b) => parseDate(a.updatedAt) - parseDate(b.updatedAt),
    'updated-desc': (a, b) => parseDate(b.updatedAt) - parseDate(a.updatedAt),
    'created-asc': (a, b) => parseDate(a.createdAt) - parseDate(b.createdAt),
    'created-desc': (a, b) => parseDate(b.createdAt) - parseDate(a.createdAt),
    'iid-desc': (a, b) => (b.iid || 0) - (a.iid || 0),
  };
  const fn = cmp[state.sortBy] || cmp['updated-asc'];
  state.filtered.sort(fn);
}

function parseDate(iso) {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return isNaN(t) ? 0 : t;
}

function render() {
  renderStats();
  renderSummary();
  renderList();
  renderPager();
}

function renderStats() {
  const total = state.mrs.length;
  const counts = {};
  for (const mr of state.mrs) {
    counts[mr.category] = (counts[mr.category] || 0) + 1;
  }
  const parts = [`${total} stale of ${state.totalOpenMrs} open MRs`];
  for (const cat of CATEGORY_ORDER) {
    if (counts[cat]) parts.push(`${counts[cat]} ${CATEGORY_LABELS[cat].toLowerCase()}`);
  }
  if (state.cacheUpdatedAt) {
    const d = new Date(state.cacheUpdatedAt).toISOString().slice(0, 10);
    parts.push(`cache: ${d}`);
  }
  document.getElementById('stats').textContent = parts.join(' · ');
}

function renderSummary() {
  const el = document.getElementById('results-summary');
  const total = state.filtered.length;
  if (total === 0) {
    el.textContent = 'No stale MRs match the current filters.';
    return;
  }
  const start = (state.page - 1) * PAGE_SIZE + 1;
  const end = Math.min(state.page * PAGE_SIZE, total);
  el.textContent = `Showing ${start}–${end} of ${total} stale MRs`;
}

function renderList() {
  const list = document.getElementById('stale-mr-list');
  list.innerHTML = '';

  if (state.filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No stale MRs match.';
    list.appendChild(empty);
    return;
  }

  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = state.filtered.slice(start, start + PAGE_SIZE);

  for (const mr of pageItems) {
    list.appendChild(buildCard(mr));
  }
}

function buildCard(mr) {
  const card = document.createElement('div');
  card.className = `stale-mr-card category-${mr.category}`;

  const idLine = document.createElement('div');
  idLine.className = 'stale-mr-id';
  idLine.textContent = `MR !${mr.iid}`;

  const titleLink = document.createElement('a');
  titleLink.className = 'stale-mr-title';
  titleLink.href = mr.webUrl;
  titleLink.target = '_blank';
  titleLink.rel = 'noopener';
  titleLink.textContent = mr.title || `MR !${mr.iid}`;

  const meta = document.createElement('div');
  meta.className = 'stale-mr-meta';
  const metaParts = [];
  if (mr.author) metaParts.push(`@${mr.author}`);
  if (mr.sourceBranch) metaParts.push(mr.sourceBranch);
  if (mr.targetBranch) metaParts.push(`→ ${mr.targetBranch}`);
  if (mr.updatedAt) {
    const days = daysAgo(mr.updatedAt);
    metaParts.push(`updated ${formatIsoDate(mr.updatedAt)}${days != null ? ` (${days}d ago)` : ''}`);
  }
  if (mr.draft) metaParts.push('draft');
  for (const part of metaParts) {
    const span = document.createElement('span');
    span.className = 'stale-mr-meta-item';
    span.textContent = part;
    meta.appendChild(span);
  }

  const issueLine = document.createElement('div');
  issueLine.className = 'stale-mr-issue';
  if (mr.issueNid) {
    const issueLabel = document.createElement('span');
    issueLabel.className = 'stale-mr-issue-label';
    issueLabel.textContent = 'Issue';
    issueLine.appendChild(issueLabel);

    const issueLink = document.createElement('a');
    issueLink.href = mr.issueUrl;
    issueLink.target = '_blank';
    issueLink.rel = 'noopener';
    issueLink.className = 'stale-mr-issue-link';
    const titleSuffix = mr.issueTitle ? `: ${mr.issueTitle}` : '';
    issueLink.textContent = `#${mr.issueNid}${titleSuffix}`;
    issueLine.appendChild(issueLink);

    if (mr.issueStatus) {
      const status = document.createElement('span');
      status.className = 'stale-mr-issue-status';
      status.textContent = mr.issueStatus;
      issueLine.appendChild(status);
    }
  } else {
    issueLine.textContent = 'No related issue';
    issueLine.classList.add('stale-mr-issue-missing');
  }

  const badges = document.createElement('div');
  badges.className = 'stale-mr-badges';

  const catBadge = document.createElement('span');
  catBadge.className = `badge stale-cat stale-cat-${mr.category}`;
  catBadge.textContent = mr.categoryLabel || CATEGORY_LABELS[mr.category] || mr.category;
  catBadge.title = mr.details || '';
  badges.appendChild(catBadge);

  if (mr.hasConflicts && mr.category !== 'has_conflicts') {
    const conflictBadge = document.createElement('span');
    conflictBadge.className = 'badge stale-cat stale-cat-has_conflicts';
    conflictBadge.textContent = 'Conflicts';
    badges.appendChild(conflictBadge);
  }

  const details = document.createElement('div');
  details.className = 'stale-mr-details';
  details.textContent = mr.details || '';

  card.appendChild(idLine);
  card.appendChild(titleLink);
  card.appendChild(badges);
  card.appendChild(issueLine);
  card.appendChild(meta);
  card.appendChild(details);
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
  document.getElementById('category-filter').addEventListener('change', (e) => {
    state.category = e.target.value;
    applyFilters();
  });
  document.getElementById('sort-by').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    applyFilters();
  });
}

bindControls();
loadStaleMrs().catch((err) => {
  document.getElementById('stale-mr-list').innerHTML =
    `<div class="empty">Failed to load stale MRs: ${escapeHtml(err.message)}</div>`;
});
