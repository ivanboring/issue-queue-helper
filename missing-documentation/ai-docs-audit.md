# Documentation Audit: ai

**Date:** 2026-03-30
**Files on disk:** 157
**Files in nav:** ~100

## mkdocs.yml Issues

- **Duplicate `features` key** under `theme`: First instance (`header.autohide`) is silently overwritten by the second (`navigation.footer`, `content.action.edit`). `header.autohide` is NOT active.
- **Duplicate `plugins` key**: First instance (`glightbox`) is silently overwritten by the second block (`include-markdown`, `search`, `mike`). `glightbox` is NOT loaded.
- **Duplicate `extra` key**: First instance (social links: GitLab, Slack, LinkedIn) is overwritten by the second (`version` provider). Social links are NOT rendered.
- **Duplicate nav entry**: `developers/chat_history_element.md` appears twice -- under "Helper Services > Chat History Form Element" and under "Form Elements > Chat History".
- **Anchor-only nav entry**: `modules/ai_assistant_api/#ai-chatbot-module` is an anchor link, not a standalone file. Unconventional and may cause build warnings.

## Dead Nav Links (file missing)

| Nav label | Nav path | Actual file on disk |
|-----------|----------|-------------------|
| Run a Test Group | `agents/testing/ai_agent_test/running_test_group.md` | `running_a_test_group.md` (missing `_a_`) |
| JSON Schema Editor | `developers/json_schema_editor.md` | `json-schema-editor.md` (hyphens vs underscores) |

## Orphaned Files (not in nav)

### Substantial standalone docs

| File | Lines | Topic |
|------|-------|-------|
| `developers/ai_provider_configuration_element.md` | 477 | AI Provider Configuration Form Element |
| `developers/recipes.md` | 131 | Recipes |
| `developers/hostname_filter.md` | 122 | HostnameFilter Service |
| `contribute/issue_review_guidelines.md` | 53 | Issue Review Guidelines |
| `developers/json-schema-editor.md` | 47 | JSON Schema Editor (actual file, nav points to wrong name) |
| `general/index.md` | 34 | General Settings for AI Module |
| `contribute/releases/communicating_a_release.md` | 29 | Communicating a Release |
| `modules/ai_observability/index.md` | 20 | AI Observability |
| `modules/providers/index.md` | 10 | AI Providers |
| `modules/vdb_providers/index.md` | 10 | AI VDB Providers |
| `agents/testing/ai_agent_test/running_a_test_group.md` | 11 | Run a Test Group (actual file, nav points to wrong name) |
| `examples/dropai_provider/README.md` | 8 | DropAI provider example |

### Automator examples (7 files, no nav entry or parent page linking to them)

| File | Lines |
|------|-------|
| `modules/ai_automators/examples/address_automator.md` | 132 |
| `modules/ai_automators/examples/chart-field.md` | 139 |
| `modules/ai_automators/examples/faq-field.md` | 105 |
| `modules/ai_automators/examples/metatag_automator.md` | 90 |
| `modules/ai_automators/examples/text_to_audio_media_automator.md` | 74 |
| `modules/ai_automators/examples/text_to_image_automator.md` | 70 |
| `modules/ai_automators/examples/text_to_image_media_automator.md` | 93 |

### Empty file

| File | Notes |
|------|-------|
| `modules/ai_automators/automator_types/llm_simple_text.md` | 0 lines, completely empty |

## Broken Internal Links

| Source file | Link text | Target | Issue |
|------------|-----------|--------|-------|
| `providers/matris.md` | ImageToImage | `..developers/call_image_to_image.md` | Missing `/` -- should be `../developers/call_image_to_image.md` |
| `modules/field_widget_actions/automators.md` | Text to Address Field | `../ai_automators/address_automator.md` | Wrong path -- should be `../ai_automators/examples/address_automator.md` |
| `agents/testing/ai_agent_test/index.md` | DrupalForge | `https:/drupalforge.org` | Malformed URL -- missing `//` |
| `contribute/releases/index.md` | Breaking Changes | `release_notes.md` | Wrong target -- should be `breaking_changes.md` |

## Undocumented Code

### Plugin types without documentation

- **AiGuardrailPluginManager** (`src/Guardrail/AiGuardrailPluginManager.php`) -- No docs on writing guardrail plugins
- **AiContentSuggestionsPluginManager** (`modules/ai_content_suggestions/`) -- No developer guide for writing content suggestion plugins
- **EmbeddingStrategyPluginManager** (`modules/ai_search/`) -- Only overview, no developer guide for writing embedding strategies
- **FieldTextExtractorPluginManager** (`modules/ai_translate/`) -- No docs on writing field text extractor plugins
- **AiAutomatorFieldProcessManager** (`modules/ai_automators/`) -- No dedicated docs
- **AiDataTypeConverterPluginManager** (`src/PluginManager/`) -- Only mentioned in passing within function_call.md

### Services without documentation

- `ai.tokenizer` -- Tokenizer service, no docs
- `ai.text_chunker` -- TextChunker service, no docs
- `ai.prompt_json_decode` -- PromptJsonDecoder service, no docs
- `ai.prompt_code_block_extractor` -- PromptCodeBlockExtractor service, no docs
- `ai.tools_library.ui_builder` -- AiToolsLibraryUiBuilder, no docs
- `ai.function_call_form_helper` -- PropertyFormBuilder, no docs
- `plugin.manager.ai_guardrail` -- Guardrail plugin manager, no docs

### Events without documentation

**Core events:**
- `AiProviderRequestBaseEvent` (`src/Event/`) -- Base request event, not mentioned in docs
- `AiProviderResponseBaseEvent` (`src/Event/`) -- Base response event, not mentioned in docs

**ai_assistant_api events (3, all undocumented):**
- `PrepromptSystemRoleEvent`
- `AiAssistantPassContextToAgentEvent`
- `AiAssistantSystemRoleEvent`

**ai_automators events (8 of 9 undocumented, only ShouldProcessFieldEvent has api.php docs):**
- `ValuesChangeEvent`
- `VerboseInformationEvent`
- `ProcessFieldEvent`
- `AutomatorConfigEvent`
- `RuleIsAllowedEvent`

### Config entities without documentation

- **AiGuardrail** (`src/Entity/AiGuardrail.php`) -- No config entity docs
- **AiGuardrailSet** (`src/Entity/AiGuardrailSet.php`) -- No config entity docs
- **AiAutomator** (`modules/ai_automators/src/Entity/AiAutomator.php`) -- No API docs
- **AutomatorsTool** (`modules/ai_automators/src/Entity/AutomatorsTool.php`) -- No API docs

### Submodules without documentation

- **ai_chatbot** (`modules/ai_chatbot/`) -- No docs directory at all. 3 hooks in `ai_chatbot.api.php` are undocumented (`hook_deepchat_settings`, `hook_deepchat_buttons_alter`, `hook_deepchat_prepend_message`)
- **ai_external_moderation** (`modules/ai_external_moderation/`) -- No documentation whatsoever

### Hooks without documentation

- `ai_chatbot.api.php`: `hook_deepchat_settings`, `hook_deepchat_buttons_alter`, `hook_deepchat_prepend_message` -- none referenced in docs
- No `ai.api.php` exists in the core module

### Form elements without documentation

- **ToolsLibrary** (`ai_tools_library` element, `src/Element/ToolsLibrary.php`) -- No dedicated docs

### Permissions without documentation

No centralized permissions reference exists. 30+ permissions across core and submodules are undocumented:

**Core:** `administer ai`, `administer ai providers`, `access ai tools overview`, `administer ai prompt types`, `manage ai prompts`, `administer guardrail sets`, `administer guardrails`

**Submodules:** `access ai prompt`, `administer ai_assistant`, `administer ai_automator`, `administer automator_chain types`, `administer automators_tool`, `access deepchat api`, `use ai ckeditor`, `access ai content suggestion tools`, `administer ai observability`, `create ai content translation`, `create ai interface translation`, `manage ai translation prompts` (only `ai_logging` permissions are mentioned in its docs)

## Summary

The AI module documentation is extensive in coverage of core developer APIs (making AI calls, streaming, function calling, prompt management, events) and has good submodule docs for most modules. The overall structure is well-organized with ~157 files across a clear hierarchy.

However, there are three priority areas to address. First, the **mkdocs.yml has 3 duplicate YAML keys** that silently drop configuration -- the `glightbox` plugin is not loaded, social links are not rendered, and `header.autohide` is inactive. These are easy fixes with high impact. Second, the **guardrails system is entirely undocumented** despite being a significant feature with config entities, a plugin manager, and multiple result types. Third, **two submodules lack documentation entirely** (ai_chatbot and ai_external_moderation), and there are 19 orphaned doc files (including 7 automator examples) that are invisible to users because they're not in the nav.

Additionally, the module has significant gaps in **event documentation** (13 events across submodules are undocumented), **permissions documentation** (30+ permissions with no reference page), and **several utility services** that lack any docs. The 2 dead nav links (filename typos) and 4 broken internal links should be quick fixes.
