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

function renderInline(text) {
  let result = escapeHtml(text);
  result = result.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const safeUrl = url.replace(/"/g, '&quot;');
    return `<a href="${safeUrl}" target="_blank" rel="noopener">${label}</a>`;
  });
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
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

    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      out.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      i++;
      continue;
    }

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

async function loadMissingTests() {
  const container = document.getElementById('missing-testing');
  try {
    const res = await fetch('/api/missing-tests');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    render(data);
  } catch (err) {
    container.innerHTML = `<div class="empty">Failed to load missing tests: ${escapeHtml(err.message)}</div>`;
  }
}

function render(data) {
  const container = document.getElementById('missing-testing');
  const stats = document.getElementById('stats');
  const files = data.files || [];

  if (files.length === 0) {
    container.innerHTML = '<div class="empty">No test coverage audit files found. Run the <code>missing-testing</code> skill to generate reports.</div>';
    stats.textContent = '';
    return;
  }

  stats.textContent = `${files.length} subsystem${files.length === 1 ? '' : 's'} audited`;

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

loadMissingTests();
