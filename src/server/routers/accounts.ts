import { z } from "zod";
import { eq, and, asc } from "drizzle-orm";
import { router, protectedProcedure } from "../trpc/trpc";
import { accounts } from "@/db/schema";
import { defaultAccounts } from "@/db/seed-accounts";

export const accountsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db
      .select()
      .from(accounts)
      .where(eq(accounts.companyId, ctx.companyId))
      .orderBy(asc(accounts.code));
  }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255),
        code: z.string().min(1).max(20),
        type: z.enum(["asset", "liability", "equity", "revenue", "expense"]),
        parentId: z.string().uuid().nullable().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [account] = await ctx.db
        .insert(accounts)
        .values({
          companyId: ctx.companyId,
          name: input.name,
          code: input.code,
          type: input.type,
          parentId: input.parentId ?? null,
        })
        .returning();
      return account;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).max(255).optional(),
        code: z.string().min(1).max(20).optional(),
        type: z
          .enum(["asset", "liability", "equity", "revenue", "expense"])
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...updates } = input;
      const [account] = await ctx.db
        .update(accounts)
        .set({ ...updates, updatedAt: new Date() })
        .where(and(eq(accounts.id, id), eq(accounts.companyId, ctx.companyId)))
        .returning();
      return account;
    }),

  seedDefaults: protectedProcedure.mutation(async ({ ctx }) => {
    const existing = await ctx.db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.companyId, ctx.companyId))
      .limit(1);

    if (existing.length > 0) {
      return { seeded: false, message: "Accounts already exist" };
    }

    await ctx.db.insert(accounts).values(
      defaultAccounts.map((a) => ({
        companyId: ctx.companyId,
        name: a.name,
        code: a.code,
        type: a.type,
        isDefault: true,
      }))
    );

    return { seeded: true, message: "Default accounts created" };
  }),
});
