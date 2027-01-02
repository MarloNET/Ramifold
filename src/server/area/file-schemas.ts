import { generateKeyBetween } from "fractional-indexing";
import { z } from "zod";
import { questionSchema } from "../../shared/api-schemas";
import { CAUSE_CODES } from "../../shared/codes";
import { nonEmptyTextRule } from "../../shared/validation-rules";

// zod schemas of the files in the Ramifold area (TechSpec 3.1).

const isoTimestampSchema = z.iso.datetime({ precision: 3 });
const ulidSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/);
const formatSchema = z.number().int().min(1);

/** `.ramifold/area.json`; a format above 1 is valid JSON but stops the start (TERM-011). */
export const areaFileSchema = z.object({
  format: formatSchema,
  createdAt: isoTimestampSchema,
});
export type AreaFile = z.infer<typeof areaFileSchema>;

/** `plans/<planId>/plan.json` */
export const planFileSchema = z.object({
  format: formatSchema,
  id: ulidSchema,
  createdAt: isoTimestampSchema,
  profile: z.literal("software"),
});
export type PlanFile = z.infer<typeof planFileSchema>;

/**
 * Position key of a node (TechSpec 3.1 `position`, v0.19 N-17): characters 0-9A-Za-z and accepted by
 * `fractional-indexing`. Its format check is not exported; `generateKeyBetween(key, null)` throws exactly for an invalid
 * format, but does not check the characters after the integer part (`a0-`), so the character set stays.
 */
export const positionKeySchema = z
  .string()
  .regex(/^[0-9A-Za-z]+$/)
  .refine((key) => {
    try {
      generateKeyBetween(key, null);
      return true;
    } catch {
      return false;
    }
  });

/** `plans/<planId>/nodes/<nodeId>.json`; unknown fields are kept (REQ-065). */
export const nodeFileSchema = z.looseObject({
  id: ulidSchema,
  parentId: ulidSchema.nullable(),
  position: positionKeySchema,
  title: z.string(),
  objective: z.string(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type NodeFile = z.infer<typeof nodeFileSchema>;

/** `plans/<planId>/results/<nodeId>/<versionId>.json` (only created, never changed). */
export const resultVersionFileSchema = z.looseObject({
  id: ulidSchema,
  nodeId: ulidSchema,
  status: z.enum(["concept", "fixed"]),
  content: z.string().refine((content) => nonEmptyTextRule(content).valid),
  createdAt: isoTimestampSchema,
  /** The change proposed by the AI (`result_change` in the chat) that this version comes from (#547). */
  change: z.looseObject({ id: ulidSchema, kind: z.enum(["apply", "edit", "undo"]) }).optional(),
});
export type ResultVersionFile = z.infer<typeof resultVersionFileSchema>;

/** First line of `plans/<planId>/chats/<chatId>.jsonl`: assigns the chat to its node. */
export const chatHeaderLineSchema = z.looseObject({
  t: z.literal("chat"),
  id: ulidSchema,
  nodeId: ulidSchema,
  createdAt: isoTimestampSchema,
});
export type ChatHeaderLine = z.infer<typeof chatHeaderLineSchema>;

/**
 * A node a question refers to, with its result version at that time; null without a result (#534). A question also has
 * the title at that time, which names the node after it was deleted (#537).
 */
export const nodeReferenceSchema = z.looseObject({ nodeId: ulidSchema, resultVersionId: ulidSchema.nullable(), title: z.string().optional() });
export type NodeReference = z.infer<typeof nodeReferenceSchema>;

/** The event lines after the header; lines with an unknown `t` are ignored when read (REQ-065). */
export const chatEventLineSchema = z.discriminatedUnion("t", [
  z.looseObject({
    t: z.literal("planner_message"),
    id: ulidSchema,
    text: z.string(),
    references: z.array(nodeReferenceSchema).optional(),
    /** `id` of the `questions` that this message answers (#558). */
    answersTo: ulidSchema.optional(),
    at: isoTimestampSchema,
  }),
  z.looseObject({
    t: z.literal("planner_status"),
    id: ulidSchema,
    status: z.enum(["sent", "not_sent"]),
    cause: z.enum(CAUSE_CODES).optional(),
    at: isoTimestampSchema,
  }),
  z.looseObject({
    t: z.literal("ai_start"),
    id: ulidSchema,
    replyTo: ulidSchema,
    sessionRebuilt: z.boolean(),
    /** Only when a question with references was sent again: replaces the versions of the question. */
    references: z.array(nodeReferenceSchema).optional(),
    at: isoTimestampSchema,
  }),
  z.looseObject({ t: z.literal("ai_text"), id: ulidSchema, text: z.string() }),
  z.looseObject({
    t: z.literal("ai_end"),
    id: ulidSchema,
    status: z.enum(["complete", "incomplete", "aborted"]),
    cause: z.enum(CAUSE_CODES).optional(),
    at: isoTimestampSchema,
  }),
  /** Questions of an answer to the planner (#558), written together with its `ai_end`. */
  z.looseObject({
    t: z.literal("questions"),
    id: ulidSchema,
    answerId: ulidSchema,
    questions: z.array(questionSchema),
    at: isoTimestampSchema,
  }),
  /** A change of the node's result proposed with an answer (#547); `baseVersionId`: the result it was made for. */
  z.looseObject({
    t: z.literal("result_change"),
    id: ulidSchema,
    answerId: ulidSchema,
    mode: z.enum(["review", "auto"]),
    baseVersionId: ulidSchema.nullable(),
    content: z.string(),
    at: isoTimestampSchema,
  }),
  /** `id` of the `result_change`; an applied one has no such line, its result version names it in `change`. */
  z.looseObject({
    t: z.literal("result_change_end"),
    id: ulidSchema,
    status: z.enum(["discarded", "undone"]),
    at: isoTimestampSchema,
  }),
]);
export type ChatEventLine = z.infer<typeof chatEventLineSchema>;

/** Values of `t` with a known meaning after the header line. */
export const CHAT_EVENT_TYPES: readonly string[] = [
  "planner_message",
  "planner_status",
  "ai_start",
  "ai_text",
  "ai_end",
  "questions",
  "result_change",
  "result_change_end",
];

// Machine-local files in `.ramifold/local/` (TechSpec 3.2).

/** A session id that does not match counts as missing and is never passed to Claude Code (TechSpec 2.6, 3.2). */
export const SESSION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

const knownReferencesSchema = z.record(
  ulidSchema,
  z.object({ number: z.string(), fingerprint: z.string().regex(/^[0-9a-f]{64}$/).optional() }),
);
/** Per referenced node the number last given to the AI and, if the session knows its content, the fingerprint of it (#534). */
export type KnownReferences = z.infer<typeof knownReferencesSchema>;

/**
 * One entry of `sessions.json`. `knownThroughMessageId` may be missing (entry from a state before v0.10: the session
 * does not know the chat), `outlineFingerprint` and `resultFingerprint` too (it is not certain which plan outline,
 * #527, or which own result, #546, the session knows);
 * without `knownReferences` it knows no referenced node (#534);
 * unknown fields are allowed (TechSpec 2.8).
 */
export const sessionEntrySchema = z.looseObject({
  agent: z.string(),
  sessionId: z.string().regex(SESSION_ID_PATTERN),
  contextFingerprint: z.string().regex(/^[0-9a-f]{64}$/),
  outlineFingerprint: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  resultFingerprint: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  knownReferences: knownReferencesSchema.optional(),
  historyThroughMessageId: ulidSchema.nullable(),
  knownThroughMessageId: ulidSchema.optional(),
  updatedAt: isoTimestampSchema,
});
export type SessionEntry = z.infer<typeof sessionEntrySchema>;

/** `local/sessions.json`: entries per chat id; each entry is checked on its own when read. */
export const sessionsFileSchema = z.looseObject({ sessions: z.record(z.string(), z.unknown()) });

/**
 * `local/consent.json` (TechSpec 3.2, 2.11): the planner confirmed the data notice in this project folder. Unknown fields
 * are allowed.
 */
export const consentFileSchema = z.looseObject({
  confirmedAt: isoTimestampSchema,
  noticeVersion: z.number().int().min(1),
});
export type ConsentFile = z.infer<typeof consentFileSchema>;

/** `.ramifold/local/instance.lock` (TechSpec 3.2) */
export const instanceLockFileSchema = z.object({
  pid: z.number().int().positive(),
  port: z.number().int().min(1).max(65535),
  instanceId: z.uuid(),
  projectFolder: z.string().min(1),
  startedAt: isoTimestampSchema,
});
export type InstanceLockFile = z.infer<typeof instanceLockFileSchema>;
