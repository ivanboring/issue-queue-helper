# Missing Test Coverage: ai-core

**Date:** 2026-04-10
**Source files:** 278
**Skipped (interfaces/abstracts/exceptions/enums/attributes/traits):** 119
**Testable files:** 159
**Files with tests:** 47
**Files missing tests:** 112
**Coverage:** 30%

## Missing Tests

### Plugins

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/Plugin/AiGuardrail/RegexpGuardrail.php | RegexpGuardrail | Kernel | processInput/processOutput with matching and non-matching patterns, violation message |
| src/Plugin/AiGuardrail/RestrictToTopic.php | RestrictToTopic | Kernel | Topic classification, valid/invalid topic handling, LLM provider interaction |
| src/Plugin/AiShortTermMemory/AgentMemorySummarizer.php | AgentMemorySummarizer | Kernel | Memory summarization logic, message truncation |
| src/Plugin/AiShortTermMemory/LastN.php | LastN | Kernel | Retaining last N messages, edge cases (N=0, N > total) |
| src/Plugin/AiFunctionGroup/DrupalActions.php | DrupalActions | Kernel | Function group discovery, action listing |
| src/Plugin/AiFunctionGroup/InformationTools.php | InformationTools | Kernel | Information tool grouping and discovery |
| src/Plugin/AiFunctionGroup/ModificationTools.php | ModificationTools | Kernel | Modification tool grouping |
| src/Plugin/AiFunctionGroup/OtherFallback.php | OtherFallback | Kernel | Fallback group behavior |
| src/Plugin/AiFunctionCall/HtmlToMarkdown.php | HtmlToMarkdown | Kernel | HTML to markdown conversion accuracy |
| src/Plugin/AiDataTypeConverter/FloatConverter.php | FloatConverter | Kernel | Float value conversion, edge cases |
| src/Plugin/AiDataTypeConverter/IntegerConverter.php | IntegerConverter | Kernel | Integer conversion, type coercion |
| src/Plugin/AiDataTypeConverter/ListConverter.php | ListConverter | Kernel | List/array conversion |
| src/Plugin/AiDataTypeConverter/StringConverter.php | StringConverter | Kernel | String conversion |
| src/Plugin/ConfigAction/SetupAiProvider.php | SetupAiProvider | Kernel | Provider setup config action execution |
| src/Plugin/ConfigAction/SetupVdbIndex.php | SetupVdbIndex | Kernel | VDB index setup |
| src/Plugin/Discovery/OperationTypeDiscovery.php | OperationTypeDiscovery | Kernel | Custom operation type plugin discovery |
| src/Plugin/ProviderProxy.php | ProviderProxy | Kernel | Provider proxying, method delegation, caching behavior |
| src/Plugin/Validation/Constraint/ComplexToolItemsConstraintValidator.php | ComplexToolItemsConstraintValidator | Unit | Complex tool items validation logic |
| src/Plugin/Validation/Constraint/FixedValueValidator.php | FixedValueValidator | Unit | Fixed value constraint validation |
| src/Plugin/Validation/Constraint/SimpleToolItemsConstraintValidator.php | SimpleToolItemsConstraintValidator | Unit | Simple tool items validation logic |

### Services

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/AiProviderPluginManager.php | AiProviderPluginManager | Kernel | Provider plugin discovery, instantiation, model listing, default provider resolution |
| src/AiVdbProviderPluginManager.php | AiVdbProviderPluginManager | Kernel | VDB provider discovery and instantiation |
| src/Service/AiProviderFormHelper.php | AiProviderFormHelper | Kernel | Form helper methods for provider/model selection elements |
| src/Service/AiPromptManager.php | AiPromptManager | Kernel | Prompt CRUD, prompt loading by type, module-provided prompts |
| src/Service/AiProviderValidator/AiProviderValidator.php | AiProviderValidator | Kernel | Provider validation, setup checking, model availability |
| src/Service/AiToolsLibraryUiBuilder.php | AiToolsLibraryUiBuilder | Kernel | Tools library render array construction |
| src/Service/FunctionCalling/FunctionGroupPluginManager.php | FunctionGroupPluginManager | Kernel | Function group discovery and instantiation |
| src/Service/FunctionCalling/PropertyFormBuilder.php | PropertyFormBuilder | Kernel | Building form elements from function call properties |
| src/Guardrail/AiGuardrailPluginManager.php | AiGuardrailPluginManager | Kernel | Guardrail plugin discovery and instantiation |
| src/Guardrail/AiGuardrailHelper.php | AiGuardrailHelper | Kernel | Guardrail execution orchestration, pre/post generate handling |
| src/Guardrail/AiGuardrailRepository.php | AiGuardrailRepository | Kernel | Loading guardrail entities, querying by plugin ID |
| src/PluginManager/AiDataTypeConverterPluginManager.php | AiDataTypeConverterPluginManager | Kernel | Data type converter discovery |
| src/Utility/Tokenizer.php | Tokenizer | Kernel | Token counting, model-specific tokenization |
| src/Utility/ContextDefinitionNormalizer.php | ContextDefinitionNormalizer | Kernel | Context definition normalization for function calls |
| src/Utility/PredefinedModels.php | PredefinedModels | Unit | Predefined model listing and lookup |
| src/Utility/PseudoOperationTypes.php | PseudoOperationTypes | Unit | Pseudo operation type registration |
| src/Utility/Textarea.php | Textarea | Unit | Textarea utility methods |

### Entities

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/Entity/AiGuardrail.php | AiGuardrail | Kernel | Config entity CRUD, plugin loading, settings storage |
| src/Entity/AiGuardrailSet.php | AiGuardrailSet | Kernel | Guardrail set CRUD, pre/post guardrail assignment, stop threshold |
| src/Entity/AiPromptType.php | AiPromptType | Kernel | Prompt type entity CRUD |

### Forms

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/Form/AiGuardrailForm.php | AiGuardrailForm | Functional | Guardrail add/edit form, plugin selection, settings subform |
| src/Form/AiGuardrailSetForm.php | AiGuardrailSetForm | Functional | Guardrail set form, pre/post guardrail assignment |
| src/Form/AiModelSettingsForm.php | AiModelSettingsForm | Functional | Model settings configuration form |
| src/Form/AiPromptForm.php | AiPromptForm | Functional | Prompt entity add/edit form |
| src/Form/AiPromptSubform.php | AiPromptSubform | Functional | Prompt subform rendering and submission |
| src/Form/AiPromptTypeForm.php | AiPromptTypeForm | Functional | Prompt type add/edit form |
| src/Form/AiSettingsForm.php | AiSettingsForm | Functional | Main AI settings configuration |
| src/Form/AiSetupForm.php | AiSetupForm | Functional | Initial AI setup wizard form |
| src/Form/AiToolsLibrarySelectForm.php | AiToolsLibrarySelectForm | FunctionalJavascript | Tools library selection with AJAX |
| src/Form/ModerationConfigurations.php | ModerationConfigurations | Functional | Moderation provider configuration form |
| src/Form/AiPromptDeleteForm.php | AiPromptDeleteForm | Functional | Prompt deletion confirmation |
| src/Form/AiPromptTypeDeleteForm.php | AiPromptTypeDeleteForm | Functional | Prompt type deletion confirmation |

### Controllers

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/Controller/AiAdminController.php | AiAdminController | Functional | Admin overview page rendering |
| src/Controller/AiPromptCollectionController.php | AiPromptCollectionController | Functional | Prompt collection listing |
| src/Controller/ToolsLibrary.php | ToolsLibrary | Functional | Tools library page rendering |

### EventSubscribers

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/EventSubscriber/GuardrailsEventSubscriber.php | GuardrailsEventSubscriber | Kernel | Pre/post generate guardrail invocation, stop/rewrite handling |
| src/EventSubscriber/ModeratePreRequestEventSubscriber.php | ModeratePreRequestEventSubscriber | Kernel | Moderation provider invocation on pre-request events |

### OperationType I/O (missing)

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/OperationType/Chat/ChatMessage.php | ChatMessage | Unit | Message role/content getters, image attachment handling |
| src/OperationType/Chat/StreamedChatMessage.php | StreamedChatMessage | Unit | Streamed message construction and content access |
| src/OperationType/Chat/OpenAiTypeStreamedChatMessageIterator.php | OpenAiTypeStreamedChatMessageIterator | Unit | OpenAI-format stream parsing, chunk assembly |
| src/OperationType/Chat/ReplayedChatMessageIterator.php | ReplayedChatMessageIterator | Unit | Replay iteration from stored messages |
| src/OperationType/Chat/ChatModelForm.php | ChatModelForm | Functional | Chat-specific model form settings |
| src/OperationType/Chat/Tools/ToolsFunctionOutput.php | ToolsFunctionOutput | Unit | Function output construction and serialization |
| src/OperationType/Chat/Tools/ToolsOutput.php | ToolsOutput | Unit | Tools output wrapper |
| src/OperationType/Embeddings/EmbeddingsModelForm.php | EmbeddingsModelForm | Functional | Embeddings-specific model form |
| src/OperationType/Moderation/ModerationResponse.php | ModerationResponse | Unit | Moderation response data access |
| src/OperationType/ImageClassification/ImageClassificationItem.php | ImageClassificationItem | Unit | Classification item label/confidence |
| src/OperationType/ObjectDetection/ObjectDetectionInput.php | ObjectDetectionInput | Unit | Object detection input construction |
| src/OperationType/ObjectDetection/ObjectDetectionItem.php | ObjectDetectionItem | Unit | Detection item bounding box/label |
| src/OperationType/ObjectDetection/ObjectDetectionOutput.php | ObjectDetectionOutput | Unit | Detection output collection |
| src/OperationType/Rerank/ReRankInput.php | ReRankInput | Unit | Rerank input with query and documents |
| src/OperationType/Rerank/ReRankOutput.php | ReRankOutput | Unit | Rerank output scores |
| src/OperationType/Summarization/SummarizationInput.php | SummarizationInput | Unit | Summarization input construction |
| src/OperationType/Summarization/SummarizationOutput.php | SummarizationOutput | Unit | Summarization output access |

### Other

| File | Class | Test type needed | What to test |
|------|-------|-----------------|--------------|
| src/AiGuardrailListBuilder.php | AiGuardrailListBuilder | Functional | List builder table rendering |
| src/AiGuardrailSetListBuilder.php | AiGuardrailSetListBuilder | Functional | Set list builder rendering |
| src/AiPromptListBuilder.php | AiPromptListBuilder | Functional | Prompt list builder rendering |
| src/AiPromptTypeListBuilder.php | AiPromptTypeListBuilder | Functional | Prompt type list rendering |
| src/AiToolsLibraryFormElementOpener.php | AiToolsLibraryFormElementOpener | Kernel | Form element opener service behavior |
| src/AiToolsLibraryState.php | AiToolsLibraryState | Unit | Tools library state tracking |
| src/Breadcrumb/AiModelSettingsBreadcrumbBuilder.php | AiModelSettingsBreadcrumbBuilder | Kernel | Breadcrumb generation for model settings pages |
| src/Cache/Context/AIProvidersCacheContext.php | AIProvidersCacheContext | Kernel | Cache context string generation based on provider state |
| src/Hook/FormElement.php | FormElement | Kernel | Hook implementations for form elements |
| src/Element/ToolsLibrary.php | ToolsLibrary | FunctionalJavascript | Tools library render element with JS interactions |
| src/Drush/Commands/AiCommands.php | AiCommands | Kernel | Drush command execution (chat, list providers, etc.) |
| src/Drush/Generators/AiGuardrailGenerator.php | AiGuardrailGenerator | Unit | Guardrail code generation templates |

### Low Priority (simple data holders)

These files contain minimal logic and are lower priority for dedicated tests:

| File | Class | Notes |
|------|-------|-------|
| src/Dto/ChatProviderLimitsDto.php | ChatProviderLimitsDto | Simple DTO |
| src/Dto/HostnameFilterDto.php | HostnameFilterDto | Simple DTO |
| src/Dto/StructuredOutputSchema.php | StructuredOutputSchema | Simple DTO |
| src/Dto/TokenUsageDto.php | TokenUsageDto | Simple DTO |
| src/DataTypeConverter/AppliesResult.php | AppliesResult | Factory class |
| src/DataTypeConverter/AppliesResult/AppliesResultApplicable.php | AppliesResultApplicable | Simple value object |
| src/DataTypeConverter/AppliesResult/AppliesResultInvalid.php | AppliesResultInvalid | Simple value object |
| src/DataTypeConverter/AppliesResult/AppliesResultNotApplicable.php | AppliesResultNotApplicable | Simple value object |
| src/Guardrail/Result/PassResult.php | PassResult | Simple result value object |
| src/Guardrail/Result/StopResult.php | StopResult | Simple result value object |
| src/Guardrail/Result/RewriteInputResult.php | RewriteInputResult | Simple result value object |
| src/Guardrail/Result/RewriteOutputResult.php | RewriteOutputResult | Simple result value object |
| src/OperationType/GenericType/AudioFile.php | AudioFile | Thin file wrapper |
| src/OperationType/GenericType/DocumentFile.php | DocumentFile | Thin file wrapper |
| src/OperationType/GenericType/ImageFile.php | ImageFile | Thin file wrapper |
| src/OperationType/GenericType/VideoFile.php | VideoFile | Thin file wrapper |
| src/Plugin/Validation/Constraint/ComplexToolItemsConstraint.php | ComplexToolItemsConstraint | Constraint definition only |
| src/Plugin/Validation/Constraint/FixedValue.php | FixedValue | Constraint definition only |
| src/Plugin/Validation/Constraint/SimpleToolItemsConstraint.php | SimpleToolItemsConstraint | Constraint definition only |
| src/Plugin/Validation/Constraint/ProviderModelDependencyConstraint.php | ProviderModelDependencyConstraint | Constraint definition only |
| src/Event/ProviderDisabledEvent.php | ProviderDisabledEvent | Simple event |
| src/Event/AiProviderRequestBaseEvent.php | AiProviderRequestBaseEvent | Base event (tested indirectly via PreGenerateResponseEventTest) |
| src/Event/AiProviderResponseBaseEvent.php | AiProviderResponseBaseEvent | Base event (tested indirectly via PostGenerateResponseEventTest) |

## Existing Test Coverage

Files that currently have tests:

| File | Test file(s) | Type |
|------|-------------|------|
| src/Plugin/ConfigAction/VerifySetupAi.php | Kernel/Plugin/ConfigAction/VerifySetupAiTest | Kernel |
| src/Plugin/ConfigAction/SetupVdbServer.php | Kernel/Plugin/ConfigAction/SetupVdbServerTest | Kernel |
| src/Plugin/AiFunctionCall/Derivative/ActionPluginDeriver.php | Kernel/Plugin/AiFunctionCall/Derivative/ActionPluginDeriverTest | Kernel |
| src/Plugin/AiDataTypeConverter/BoolConverter.php | Kernel/Plugin/AiDataTypeConverter/BoolConverterTest | Kernel |
| src/Plugin/AiDataTypeConverter/EntityConverter.php | Kernel/Plugin/AiDataTypeConverter/EntityConverterTest | Kernel |
| src/Plugin/AiDataTypeConverter/JsonDeserializer.php | Kernel/Plugin/AiDataTypeConverter/JsonDeserializerTest | Kernel |
| src/Plugin/AiDataTypeConverter/YamlDeserializer.php | Kernel/Plugin/AiDataTypeConverter/YamlDeserializerTest | Kernel |
| src/Plugin/Validation/Constraint/ProviderModelDependencyConstraintValidator.php | Unit/Plugin/Validation/Constraint/ProviderModelDependencyConstraintValidatorTest | Unit |
| src/PluginManager/AiShortTermMemoryPluginManager.php | Kernel/PluginManager/AiShortTermMemoryPluginManagerTest | Kernel |
| src/Service/HostnameFilter.php | Unit/Service/HostnameFilterTest, Kernel/Service/HostnameFilterTest | Unit + Kernel |
| src/Service/PromptJsonDecoder/PromptJsonDecoder.php | Unit/Service/PromptJsonDecoder/PromptJsonDecoderTest, Kernel/Service/PromptJsonDecoderTest | Unit + Kernel |
| src/Service/PromptCodeBlockExtractor/PromptCodeBlockExtractor.php | Kernel/Service/PromptCodeBlockExtractorTest | Kernel |
| src/Service/FunctionCalling/FunctionCallPluginManager.php | Kernel/Service/FunctionCalling/FunctionCallPluginManagerTest | Kernel |
| src/Utility/TextChunker.php | Kernel/Utility/TextChunkerTest | Kernel |
| src/Utility/CastUtility.php | Unit/Utility/CastUtilityTest | Unit |
| src/Element/AiJsonSchema.php | Kernel/Element/AiJsonSchemaElementTest | Kernel |
| src/Element/ChatHistory.php | Unit/Element/ChatHistoryTest | Unit |
| src/Element/AiProviderConfiguration.php | FunctionalJavascript/AiProviderConfigurationElementTest | FunctionalJS |
| src/Element/AiPrompt.php | FunctionalJavascript/AiPromptElementTest | FunctionalJS |
| src/Entity/AiPrompt.php | Functional/AiPromptTest | Functional |
| src/Controller/ProviderSetupList.php | Functional/Controller/ProviderSetupListTest | Functional |
| src/Response/AiStreamedResponse.php | Unit/Response/AiStreamedResponseTest | Unit |
| src/Event/PreGenerateResponseEvent.php | Unit/Event/PreGenerateResponseEventTest | Unit |
| src/Event/PostGenerateResponseEvent.php | Unit/Event/PostGenerateResponseEventTest | Unit |
| src/Event/PostStreamingResponseEvent.php | Unit/Event/PostStreamingResponseEventTest | Unit |
| src/Traits/File/GenerateBase64Trait.php | Unit/Traits/File/GenerateBase64TraitTest | Unit |
| src/Traits/File/FileMimeTypeTrait.php | Unit/Traits/File/FileMimeTypeTraitTest | Unit |
| src/Traits/File/GenerateFileEntityTrait.php | Kernel/Traits/GenerateFileEntityTraitTest | Kernel |
| src/Traits/File/GenerateMediaEntityTrait.php | Kernel/Traits/GenerateMediaEntityTraitTest | Kernel |
| src/OperationType/Chat/ChatInput.php | Unit/OperationType/Chat/ChatInputTest, ChatArrayTest | Unit |
| src/OperationType/Chat/ChatOutput.php | Unit/OperationType/Chat/ChatOutputTest | Unit |
| src/OperationType/Chat/StreamedChatMessageIterator.php | Unit/OperationType/Chat/StreamedChatMessageIteratorTest | Unit |
| src/OperationType/Chat/Tools/ToolsFunctionInput.php | Unit + Kernel tests | Unit + Kernel |
| src/OperationType/Chat/Tools/ToolsInput.php | Unit/OperationType/Chat/Tools/ToolsInputTest | Unit |
| src/OperationType/Chat/Tools/ToolsPropertyInput.php | Unit/OperationType/Chat/Tools/ToolsPropertyInputTest | Unit |
| src/OperationType/Chat/Tools/ToolsPropertyResult.php | Unit + Kernel tests | Unit + Kernel |
| src/OperationType/AudioToAudio/AudioToAudioInput.php | Unit/OperationType/AudioToAudio/AudioToAudioInputTest | Unit |
| src/OperationType/AudioToAudio/AudioToAudioOutput.php | Unit/OperationType/AudioToAudio/AudioToAudioOutputTest | Unit |
| src/OperationType/Embeddings/EmbeddingsInput.php | Unit/OperationType/Embeddings/EmbeddingsInputTest | Unit |
| src/OperationType/Embeddings/EmbeddingsOutput.php | Unit/OperationType/Embeddings/EmbeddingsOutputTest | Unit |
| src/OperationType/ImageAndAudioToVideo/* | Unit tests for Input and Output | Unit |
| src/OperationType/ImageClassification/* | Unit + Kernel tests for Input and Output | Unit + Kernel |
| src/OperationType/ImageToImage/* | Unit + Kernel tests for Input and Output | Unit + Kernel |
| src/OperationType/ImageToVideo/* | Unit tests for Input and Output | Unit |
| src/OperationType/Moderation/ModerationInput.php | Unit/OperationType/Moderation/ModerationInputTest | Unit |
| src/OperationType/Moderation/ModerationOutput.php | Unit/OperationType/Moderation/ModerationOutputTest | Unit |
| src/OperationType/SpeechToSpeech/* | Unit tests for Input and Output | Unit |
| src/OperationType/SpeechToText/* | Unit tests for Input and Output | Unit |
| src/OperationType/TextToImage/* | Unit + Kernel tests for Input and Output | Unit + Kernel |
| src/OperationType/TextToSpeech/* | Unit tests for Input and Output | Unit |
| src/OperationType/TranslateText/* | Unit/OperationType/TranslateText/TranslateTextTest | Unit |

## Summary

The AI Core module has **30% test coverage** when counting testable files (excluding interfaces, abstracts, exceptions, enums, attributes, and traits). Of 159 testable source files, only 47 have any associated test.

**Strongest areas:** The OperationType I/O classes (ChatInput, ChatOutput, EmbeddingsInput, etc.) have good unit test coverage. The services layer is partially covered, with tests for HostnameFilter, PromptJsonDecoder, PromptCodeBlockExtractor, FunctionCallPluginManager, and TextChunker. Some elements (AiJsonSchema, ChatHistory, AiProviderConfiguration, AiPrompt) are also tested.

**Biggest gaps:** The guardrail system has zero test coverage - neither the plugins (RegexpGuardrail, RestrictToTopic), the event subscriber (GuardrailsEventSubscriber), the helper service, nor the entities (AiGuardrail, AiGuardrailSet). This is a critical gap given that guardrails are a security feature. Forms are also entirely untested - all 12 form classes lack tests. The core plugin managers (AiProviderPluginManager, AiVdbProviderPluginManager, AiGuardrailPluginManager) have no dedicated tests. Several data type converters (Float, Integer, List, String) are untested despite their siblings having tests. The Drush commands and controllers are also lacking coverage.

**Recommended priorities:**
1. **Guardrail system** - Security-critical, needs Kernel tests for plugins and event subscriber
2. **Core plugin managers** - AiProviderPluginManager is the central service, needs comprehensive Kernel tests
3. **Missing data type converters** - FloatConverter, IntegerConverter, ListConverter, StringConverter should be easy wins following the existing BoolConverter/EntityConverter test patterns
4. **Forms** - At minimum, AiSettingsForm and AiGuardrailForm need Functional tests
5. **EventSubscribers** - GuardrailsEventSubscriber and ModeratePreRequestEventSubscriber need Kernel tests
