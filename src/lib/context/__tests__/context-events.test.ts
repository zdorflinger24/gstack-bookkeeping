import { describe, it, expect, vi, beforeEach } from "vitest";
import { emitContextEvent } from "../emit";
import {
  contextEventInputSchema,
  aiMetadataSchema,
  transactionCategorizedPayload,
  aiSuggestionGeneratedPayload,
  aiSuggestionAcceptedPayload,
  aiSuggestionRejectedPayload,
  BOOKKEEPING_EVENT_SCHEMAS,
} from "../schemas";

// =============================================================================
// Mock DB
// =============================================================================

function createMockDb() {
  const insertedRows: Record<string, unknown>[] = [];
  return {
    insertedRows,
    insert: () => ({
      values: (data: Record<string, unknown>) => {
        insertedRows.push(data);
        return {
          returning: () =>
            Promise.resolve([{ ...data, id: "mock-uuid-1234" }]),
        };
      },
    }),
  };
}

// =============================================================================
// contextEventInputSchema
// =============================================================================

describe("contextEventInputSchema", () => {
  const validInput = {
    source: "bookkeeping",
    category: "user_action" as const,
    eventType: "transaction_categorized",
    actorType: "user" as const,
    actorId: "user-123",
    entityType: "transaction",
    entityId: "tx-456",
    payload: { transactionId: "tx-456", category: "office_supplies" },
  };

  it("accepts valid input", () => {
    const result = contextEventInputSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it("defaults ttlDays to 90", () => {
    const result = contextEventInputSchema.parse(validInput);
    expect(result.ttlDays).toBe(90);
  });

  it("accepts custom ttlDays", () => {
    const result = contextEventInputSchema.parse({ ...validInput, ttlDays: 365 });
    expect(result.ttlDays).toBe(365);
  });

  it("rejects empty source", () => {
    const result = contextEventInputSchema.safeParse({ ...validInput, source: "" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid category", () => {
    const result = contextEventInputSchema.safeParse({
      ...validInput,
      category: "invalid_cat",
    });
    expect(result.success).toBe(false);
  });

  it("accepts all valid categories", () => {
    for (const cat of ["user_action", "ai_decision", "domain_event", "system"]) {
      const result = contextEventInputSchema.safeParse({
        ...validInput,
        category: cat,
      });
      expect(result.success).toBe(true);
    }
  });

  it("accepts all valid actorTypes", () => {
    for (const actor of ["user", "ai", "agent", "system"]) {
      const result = contextEventInputSchema.safeParse({
        ...validInput,
        actorType: actor,
      });
      expect(result.success).toBe(true);
    }
  });

  it("rejects invalid actorType", () => {
    const result = contextEventInputSchema.safeParse({
      ...validInput,
      actorType: "robot",
    });
    expect(result.success).toBe(false);
  });

  it("accepts null actorId", () => {
    const result = contextEventInputSchema.safeParse({
      ...validInput,
      actorId: null,
    });
    expect(result.success).toBe(true);
  });

  it("accepts missing optional fields", () => {
    const result = contextEventInputSchema.safeParse({
      source: "bookkeeping",
      category: "system",
      eventType: "startup",
      actorType: "system",
      payload: {},
    });
    expect(result.success).toBe(true);
  });
});

// =============================================================================
// aiMetadataSchema
// =============================================================================

describe("aiMetadataSchema", () => {
  it("accepts full metadata", () => {
    const result = aiMetadataSchema.safeParse({
      model: "claude-sonnet-4-6",
      confidenceScore: 0.92,
      inputTokens: 150,
      outputTokens: 50,
      latencyMs: 234,
    });
    expect(result.success).toBe(true);
  });

  it("accepts empty metadata", () => {
    const result = aiMetadataSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("rejects confidenceScore above 1", () => {
    const result = aiMetadataSchema.safeParse({ confidenceScore: 1.5 });
    expect(result.success).toBe(false);
  });

  it("rejects confidenceScore below 0", () => {
    const result = aiMetadataSchema.safeParse({ confidenceScore: -0.1 });
    expect(result.success).toBe(false);
  });

  it("rejects negative inputTokens", () => {
    const result = aiMetadataSchema.safeParse({ inputTokens: -10 });
    expect(result.success).toBe(false);
  });

  it("rejects negative latencyMs", () => {
    const result = aiMetadataSchema.safeParse({ latencyMs: -1 });
    expect(result.success).toBe(false);
  });
});

// =============================================================================
// Bookkeeping Event Payload Schemas
// =============================================================================

describe("transactionCategorizedPayload", () => {
  it("accepts valid categorization", () => {
    const result = transactionCategorizedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      category: "office_supplies",
      previousCategory: "uncategorized",
      method: "manual",
    });
    expect(result.success).toBe(true);
  });

  it("accepts all valid methods", () => {
    for (const method of ["manual", "ai_suggested", "rule_based"]) {
      const result = transactionCategorizedPayload.safeParse({
        transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        category: "rent",
        method,
      });
      expect(result.success).toBe(true);
    }
  });

  it("rejects invalid method", () => {
    const result = transactionCategorizedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      category: "rent",
      method: "magic",
    });
    expect(result.success).toBe(false);
  });

  it("rejects missing transactionId", () => {
    const result = transactionCategorizedPayload.safeParse({
      category: "rent",
      method: "manual",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty category", () => {
    const result = transactionCategorizedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      category: "",
      method: "manual",
    });
    expect(result.success).toBe(false);
  });
});

describe("aiSuggestionGeneratedPayload", () => {
  it("accepts valid suggestion with alternatives", () => {
    const result = aiSuggestionGeneratedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "office_supplies",
      confidence: 0.92,
      alternativeSuggestions: [
        { category: "equipment", confidence: 0.65 },
        { category: "miscellaneous", confidence: 0.12 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("accepts suggestion without alternatives", () => {
    const result = aiSuggestionGeneratedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "office_supplies",
      confidence: 0.85,
    });
    expect(result.success).toBe(true);
  });

  it("rejects confidence above 1", () => {
    const result = aiSuggestionGeneratedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "rent",
      confidence: 1.5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects confidence below 0", () => {
    const result = aiSuggestionGeneratedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "rent",
      confidence: -0.1,
    });
    expect(result.success).toBe(false);
  });
});

describe("aiSuggestionAcceptedPayload", () => {
  it("accepts valid acceptance", () => {
    const result = aiSuggestionAcceptedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "office_supplies",
      confidence: 0.92,
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing suggestedCategory", () => {
    const result = aiSuggestionAcceptedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      confidence: 0.92,
    });
    expect(result.success).toBe(false);
  });
});

describe("aiSuggestionRejectedPayload", () => {
  it("accepts valid rejection with user's choice", () => {
    const result = aiSuggestionRejectedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "office_supplies",
      confidence: 0.72,
      userChosenCategory: "equipment",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing userChosenCategory", () => {
    const result = aiSuggestionRejectedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "office_supplies",
      confidence: 0.72,
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty userChosenCategory", () => {
    const result = aiSuggestionRejectedPayload.safeParse({
      transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      suggestedCategory: "office_supplies",
      confidence: 0.72,
      userChosenCategory: "",
    });
    expect(result.success).toBe(false);
  });
});

// =============================================================================
// Event Schema Registry
// =============================================================================

describe("BOOKKEEPING_EVENT_SCHEMAS registry", () => {
  it("has schemas for all Phase 1 events", () => {
    expect(BOOKKEEPING_EVENT_SCHEMAS).toHaveProperty("transaction_categorized");
    expect(BOOKKEEPING_EVENT_SCHEMAS).toHaveProperty("ai_suggestion_generated");
    expect(BOOKKEEPING_EVENT_SCHEMAS).toHaveProperty("ai_suggestion_accepted");
    expect(BOOKKEEPING_EVENT_SCHEMAS).toHaveProperty("ai_suggestion_rejected");
  });

  it("has exactly 4 event schemas (Phase 1 guardrail)", () => {
    expect(Object.keys(BOOKKEEPING_EVENT_SCHEMAS)).toHaveLength(4);
  });
});

// =============================================================================
// emitContextEvent
// =============================================================================

describe("emitContextEvent", () => {
  let mockDb: ReturnType<typeof createMockDb>;

  beforeEach(() => {
    mockDb = createMockDb();
  });

  it("inserts a valid event and returns an id", async () => {
    const result = await emitContextEvent(mockDb, {
      source: "bookkeeping",
      category: "user_action",
      eventType: "transaction_categorized",
      actorType: "user",
      actorId: "user-123",
      entityType: "transaction",
      entityId: "tx-456",
      payload: {
        transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        category: "office_supplies",
        previousCategory: null,
        method: "manual",
      },
    });

    expect(result).toHaveProperty("id");
    expect(mockDb.insertedRows).toHaveLength(1);
  });

  it("sets correct fields on the inserted row", async () => {
    await emitContextEvent(mockDb, {
      source: "bookkeeping",
      category: "ai_decision",
      eventType: "ai_suggestion_generated",
      actorType: "ai",
      actorId: null,
      entityType: "transaction",
      entityId: "tx-789",
      payload: {
        transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        suggestedCategory: "rent",
        confidence: 0.95,
      },
      aiMetadata: {
        model: "claude-sonnet-4-6",
        confidenceScore: 0.95,
        latencyMs: 150,
      },
    });

    const row = mockDb.insertedRows[0];
    expect(row.source).toBe("bookkeeping");
    expect(row.category).toBe("ai_decision");
    expect(row.eventType).toBe("ai_suggestion_generated");
    expect(row.actorType).toBe("ai");
    expect(row.actorId).toBeNull();
    expect(row.entityType).toBe("transaction");
    expect(row.relevanceScore).toBe(100);
    expect(row.ttlDays).toBe(90);
    expect(row.expiresAt).toBeInstanceOf(Date);
    expect(row.aiMetadata).toEqual({
      model: "claude-sonnet-4-6",
      confidenceScore: 0.95,
      latencyMs: 150,
    });
  });

  it("computes expiresAt based on ttlDays", async () => {
    const before = new Date();

    await emitContextEvent(mockDb, {
      source: "bookkeeping",
      category: "user_action",
      eventType: "transaction_categorized",
      actorType: "user",
      payload: {
        transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        category: "rent",
        method: "manual",
      },
      ttlDays: 30,
    });

    const row = mockDb.insertedRows[0];
    const expiresAt = row.expiresAt as Date;
    const expectedMin = new Date(before);
    expectedMin.setDate(expectedMin.getDate() + 29); // allow 1-day tolerance
    expect(expiresAt.getTime()).toBeGreaterThan(expectedMin.getTime());
  });

  it("throws on invalid base input", async () => {
    await expect(
      emitContextEvent(mockDb, {
        source: "",
        category: "user_action",
        eventType: "test",
        actorType: "user",
        payload: {},
      })
    ).rejects.toThrow();
  });

  it("throws on invalid event-specific payload", async () => {
    await expect(
      emitContextEvent(mockDb, {
        source: "bookkeeping",
        category: "user_action",
        eventType: "transaction_categorized",
        actorType: "user",
        payload: {
          // Missing required fields: transactionId, category, method
          wrongField: "wrong",
        },
      })
    ).rejects.toThrow();
  });

  it("allows unregistered event types with any payload", async () => {
    const result = await emitContextEvent(mockDb, {
      source: "bookkeeping",
      category: "system",
      eventType: "custom_unregistered_event",
      actorType: "system",
      payload: { anything: "goes", nested: { ok: true } },
    });

    expect(result).toHaveProperty("id");
    expect(mockDb.insertedRows).toHaveLength(1);
  });

  it("sets aiMetadata to null when not provided", async () => {
    await emitContextEvent(mockDb, {
      source: "bookkeeping",
      category: "user_action",
      eventType: "transaction_categorized",
      actorType: "user",
      payload: {
        transactionId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        category: "rent",
        method: "manual",
      },
    });

    const row = mockDb.insertedRows[0];
    expect(row.aiMetadata).toBeNull();
  });
});
