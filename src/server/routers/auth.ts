import { z } from "zod";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure } from "../trpc/trpc";
import { users, companies, accounts } from "@/db/schema";
import { defaultAccounts } from "@/db/seed-accounts";
import { db } from "@/db";

export const authRouter = router({
  signup: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(8),
        name: z.string().min(1).max(255),
        companyName: z.string().min(1).max(255),
      })
    )
    .mutation(async ({ input }) => {
      // Check if user exists
      const [existing] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "An account with this email already exists.",
        });
      }

      const passwordHash = await hash(input.password, 12);

      const [user] = await db
        .insert(users)
        .values({
          email: input.email,
          passwordHash,
          name: input.name,
        })
        .returning();

      const [company] = await db
        .insert(companies)
        .values({
          userId: user.id,
          name: input.companyName,
        })
        .returning();

      // Seed default accounts
      await db.insert(accounts).values(
        defaultAccounts.map((a) => ({
          companyId: company.id,
          name: a.name,
          code: a.code,
          type: a.type,
          isDefault: true,
        }))
      );

      return { userId: user.id, companyId: company.id };
    }),
});
