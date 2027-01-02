import { z } from "zod";
import { CAUSE_CODES, ERROR_CODES, UNREADABLE_CAUSES, WRITE_CAUSES } from "./codes";
import { aiRequestInfoSchema } from "./sse-events";

// Request and response schemas of the HTTP API (TechSpec 2.0 to 2.5, 2.7, 2.11). One section per feature.

const isoTimestampSchema = z.iso.datetime({ precision: 3 });
const ulidSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/);

// Common

export const errorBodySchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ErrorBodyDto = z.infer<typeof errorBodySchema>;

/** `details` of `422 validation_failed` (TechSpec 2.0). */
export const validationFailedDetailsSchema = z.object({
  fields: z.array(z.object({ field: z.string(), rule: z.enum(["required", "max_length"]) })),
});
export type ValidationFailedDetailsDto = z.infer<typeof validationFailedDetailsSchema>;

// F-02

export const instanceInfoSchema = z.object({
  instanceId: z.uuid(),
  projectFolder: z.object({
    absolutePath: z.string().min(1),
    displayPath: z.string().min(1),
    name: z.string(),
  }),
  simulated: z.boolean(),
  ramifoldVersion: z.string().min(1),
});
export type InstanceInfoDto = z.infer<typeof instanceInfoSchema>;

// F-03

export const planListItemSchema = z.object({
  planId: ulidSchema,
  title: z.string().nullable(),
  createdAt: isoTimestampSchema.nullable(),
  readable: z.boolean(),
  unreadable: z.object({ cause: z.enum(UNREADABLE_CAUSES), location: z.string() }).nullable(),
});
export type PlanListItemDto = z.infer<typeof planListItemSchema>;

export const planListResponseSchema = z.object({
  plans: z.array(planListItemSchema),
});
export type PlanListResponseDto = z.infer<typeof planListResponseSchema>;

/** POST /api/plans (TechSpec 2.3): title is checked with `titleRule`, objective is optional text of any length. */
export const createPlanRequestSchema = z.object({
  title: z.string(),
  objective: z.string(),
});
export type CreatePlanRequestDto = z.infer<typeof createPlanRequestSchema>;

export const createPlanResponseSchema = z.object({ planId: ulidSchema, rootNodeId: ulidSchema });
export type CreatePlanResponseDto = z.infer<typeof createPlanResponseSchema>;

/** `details` of `409 plan_unreadable` (TechSpec 2.0, 2.3). */
export const planUnreadableDetailsSchema = z.object({
  title: z.string().nullable(),
  cause: z.enum(UNREADABLE_CAUSES),
  location: z.string(),
});
export type PlanUnreadableDetailsDto = z.infer<typeof planUnreadableDetailsSchema>;

export const treeNodeSchema = z.object({
  id: ulidSchema,
  parentId: ulidSchema.nullable(),
  depth: z.number().int().min(0),
  number: z.string().nullable(),
  title: z.string(),
  resultStatus: z.enum(["open", "concept", "fixed"]),
  childCount: z.number().int().min(0),
  descendantCount: z.number().int().min(0),
  hasAiDraft: z.boolean(),
});
export type TreeNodeDto = z.infer<typeof treeNodeSchema>;

export const readOnlyInfoSchema = z.object({ cause: z.literal("external_change"), detectedAt: isoTimestampSchema });
export type ReadOnlyInfoDto = z.infer<typeof readOnlyInfoSchema>;

/** GET /api/plans/:planId; `nodes` in tree order (pre-order). */
export const planViewSchema = z.object({
  planId: ulidSchema,
  title: z.string(),
  createdAt: isoTimestampSchema,
  readOnly: readOnlyInfoSchema.nullable(),
  nodes: z.array(treeNodeSchema),
});
export type PlanViewDto = z.infer<typeof planViewSchema>;

// F-04

/**
 * POST /api/plans/:planId/nodes (TechSpec 2.4): the title is checked with `titleRule`, the objective may be empty; an
 * unknown `parentId` is `404 node_not_found`.
 */
export const addNodeRequestSchema = z.object({
  parentId: z.string(),
  title: z.string(),
  objective: z.string(),
});
export type AddNodeRequestDto = z.infer<typeof addNodeRequestSchema>;

/** `201` of POST /api/plans/:planId/nodes: the new node and the whole new tree in tree order. */
export const addNodeResponseSchema = z.object({ nodeId: ulidSchema, tree: z.array(treeNodeSchema) });
export type AddNodeResponseDto = z.infer<typeof addNodeResponseSchema>;

/**
 * PATCH /api/plans/:planId/nodes/:nodeId (TechSpec 2.4): exactly one of `{title}` ("Rename", checked with `titleRule`)
 * or `{objective}` ("Edit objective", text of any length, may be empty). Both, none or other fields are
 * `400 bad_request`.
 */
export const updateNodeRequestSchema = z.union([z.strictObject({ title: z.string() }), z.strictObject({ objective: z.string() })]);
export type UpdateNodeRequestDto = z.infer<typeof updateNodeRequestSchema>;

/** `200` of PATCH /api/plans/:planId/nodes/:nodeId: the whole new tree in tree order. */
export const updateNodeResponseSchema = z.object({ tree: z.array(treeNodeSchema) });
export type UpdateNodeResponseDto = z.infer<typeof updateNodeResponseSchema>;

/** POST /api/plans/:planId/nodes/:nodeId/move (TechSpec 2.4): one place up or down among the siblings. */
export const moveNodeRequestSchema = z.object({ direction: z.enum(["up", "down"]) });
export type MoveNodeRequestDto = z.infer<typeof moveNodeRequestSchema>;

/** `200` of the move: the whole new tree in tree order and the new position, 1-based under the parent. */
export const moveNodeResponseSchema = z.object({ tree: z.array(treeNodeSchema), position: z.number().int().min(1) });
export type MoveNodeResponseDto = z.infer<typeof moveNodeResponseSchema>;

/**
 * `200` of GET /api/plans/:planId/nodes/:nodeId/deletion-impact (TechSpec 2.4 "Löschfolgen"): the node and all its
 * descendants, their chats with at least one message, and their nodes whose current result is a fixed plan.
 */
export const deletionImpactSchema = z.object({
  nodeCount: z.number().int().min(1),
  chatCount: z.number().int().min(0),
  fixedPlanCount: z.number().int().min(0),
});
export type DeletionImpactDto = z.infer<typeof deletionImpactSchema>;

/** DELETE /api/plans/:planId/nodes/:nodeId (TechSpec 2.4): body `{}`; other fields are `400 bad_request`. */
export const deleteNodeRequestSchema = z.strictObject({});
export type DeleteNodeRequestDto = z.infer<typeof deleteNodeRequestSchema>;

/** `200` of DELETE /api/plans/:planId/nodes/:nodeId: the parent of the deleted node and the whole new tree. */
export const deleteNodeResponseSchema = z.object({ parentId: ulidSchema, tree: z.array(treeNodeSchema) });
export type DeleteNodeResponseDto = z.infer<typeof deleteNodeResponseSchema>;

/**
 * `details` of `500 save_failed` (TechSpec 2.0): the cause of the failed write; when several nodes are created
 * (TechSpec 2.9) also the number of nodes created before the failure.
 */
export const saveFailedDetailsSchema = z.object({ cause: z.enum(WRITE_CAUSES), createdCount: z.number().int().nonnegative().optional() });
export type SaveFailedDetailsDto = z.infer<typeof saveFailedDetailsSchema>;

/** `details` of `409 plan_read_only` (TechSpec 2.0, 2.12): the plan and its title for MSG-005. */
export const planReadOnlyDetailsSchema = z.object({ planId: z.string(), planTitle: z.string() });
export type PlanReadOnlyDetailsDto = z.infer<typeof planReadOnlyDetailsSchema>;

// F-06 (AI requests, TechSpec 2.6)

export const abortAiRequestRequestSchema = z.strictObject({});
export type AbortAiRequestRequestDto = z.infer<typeof abortAiRequestRequestSchema>;
export type AbortAiRequestResponseDto = Record<string, never>;

// F-07 (chat projection, TechSpec 2.7)

/**
 * A reference of a question whose node has another result status or content since, or was deleted (#537); `title` at
 * the time of the reference, null in a question saved before #537.
 */
export const outdatedReferenceSchema = z.object({ nodeId: ulidSchema, state: z.enum(["changed", "deleted"]), title: z.string().nullable() });
export type OutdatedReferenceDto = z.infer<typeof outdatedReferenceSchema>;

/**
 * A change of the node's result proposed with an answer (#547). `before`: the text it was made for, null without a
 * result or, with `beforeKnown: false`, when that version is missing. `after`: the saved text once it is applied.
 */
export const resultChangeSchema = z.object({
  id: ulidSchema,
  mode: z.enum(["review", "auto"]),
  state: z.enum(["open", "applied", "discarded", "outdated", "replaced"]),
  before: z.string().nullable(),
  beforeKnown: z.boolean(),
  after: z.string(),
});
export type ResultChangeDto = z.infer<typeof resultChangeSchema>;

/** A question of the AI to the planner (#558), checked by `checkQuestions`. */
export const questionSchema = z.object({
  question: z.string(),
  multiSelect: z.boolean(),
  options: z.array(z.object({ label: z.string(), description: z.string(), recommended: z.boolean() })),
});
export type QuestionDto = z.infer<typeof questionSchema>;

/** The questions of an answer and whether the planner can still answer them (#558); `id` names them in the request. */
export const askedQuestionsSchema = z.object({
  id: ulidSchema,
  state: z.enum(["open", "answered", "closed"]),
  questions: z.array(questionSchema),
});
export type AskedQuestionsDto = z.infer<typeof askedQuestionsSchema>;

export const chatEntrySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("planner"),
    id: ulidSchema,
    text: z.string(),
    at: isoTimestampSchema,
    status: z.enum(["sent", "not_sent"]),
    cause: z.enum(CAUSE_CODES).nullable(),
    resendable: z.boolean(),
    /** Ids of the nodes whose markers in `text` are references (#534). */
    references: z.array(ulidSchema),
    outdatedReferences: z.array(outdatedReferenceSchema),
    /** Id of the questions that this message answers (#558); its text is plain text then. */
    answersTo: ulidSchema.nullable(),
  }),
  z.object({
    kind: z.literal("ai"),
    id: ulidSchema.nullable(),
    replyTo: ulidSchema,
    text: z.string(),
    at: isoTimestampSchema.nullable(),
    status: z.enum(["running", "complete", "incomplete", "aborted"]),
    cause: z.enum(CAUSE_CODES).nullable(),
    sessionRebuilt: z.boolean(),
    derived: z.boolean(),
    resendable: z.boolean(),
    resultChange: resultChangeSchema.nullable(),
    questions: askedQuestionsSchema.nullable(),
  }),
]);
export type ChatEntryDto = z.infer<typeof chatEntrySchema>;

export const chatViewSchema = z.object({ chatId: ulidSchema.nullable(), entries: z.array(chatEntrySchema) });
export type ChatViewDto = z.infer<typeof chatViewSchema>;

// F-07 (send a chat message and send it again, TechSpec 2.7)

/**
 * POST /api/plans/:planId/nodes/:nodeId/chat/messages: the text is checked with `nonEmptyTextRule` and saved unchanged;
 * `references` are the ids of the nodes whose markers in the text are references (#534).
 */
export const sendChatMessageRequestSchema = z.object({ text: z.string(), references: z.array(ulidSchema).default([]) });
export type SendChatMessageRequestDto = z.infer<typeof sendChatMessageRequestSchema>;

/** `202` of POST …/chat/messages: the started AI request and the id of the saved question. */
export const sendChatMessageResponseSchema = z.object({ requestId: ulidSchema, messageId: ulidSchema });
export type SendChatMessageResponseDto = z.infer<typeof sendChatMessageResponseSchema>;

/** POST /api/plans/:planId/nodes/:nodeId/chat/resend: the question of the planner to send again; `202` as for sending. */
export const resendChatMessageRequestSchema = z.object({ messageId: ulidSchema });
export type ResendChatMessageRequestDto = z.infer<typeof resendChatMessageRequestSchema>;

/** The answer to one question: the positions of the chosen options, from 0, or an own answer of the planner (#560). */
const answerSchema = z.strictObject({ selected: z.array(z.number().int()), own: z.string().nullable() });
export type AnswerDto = z.infer<typeof answerSchema>;

/**
 * POST /api/plans/:planId/nodes/:nodeId/chat/answers (#558): one answer for each of the open questions `questionsId`, in
 * their order, null if the planner skipped it (#561); `202` as for sending a message.
 */
export const sendAnswersRequestSchema = z.strictObject({ questionsId: ulidSchema, answers: z.array(answerSchema.nullable()) });
export type SendAnswersRequestDto = z.infer<typeof sendAnswersRequestSchema>;

// F-09 (sub-item suggestions, TechSpec 2.9)

/**
 * An open suggestion of a node (TechSpec 2.9, 3.3): kept by the instance and shown in every window (REQ-071).
 * `similarNode`: the existing node it may duplicate, with its number and title of now (#529).
 */
export const suggestionSchema = z.object({
  suggestionId: ulidSchema,
  title: z.string(),
  objective: z.string(),
  similarNode: z.object({ number: z.string(), title: z.string() }).nullable(),
});
export type SuggestionDto = z.infer<typeof suggestionSchema>;

/** POST /api/plans/:planId/nodes/:nodeId/suggestions/request: only `{}`. */
export const requestSuggestionsRequestSchema = z.strictObject({});
export type RequestSuggestionsRequestDto = z.infer<typeof requestSuggestionsRequestSchema>;

/** `202` of POST …/suggestions/request: the started AI request. */
export const requestSuggestionsResponseSchema = z.object({ requestId: ulidSchema });
export type RequestSuggestionsResponseDto = z.infer<typeof requestSuggestionsResponseSchema>;

/**
 * POST /api/plans/:planId/nodes/:nodeId/suggestions/accept: at least one entry, each with the title and objective of
 * the card as shown in the window; the titles are checked with `titleRule` (`422` with `items[<i>].title`).
 */
export const acceptSuggestionsRequestSchema = z.object({
  items: z.array(z.object({ suggestionId: z.string(), title: z.string(), objective: z.string() })).min(1),
});
export type AcceptSuggestionsRequestDto = z.infer<typeof acceptSuggestionsRequestSchema>;

/** `201` of POST …/suggestions/accept: the new nodes in the order of the entries, the whole new tree, the open rest. */
export const acceptSuggestionsResponseSchema = z.object({
  created: z.array(z.object({ nodeId: ulidSchema, number: z.string().nullable(), title: z.string() })),
  tree: z.array(treeNodeSchema),
  remaining: z.array(suggestionSchema),
});
export type AcceptSuggestionsResponseDto = z.infer<typeof acceptSuggestionsResponseSchema>;

/** POST /api/plans/:planId/nodes/:nodeId/suggestions/discard: the suggestions to discard; unknown ones are ignored. */
export const discardSuggestionsRequestSchema = z.object({ suggestionIds: z.array(z.string()) });
export type DiscardSuggestionsRequestDto = z.infer<typeof discardSuggestionsRequestSchema>;

/** `200` of POST …/suggestions/discard: the open rest of the suggestions of the node. */
export const discardSuggestionsResponseSchema = z.object({ remaining: z.array(suggestionSchema) });
export type DiscardSuggestionsResponseDto = z.infer<typeof discardSuggestionsResponseSchema>;

// F-08 (show context, TechSpec 2.8)

/**
 * GET /api/plans/:planId/nodes/:nodeId/context: the context file of the next chat message of the node (REQ-036), and the
 * outline of the whole plan with whether it goes with that message (#527). `currentResult`: the same for the node's own
 * result (#546). `references`: the referenced nodes that go with it because of earlier messages, null if none do (#534).
 */
export const contextPreviewSchema = z.object({
  text: z.string(),
  sessionMode: z.enum(["resume", "new"]),
  includesHistory: z.boolean(),
  outline: z.object({ text: z.string(), sent: z.boolean() }),
  currentResult: z.object({ text: z.string(), sent: z.boolean() }),
  references: z.string().nullable(),
});
export type ContextPreviewDto = z.infer<typeof contextPreviewSchema>;

// F-04/F-05 (node detail, TechSpec 2.5)

/** The current result of a node: its latest version (TechSpec 2.5, 3.1). */
export const resultSchema = z.object({
  versionId: ulidSchema,
  status: z.enum(["concept", "fixed"]),
  content: z.string(),
  savedAt: isoTimestampSchema,
});
export type ResultDto = z.infer<typeof resultSchema>;

/** Backflow note of a node (TechSpec 2.5, REQ-046): children fixed after its latest version, in tree order. */
export const backflowSchema = z.array(z.object({ nodeId: ulidSchema, number: z.string(), title: z.string() }));
export type BackflowDto = z.infer<typeof backflowSchema>;

/** `resultLock` of a node from the view of the asking window (TechSpec 2.5 "Bearbeitungssperre"). */
export const resultLockSchema = z.enum(["free", "mine", "other_window", "summary_running"]);
export type ResultLockDto = z.infer<typeof resultLockSchema>;

/** GET /api/plans/:planId/nodes/:nodeId */
export const nodeDetailSchema = z.object({
  node: z.object({
    id: ulidSchema,
    parentId: ulidSchema.nullable(),
    depth: z.number().int().min(0),
    number: z.string().nullable(),
    title: z.string(),
    objective: z.string(),
  }),
  result: resultSchema.nullable(),
  backflow: backflowSchema,
  chat: chatViewSchema,
  aiDraft: z.object({ draftId: ulidSchema, content: z.string(), createdAt: isoTimestampSchema }).nullable(),
  suggestions: z.array(suggestionSchema).nullable(),
  resultLock: resultLockSchema,
  aiRequest: aiRequestInfoSchema.nullable(),
  readOnly: readOnlyInfoSchema.nullable(),
});
export type NodeDetailDto = z.infer<typeof nodeDetailSchema>;

// F-05 (results, TechSpec 2.5)

/**
 * POST /api/plans/:planId/nodes/:nodeId/results (TechSpec 2.5 "Speichern"): `content` is checked with
 * `nonEmptyTextRule` and saved unchanged; `basis` says where the edited text started (saved result, AI draft or empty)
 * and `aiDraftId` names the AI draft it started from.
 */
export const saveResultRequestSchema = z.object({
  status: z.enum(["concept", "fixed"]),
  content: z.string(),
  basis: z.enum(["saved", "ai_draft", "empty"]),
  aiDraftId: z.string().nullable(),
});
export type SaveResultRequestDto = z.infer<typeof saveResultRequestSchema>;

/** `201` of the save: the new current result, the backflow note of the node and the whole new tree in tree order. */
export const saveResultResponseSchema = z.object({ result: resultSchema, backflow: backflowSchema, tree: z.array(treeNodeSchema) });
export type SaveResultResponseDto = z.infer<typeof saveResultResponseSchema>;

/**
 * POST /api/plans/:planId/nodes/:nodeId/result-lock (TechSpec 2.5 "Sperre holen nach Zweck"): takes the lock for a
 * purpose: `edit`, `review_ai_draft` with the id of the shown AI draft, or `adopt` (2.17) with the id of the AI draft
 * the planner confirmed to discard (`null` without confirmation); `{}` counts as `edit`.
 */
export const acquireResultLockRequestSchema = z.union([
  z.strictObject({ purpose: z.literal("edit").default("edit") }),
  z.strictObject({ purpose: z.literal("review_ai_draft"), aiDraftId: z.string() }),
  z.strictObject({ purpose: z.literal("adopt"), discardAiDraftId: z.string().nullable() }),
]);
export type AcquireResultLockRequestDto = z.infer<typeof acquireResultLockRequestSchema>;

/**
 * `200` of POST …/result-lock (`mine`) and of GET …/result-lock ("Check again", the current view of the window).
 */
export const resultLockResponseSchema = z.object({ resultLock: resultLockSchema });
export type ResultLockResponseDto = z.infer<typeof resultLockResponseSchema>;

/**
 * Details of `409 result_locked` (TechSpec 2.0, 2.5): the lock is held by another window or a summary runs;
 * `this_window`: the asking window holds it itself, only for applying a proposed change (#547).
 */
export const resultLockedDetailsSchema = z.object({ reason: z.enum(["other_window", "summary_running", "this_window"]) });
export type ResultLockedDetailsDto = z.infer<typeof resultLockedDetailsSchema>;

/**
 * DELETE /api/plans/:planId/nodes/:nodeId/result-lock (TechSpec 2.5 "Verwerfen auf dem Server"): ends an edit;
 * `discardAiDraftId` names the AI draft the discarded edit started from, which is then removed.
 */
export const releaseResultLockRequestSchema = z.object({ discardAiDraftId: z.string().nullable() });
export type ReleaseResultLockRequestDto = z.infer<typeof releaseResultLockRequestSchema>;

export const releaseResultLockResponseSchema = z.object({});
export type ReleaseResultLockResponseDto = Record<string, never>;

/** POST /api/plans/:planId/nodes/:nodeId/result-changes/:id/apply (#547): only `{}`. */
export const applyResultChangeRequestSchema = z.strictObject({});

/** `200` of applying a proposed change: as for saving a result, with the chat of the node after it. */
export const applyResultChangeResponseSchema = saveResultResponseSchema.extend({ chat: chatViewSchema });
export type ApplyResultChangeResponseDto = z.infer<typeof applyResultChangeResponseSchema>;

/** POST /api/plans/:planId/nodes/:nodeId/result-changes/:id/discard (#547): only `{}`. */
export const discardResultChangeRequestSchema = z.strictObject({});

/** `200` of discarding a proposed change: the chat of the node after it. */
export const discardResultChangeResponseSchema = z.object({ chat: chatViewSchema });
export type DiscardResultChangeResponseDto = z.infer<typeof discardResultChangeResponseSchema>;

// F-10 (summary, TechSpec 2.10)

/** POST /api/plans/:planId/nodes/:nodeId/summary/request: `replaceConfirmed` allows replacing an existing AI draft. */
export const requestSummaryRequestSchema = z.object({ replaceConfirmed: z.boolean() });
export type RequestSummaryRequestDto = z.infer<typeof requestSummaryRequestSchema>;

/** `202` of POST …/summary/request: the started AI request. */
export const requestSummaryResponseSchema = z.object({ requestId: ulidSchema });
export type RequestSummaryResponseDto = z.infer<typeof requestSummaryResponseSchema>;

// F-11 (data notice, TechSpec 2.11)

/** `200` of GET /api/consent: whether the data notice is confirmed in this project folder. */
export const consentSchema = z.object({ confirmed: z.boolean() });
export type ConsentDto = z.infer<typeof consentSchema>;

/** PUT /api/consent: only `{confirmed: true}`; anything else is `400 bad_request` (a confirmation is never withdrawn). */
export const confirmConsentRequestSchema = z.strictObject({ confirmed: z.literal(true) });
export type ConfirmConsentRequestDto = z.infer<typeof confirmConsentRequestSchema>;

/** `200` of PUT /api/consent. */
export const confirmConsentResponseSchema = z.object({ confirmed: z.literal(true) });
export type ConfirmConsentResponseDto = z.infer<typeof confirmConsentResponseSchema>;

// F-13 (export, TechSpec 2.13)

/** POST /api/plans/:planId/export: only `{}`. */
export const exportPlanRequestSchema = z.strictObject({});
export type ExportPlanRequestDto = z.infer<typeof exportPlanRequestSchema>;

/** `200` of POST …/export: `.ramifold/plans/<planId>/PLAN.md` relative to the project folder, and the export time. */
export const exportPlanResponseSchema = z.object({ relativePath: z.string().min(1), exportedAt: isoTimestampSchema });
export type ExportPlanResponseDto = z.infer<typeof exportPlanResponseSchema>;
