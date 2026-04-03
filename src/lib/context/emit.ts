import { contextEvents } from "@/db/schema";
import {
  contextEventInputSchema,
  BOOKKEEPING_EVENT_SCHEMAS,
  type ContextEventInput,
} from "./schemas";

type DbLike = {
  insert: (table: typeof contextEvents) => {
    values: (data: Record<string, unknown>) => {
      returning: () => Promise<Array<Record<string, unknown>>>;
    };
  };
};

/**
 * Emit a context event to the context_events table.
 * Validates the input and payload schema at emit time.
 * Fire-and-forget by default (caller can await for critical events).
 */
export async function emitContextEvent(
  db: DbLike,
  input: ContextEventInput
): Promise<{ id: string }> {
  // Validate base input
  const validated = contextEventInputSchema.parse(input);

  // Validate payload against event-specific schema if registered
  const payloadSchema = BOOKKEEPING_EVENT_SCHEMAS[validated.eventType];
  if (payloadSchema) {
    payloadSchema.parse(validated.payload);
  }

  // Compute expiresAt
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + validated.ttlDays);

  const [row] = await db
    .insert(contextEvents)
    .values({
      source: validated.source,
      category: validated.category,
      eventType: validated.eventType,
      actorType: validated.actorType,
      actorId: validated.actorId ?? null,
      entityType: validated.entityType ?? null,
      entityId: validated.entityId ?? null,
      payload: validated.payload,
      aiMetadata: validated.aiMetadata ?? null,
      relevanceScore: 100,
      ttlDays: validated.ttlDays,
      expiresAt,
    })
    .returning();

  return { id: row.id as string };
}
