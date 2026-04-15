'use strict';

/**
 * AI Issue Draft Loader - content script.
 *
 * Runs on https://www.drupal.org/node/add/project-issue/*. Adds a floating
 * panel that lets the user pick a draft file (from the local issue-ui server
 * if running, or via file upload / paste) and populates the issue form.
 */

(function () {
  const SERVER_URL = 'http://localhost:4321';

  // Drupal.org form field selectors.
  const SEL = {
    title: '#edit-title',
    project: '#edit-field-project-und-0-target-id',
    category: '#edit-field-issue-category-und',
    priority: '#edit-field-issue-priority-und',
    body: '#edit-body-und-0-value',
  };

  // Project machine name -> drupal.org autocomplete display string.
  const PROJECT_DISPLAY = {
    ai: 'AI (Artificial Intelligence) (3346420)',
  };

  function $(selector) {
    return document.querySelector(selector);
  }

  function fireChange(element) {
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /**
   * Parse a raw draft file with YAML frontmatter. Same lightweight format as
   * the server-side parser.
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
          const m = lines[i].match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.*)$/);
          if (!m) continue;
          let value = m[2].trim();
          if (/^"(.*)"$/.test(value) || /^'(.*)'$/.test(value)) {
            value = value.slice(1, -1);
          }
          if (/^-?\d+$/.test(value)) {
            value = parseInt(value, 10);
          }
          meta[m[1]] = value;
        }
        body = lines.slice(endIdx + 1).join('\n').replace(/^\n+/, '');
      }
    }
    return { meta, body };
  }

  /**
   * Apply a parsed draft ({ meta, body }) to the drupal.org form.
   */
  function applyDraft(draft) {
    const { meta, body } = draft;
    const applied = [];
    const skipped = [];

    if (meta.title) {
      const el = $(SEL.title);
      if (el) {
        el.value = meta.title;
        fireChange(el);
        applied.push('title');
      }
      else {
        skipped.push('title');
      }
    }

    if (meta.project) {
      const el = $(SEL.project);
      if (el) {
        const display = PROJECT_DISPLAY[meta.project] || meta.project;
        el.value = display;
        fireChange(el);
        applied.push('project');
      }
      else {
        skipped.push('project');
      }
    }

    if (meta.category !== undefined) {
      const el = $(SEL.category);
      if (el) {
        el.value = String(meta.category);
        fireChange(el);
        applied.push('category');
      }
      else {
        skipped.push('category');
      }
    }

    if (meta.priority !== undefined) {
      const el = $(SEL.priority);
      if (el) {
        el.value = String(meta.priority);
        fireChange(el);
        applied.push('priority');
      }
      else {
        skipped.push('priority');
      }
    }

    if (body && body.trim()) {
      const el = $(SEL.body);
      if (el) {
        el.value = body;
        fireChange(el);
        applied.push('body');
      }
      else {
        skipped.push('body');
      }
    }

    return { applied, skipped };
  }

  /**
   * Fetch the list of drafts from the local issue-ui server.
   * Returns null if the server is unreachable.
   */
  async function fetchDrafts() {
    try {
      const res = await fetch(`${SERVER_URL}/api/drafts`, { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      return data.drafts || [];
    } catch {
      return null;
    }
  }

  /**
   * Build the floating panel UI and attach it to the page.
   */
  function buildPanel() {
    const panel = document.createElement('div');
    panel.id = 'ai-draft-loader-panel';
    panel.innerHTML = `
      <div class="adl-header">
        <h3>AI Issue Draft Loader</h3>
        <button type="button" class="adl-toggle" aria-label="Collapse">&minus;</button>
      </div>
      <div class="adl-body">
        <div class="adl-server-section">
          <label for="adl-draft-select"><strong>Drafts from local server</strong></label>
          <select id="adl-draft-select" style="width:100%;padding:6px;margin-top:4px;">
            <option value="">Loading…</option>
          </select>
          <button type="button" class="adl-apply" id="adl-apply-server" disabled>Apply selected draft</button>
        </div>
        <hr style="border:0;border-top:1px dashed #e5e7eb;margin:4px 0;">
        <div class="adl-manual-section">
          <label for="adl-file-input"><strong>Or upload a draft file</strong></label>
          <input type="file" id="adl-file-input" class="adl-file-input" accept=".md,.html,.txt">
          <label class="adl-paste-label" for="adl-paste" style="margin-top:6px;"><strong>Or paste draft contents</strong></label>
          <textarea id="adl-paste" class="adl-paste" placeholder="Paste the full draft contents (with YAML frontmatter)"></textarea>
          <button type="button" class="adl-apply" id="adl-apply-paste">Apply pasted draft</button>
        </div>
        <div class="adl-status" id="adl-status"></div>
        <div class="adl-meta" id="adl-meta" style="display:none;"></div>
      </div>
    `;
    document.body.appendChild(panel);

    // Collapse/expand.
    const toggle = panel.querySelector('.adl-toggle');
    toggle.addEventListener('click', () => {
      panel.classList.toggle('adl-collapsed');
      toggle.textContent = panel.classList.contains('adl-collapsed') ? '+' : '\u2212';
    });

    return panel;
  }

  function setStatus(panel, message, type) {
    const el = panel.querySelector('#adl-status');
    el.className = 'adl-status adl-status-' + (type || 'info');
    el.textContent = message;
  }

  function showMeta(panel, meta) {
    const el = panel.querySelector('#adl-meta');
    if (!meta || Object.keys(meta).length === 0) {
      el.style.display = 'none';
      return;
    }
    const categoryLabels = {
      1: 'Bug report',
      2: 'Task',
      3: 'Feature request',
      4: 'Support request',
      5: 'Plan',
    };
    const priorityLabels = {
      400: 'Critical',
      300: 'Major',
      200: 'Normal',
      100: 'Minor',
    };
    el.style.display = 'block';
    el.innerHTML = `
      <div class="adl-meta-row"><span class="adl-meta-label">Title:</span><span>${escapeHtml(meta.title || '')}</span></div>
      <div class="adl-meta-row"><span class="adl-meta-label">Project:</span><span>${escapeHtml(meta.project || '')}</span></div>
      <div class="adl-meta-row"><span class="adl-meta-label">Category:</span><span>${categoryLabels[meta.category] || '—'}</span></div>
      <div class="adl-meta-row"><span class="adl-meta-label">Priority:</span><span>${priorityLabels[meta.priority] || '—'}</span></div>
    `;
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  async function init() {
    if (!$(SEL.title)) {
      // Not the expected form - abort.
      return;
    }

    const panel = buildPanel();
    const select = panel.querySelector('#adl-draft-select');
    const applyServerBtn = panel.querySelector('#adl-apply-server');
    const applyPasteBtn = panel.querySelector('#adl-apply-paste');
    const fileInput = panel.querySelector('#adl-file-input');
    const pasteArea = panel.querySelector('#adl-paste');

    let currentDrafts = [];

    const drafts = await fetchDrafts();
    if (drafts === null) {
      select.innerHTML = '<option value="">(server not running on localhost:4321)</option>';
      select.disabled = true;
      applyServerBtn.disabled = true;
    }
    else if (drafts.length === 0) {
      select.innerHTML = '<option value="">(no drafts found in drafts/)</option>';
      select.disabled = true;
      applyServerBtn.disabled = true;
    }
    else {
      currentDrafts = drafts;
      select.innerHTML = '<option value="">- Select a draft -</option>';
      drafts.forEach((d, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        const title = d.meta && d.meta.title ? d.meta.title : d.filename;
        opt.textContent = `${d.filename} — ${title}`;
        select.appendChild(opt);
      });
    }

    select.addEventListener('change', () => {
      applyServerBtn.disabled = !select.value;
      if (select.value !== '') {
        const d = currentDrafts[parseInt(select.value, 10)];
        showMeta(panel, d.meta);
      }
      else {
        showMeta(panel, null);
      }
    });

    applyServerBtn.addEventListener('click', () => {
      if (select.value === '') return;
      const d = currentDrafts[parseInt(select.value, 10)];
      const result = applyDraft({ meta: d.meta, body: d.body });
      setStatus(panel, `Applied: ${result.applied.join(', ') || 'nothing'}${result.skipped.length ? ' (skipped: ' + result.skipped.join(', ') + ')' : ''}`, result.skipped.length ? 'error' : 'success');
    });

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const text = await file.text();
      const draft = parseDraft(text);
      showMeta(panel, draft.meta);
      const result = applyDraft(draft);
      setStatus(panel, `Applied from file: ${result.applied.join(', ')}`, result.skipped.length ? 'error' : 'success');
    });

    applyPasteBtn.addEventListener('click', () => {
      const text = pasteArea.value.trim();
      if (!text) {
        setStatus(panel, 'Nothing to apply - paste draft content first', 'error');
        return;
      }
      const draft = parseDraft(text);
      showMeta(panel, draft.meta);
      const result = applyDraft(draft);
      setStatus(panel, `Applied from paste: ${result.applied.join(', ')}`, result.skipped.length ? 'error' : 'success');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  }
  else {
    init();
  }
})();
