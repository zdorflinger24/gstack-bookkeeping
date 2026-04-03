import { eq, and, isNull, gte, desc } from "drizzle-orm";
import Decimal from "decimal.js";
import { router, protectedProcedure } from "../trpc/trpc";
import { transactions, transactionLines, accounts } from "@/db/schema";

export const dashboardRouter = router({
  summary: protectedProcedure.query(async ({ ctx }) => {
    // Cash position: sum of all asset account balances
    const assetRows = await ctx.db
      .select({
        lineType: transactionLines.type,
        amount: transactionLines.amount,
        accountType: accounts.type,
      })
      .from(transactionLines)
      .innerJoin(
        transactions,
        eq(transactionLines.transactionId, transactions.id)
      )
      .innerJoin(accounts, eq(transactionLines.accountId, accounts.id))
      .where(
        and(
          eq(transactions.companyId, ctx.companyId),
          isNull(transactions.deletedAt),
          eq(transactions.status, "posted"),
          eq(accounts.type, "asset")
        )
      );

    let cashPosition = new Decimal(0);
    for (const row of assetRows) {
      const amount = new Decimal(row.amount);
      cashPosition =
        row.lineType === "debit"
          ? cashPosition.plus(amount)
          : cashPosition.minus(amount);
    }

    // Monthly burn: expenses in last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const expenseRows = await ctx.db
      .select({
        lineType: transactionLines.type,
        amount: transactionLines.amount,
      })
      .from(transactionLines)
      .innerJoin(
        transactions,
        eq(transactionLines.transactionId, transactions.id)
      )
      .innerJoin(accounts, eq(transactionLines.accountId, accounts.id))
      .where(
        and(
          eq(transactions.companyId, ctx.companyId),
          isNull(transactions.deletedAt),
          eq(transactions.status, "posted"),
          eq(accounts.type, "expense"),
          gte(transactions.date, thirtyDaysAgo)
        )
      );

    let monthlyBurn = new Decimal(0);
    for (const row of expenseRows) {
      const amount = new Decimal(row.amount);
      monthlyBurn =
        row.lineType === "debit"
          ? monthlyBurn.plus(amount)
          : monthlyBurn.minus(amount);
    }

    // Runway in months
    const runway = monthlyBurn.isZero()
      ? null
      : cashPosition.div(monthlyBurn).toFixed(1);

    // Recent transactions
    const recentTransactions = await ctx.db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.companyId, ctx.companyId),
          isNull(transactions.deletedAt)
        )
      )
      .orderBy(desc(transactions.date))
      .limit(10);

    return {
      cashPosition: cashPosition.toFixed(4),
      monthlyBurn: monthlyBurn.toFixed(4),
      runway,
      recentTransactions,
    };
  }),
});
