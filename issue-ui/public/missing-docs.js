'use strict';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return d.toISOString().slice(0, 10);
}

/**
 * Render an inline-level snippet to HTML. Handles `code`, **bold**, *italic*,
 * and [text](url) on top of HTML-escaped text.
 */
function renderInline(text) {
  let result = escapeHtml(text);
  // Inline code first so its contents are not re-formatted.
  result = result.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  // Links: [label](url)
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safeUrl = url.replace(/"/g, '&quot;');
    return `<a href="${safeUrl}" target="_blank" rel="noopener">${label}</a>`;
  });
  // Bold: **text**
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic: *text* (avoid matching **bold**, which is already handled)
  result = result.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  return result;
}

function parseTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparator(line) {
  return /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(line.trim());
}

/**
 * Minimal markdown -> HTML renderer good enough for the audit files in
 * `missing-documentation/`. Supports headings, paragraphs, bullet lists
 * (with `-` markers), GFM-style tables, inline code, bold, italic, and links.
 */
function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;

  const isBlockBoundary = (idx) => {
    if (idx >= lines.length) return true;
    const line = lines[idx];
    if (line.trim() === '') return true;
    if (/^#{1,6}\s/.test(line)) return true;
    if (/^-\s+/.test(line)) return true;
    if (line.trim().startsWith('|') && isTableSeparator(lines[idx + 1] || '')) return true;
    return false;
  };

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      out.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    // Tables
    if (line.trim().startsWith('|') && isTableSeparator(lines[i + 1] || '')) {
      const headerCells = parseTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      let html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
      for (const c of headerCells) html += `<th>${renderInline(c)}</th>`;
      html += '</tr></thead><tbody>';
      for (const r of rows) {
        html += '<tr>';
        for (const c of r) html += `<td>${renderInline(c)}</td>`;
        html += '</tr>';
      }
      html += '</tbody></table></div>';
      out.push(html);
      continue;
    }

    // Bullet lists (allow wrapped continuation lines on subsequent lines).
    if (/^-\s+/.test(line)) {
      const items = [];
      let current = null;
      while (i < lines.length) {
        const cur = lines[i];
        if (/^-\s+/.test(cur)) {
          if (current !== null) items.push(current);
          current = cur.replace(/^-\s+/, '');
          i++;
        } else if (cur.trim() === '' || /^#{1,6}\s/.test(cur) || (cur.trim().startsWith('|') && isTableSeparator(lines[i + 1] || ''))) {
          break;
        } else {
          // Continuation line — append to current item.
          current += ' ' + cur.trim();
          i++;
        }
      }
      if (current !== null) items.push(current);
      let html = '<ul>';
      for (const item of items) html += `<li>${renderInline(item)}</li>`;
      html += '</ul>';
      out.push(html);
      continue;
    }

    // Paragraph
    const para = [];
    while (i < lines.length && !isBlockBoundary(i)) {
      para.push(lines[i]);
      i++;
    }
    if (para.length > 0) {
      out.push(`<p>${renderInline(para.join(' '))}</p>`);
    }
  }

  return out.join('\n');
}

async function loadMissingDocs() {
  const container = document.getElementById('missing-docs');
  try {
    const res = await fetch('/api/missing-docs');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    render(data);
  } catch (err) {
    container.innerHTML = `<div class="empty">Failed to load missing docs: ${escapeHtml(err.message)}</div>`;
  }
}

function render(data) {
  const container = document.getElementById('missing-docs');
  const stats = document.getElementById('stats');
  const files = data.files || [];

  if (files.length === 0) {
    container.innerHTML = '<div class="empty">No documentation audit files found in missing-documentation/.</div>';
    stats.textContent = '';
    return;
  }

  stats.textContent = `${files.length} audit file${files.length === 1 ? '' : 's'}`;

  container.innerHTML = '';
  for (const file of files) {
    const card = document.createElement('article');
    card.className = 'missing-doc-card';

    const header = document.createElement('header');
    header.className = 'missing-doc-header';
    const name = document.createElement('span');
    name.className = 'missing-doc-filename';
    name.textContent = file.filename;
    header.appendChild(name);
    if (file.updatedAt) {
      const date = document.createElement('span');
      date.className = 'missing-doc-date';
      date.textContent = `updated ${formatDate(file.updatedAt)}`;
      header.appendChild(date);
    }
    card.appendChild(header);

    const body = document.createElement('div');
    body.className = 'markdown-body';
    body.innerHTML = renderMarkdown(file.content);
    card.appendChild(body);

    container.appendChild(card);
  }
}

loadMissingDocs();
