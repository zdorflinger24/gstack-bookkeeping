import { z } from "zod";
import { eq, and, isNull, desc, sql, gte, lte } from "drizzle-orm";
import Decimal from "decimal.js";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc/trpc";
import { transactions, transactionLines, accounts } from "@/db/schema";

const lineSchema = z.object({
  accountId: z.string().uuid(),
  amount: z.string().refine(
    (v) => {
      try {
        return new Decimal(v).greaterThan(0);
      } catch {
        return false;
      }
    },
    { message: "Amount must be a positive number" }
  ),
  type: z.enum(["debit", "credit"]),
});

const transactionInput = z.object({
  date: z.string().datetime(),
  description: z.string().min(1).max(1000),
  lines: z.array(lineSchema).min(2),
});

function validateDoubleEntry(lines: z.infer<typeof lineSchema>[]) {
  let totalDebits = new Decimal(0);
  let totalCredits = new Decimal(0);

  for (const line of lines) {
    const amount = new Decimal(line.amount);
    if (line.type === "debit") {
      totalDebits = totalDebits.plus(amount);
    } else {
      totalCredits = totalCredits.plus(amount);
    }
  }

  if (!totalDebits.equals(totalCredits)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Debits (${totalDebits.toFixed(4)}) must equal credits (${totalCredits.toFixed(4)})`,
    });
  }
}

export const transactionsRouter = router({
  list: protectedProcedure
    .input(
      z
        .object({
          startDate: z.string().datetime().optional(),
          endDate: z.string().datetime().optional(),
          search: z.string().optional(),
          limit: z.number().min(1).max(100).default(50),
          offset: z.number().min(0).default(0),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const conditions = [
        eq(transactions.companyId, ctx.companyId),
        isNull(transactions.deletedAt),
      ];

      if (input?.startDate) {
        conditions.push(gte(transactions.date, new Date(input.startDate)));
      }
      if (input?.endDate) {
        conditions.push(lte(transactions.date, new Date(input.endDate)));
      }

      const where = and(...conditions);

      const results = await ctx.db
        .select()
        .from(transactions)
        .where(where)
        .orderBy(desc(transactions.date))
        .limit(input?.limit ?? 50)
        .offset(input?.offset ?? 0);

      // Fetch lines for each transaction
      const txIds = results.map((t) => t.id);
      const lines =
        txIds.length > 0
          ? await ctx.db
              .select({
                id: transactionLines.id,
                transactionId: transactionLines.transactionId,
                accountId: transactionLines.accountId,
                accountName: accounts.name,
                accountCode: accounts.code,
                amount: transactionLines.amount,
                type: transactionLines.type,
              })
              .from(transactionLines)
              .innerJoin(accounts, eq(transactionLines.accountId, accounts.id))
              .where(
                sql`${transactionLines.transactionId} IN (${sql.join(
                  txIds.map((id) => sql`${id}`),
                  sql`, `
                )})`
              )
          : [];

      return results.map((tx) => ({
        ...tx,
        lines: lines.filter((l) => l.transactionId === tx.id),
      }));
    }),

  getById: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [tx] = await ctx.db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.id, input.id),
            eq(transactions.companyId, ctx.companyId),
            isNull(transactions.deletedAt)
          )
        )
        .limit(1);

      if (!tx) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const lines = await ctx.db
        .select({
          id: transactionLines.id,
          transactionId: transactionLines.transactionId,
          accountId: transactionLines.accountId,
          accountName: accounts.name,
          accountCode: accounts.code,
          amount: transactionLines.amount,
          type: transactionLines.type,
        })
        .from(transactionLines)
        .innerJoin(accounts, eq(transactionLines.accountId, accounts.id))
        .where(eq(transactionLines.transactionId, tx.id));

      return { ...tx, lines };
    }),

  create: protectedProcedure
    .input(transactionInput)
    .mutation(async ({ ctx, input }) => {
      validateDoubleEntry(input.lines);

      // Verify all accounts belong to this company
      for (const line of input.lines) {
        const [account] = await ctx.db
          .select({ id: accounts.id })
          .from(accounts)
          .where(
            and(
              eq(accounts.id, line.accountId),
              eq(accounts.companyId, ctx.companyId)
            )
          )
          .limit(1);

        if (!account) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Account ${line.accountId} not found in your company`,
          });
        }
      }

      const [tx] = await ctx.db
        .insert(transactions)
        .values({
          companyId: ctx.companyId,
          date: new Date(input.date),
          description: input.description,
        })
        .returning();

      await ctx.db.insert(transactionLines).values(
        input.lines.map((line) => ({
          transactionId: tx.id,
          accountId: line.accountId,
          amount: line.amount,
          type: line.type,
        }))
      );

      return tx;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        updatedAt: z.string().datetime(), // optimistic locking
        date: z.string().datetime().optional(),
        description: z.string().min(1).max(1000).optional(),
        lines: z.array(lineSchema).min(2).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (input.lines) {
        validateDoubleEntry(input.lines);
      }

      // Optimistic lock check
      const [existing] = await ctx.db
        .select()
        .from(transactions)
        .where(
          and(
            eq(transactions.id, input.id),
            eq(transactions.companyId, ctx.companyId),
            isNull(transactions.deletedAt)
          )
        )
        .limit(1);

      if (!existing) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      if (existing.updatedAt.toISOString() !== input.updatedAt) {
        throw new TRPCError({
          code: "CONFLICT",
          message:
            "Transaction was modified by another user. Please refresh and try again.",
        });
      }

      const now = new Date();
      const [updated] = await ctx.db
        .update(transactions)
        .set({
          ...(input.date && { date: new Date(input.date) }),
          ...(input.description && { description: input.description }),
          updatedAt: now,
        })
        .where(
          and(
            eq(transactions.id, input.id),
            eq(transactions.companyId, ctx.companyId)
          )
        )
        .returning();

      if (input.lines) {
        // Delete old lines and insert new ones
        await ctx.db
          .delete(transactionLines)
          .where(eq(transactionLines.transactionId, input.id));

        await ctx.db.insert(transactionLines).values(
          input.lines.map((line) => ({
            transactionId: input.id,
            accountId: line.accountId,
            amount: line.amount,
            type: line.type,
          }))
        );
      }

      return updated;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Soft delete
      const [tx] = await ctx.db
        .update(transactions)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(transactions.id, input.id),
            eq(transactions.companyId, ctx.companyId),
            isNull(transactions.deletedAt)
          )
        )
        .returning();

      if (!tx) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return tx;
    }),
});
