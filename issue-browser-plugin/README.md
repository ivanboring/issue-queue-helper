# AI Issue Draft Loader — Browser Extension

A Chrome/Edge extension that pre-populates the Drupal issue form at
`https://www.drupal.org/node/add/project-issue/*` from a draft file written
by the `ai-issue-writer` skill.

## How drafts are fetched

Drafts are loaded from the local `issue-ui` Express server at
`http://localhost:4321`. Start it first:

```bash
cd issue-ui && npm start
```

When the extension runs on the drupal.org issue form, it shows a floating
panel with a dropdown of every draft found in `drafts/` (files ending in
`.md` or `.html`). Pick one, click **Apply selected draft**, and the form
fields populate.

If the server isn't running, the panel falls back to a file-upload input
and a paste textarea. Either one works the same way — parse the YAML
frontmatter, then apply the draft.

## Draft file format

Each draft is a text file with YAML frontmatter followed by the HTML body
(same format the `ai-issue-writer` skill produces):

```markdown
---
title: "Add Input Length Limit guardrail plugin"
project: "ai"
category: 3
priority: 300
---
[Tracker]
<strong>Update Summary: </strong>...
```

### Metadata fields

| Field | Type | Values |
|-------|------|--------|
| `title` | string | Issue title |
| `project` | string | Project machine name, e.g. `"ai"` |
| `category` | int | 1=Bug report, 2=Task, 3=Feature request, 4=Support request, 5=Plan |
| `priority` | int | 400=Critical, 300=Major, 200=Normal, 100=Minor |

Note: these priority integers match what the **drupal.org issue submission
form** uses in its `<select>`. The cached API data in
`drupal-issue-hygiene-helper/state/` uses the opposite convention
(100=Critical, 400=Minor) because drupal.org's API returns them flipped —
do not confuse the two.

## Install (Chrome / Edge)

1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this `issue-browser-plugin/` folder.
4. Navigate to `https://www.drupal.org/node/add/project-issue/ai`. The
   floating panel appears in the top-right corner.

## Permissions

The extension only requests `host_permissions` for `http://localhost:4321/*`
(the local `issue-ui` server). It does not make any external network calls
and does not read or modify pages other than the drupal.org issue form.

## Form fields populated

| Draft field | Form field | Selector |
|-------------|-----------|----------|
| `title` | Title | `#edit-title` |
| `project` | Project autocomplete | `#edit-field-project-und-0-target-id` |
| `category` | Category `<select>` | `#edit-field-issue-category-und` |
| `priority` | Priority `<select>` | `#edit-field-issue-priority-und` |
| *(body)* | Issue summary textarea | `#edit-body-und-0-value` |

Other fields on the form (version, component, status, assigned, tags, parent
link) are left alone and must be filled in manually.

## Project autocomplete note

The "Project" field on drupal.org is an entity reference autocomplete, not
a plain select. The expected submission format is `Display Name (nid)`, e.g.
`AI (Artificial Intelligence) (3346420)`.

The extension has a built-in mapping for common project machine names.
If your `project:` value isn't in the mapping, the raw value is written into
the input and you'll need to re-pick from the autocomplete dropdown.

Add more projects to the `PROJECT_DISPLAY` map in `content.js` as needed.
