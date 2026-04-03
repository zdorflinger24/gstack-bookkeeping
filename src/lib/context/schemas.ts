import { z } from "zod";

// ─── Base Event Schema ──────────────────────────────────

export const aiMetadataSchema = z.object({
  model: z.string().optional(),
  confidenceScore: z.number().min(0).max(1).optional(),
  inputTokens: z.number().int().min(0).optional(),
  outputTokens: z.number().int().min(0).optional(),
  latencyMs: z.number().min(0).optional(),
});

export type AiMetadata = z.infer<typeof aiMetadataSchema>;

export const contextEventInputSchema = z.object({
  source: z.string().min(1),
  category: z.enum(["user_action", "ai_decision", "domain_event", "system"]),
  eventType: z.string().min(1),
  actorType: z.enum(["user", "ai", "agent", "system"]),
  actorId: z.string().nullable().optional(),
  entityType: z.string().nullable().optional(),
  entityId: z.string().nullable().optional(),
  payload: z.record(z.string(), z.any()),
  aiMetadata: aiMetadataSchema.nullable().optional(),
  ttlDays: z.number().int().min(1).default(90),
});

export type ContextEventInput = z.infer<typeof contextEventInputSchema>;

// ─── Bookkeeping Event Schemas (Phase 1: Top-3) ────────

export const transactionCategorizedPayload = z.object({
  transactionId: z.string().uuid(),
  category: z.string().min(1),
  previousCategory: z.string().nullable().optional(),
  method: z.enum(["manual", "ai_suggested", "rule_based"]),
});

export const aiSuggestionGeneratedPayload = z.object({
  transactionId: z.string().uuid(),
  suggestedCategory: z.string().min(1),
  confidence: z.number().min(0).max(1),
  alternativeSuggestions: z.array(z.object({
    category: z.string(),
    confidence: z.number(),
  })).optional(),
});

export const aiSuggestionAcceptedPayload = z.object({
  transactionId: z.string().uuid(),
  suggestedCategory: z.string().min(1),
  confidence: z.number().min(0).max(1),
});

export const aiSuggestionRejectedPayload = z.object({
  transactionId: z.string().uuid(),
  suggestedCategory: z.string().min(1),
  confidence: z.number().min(0).max(1),
  userChosenCategory: z.string().min(1),
});

// Registry of event types → payload schemas
export const BOOKKEEPING_EVENT_SCHEMAS: Record<string, z.ZodType> = {
  transaction_categorized: transactionCategorizedPayload,
  ai_suggestion_generated: aiSuggestionGeneratedPayload,
  ai_suggestion_accepted: aiSuggestionAcceptedPayload,
  ai_suggestion_rejected: aiSuggestionRejectedPayload,
};
