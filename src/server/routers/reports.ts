import { z } from "zod";
import { eq, and, isNull, gte, lte } from "drizzle-orm";
import Decimal from "decimal.js";
import { router, protectedProcedure } from "../trpc/trpc";
import { transactions, transactionLines, accounts } from "@/db/schema";

const dateRangeInput = z.object({
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

type AccountBalance = {
  accountId: string;
  accountName: string;
  accountCode: string;
  accountType: string;
  balance: string;
};

async function getAccountBalances(
  ctx: { db: typeof import("@/db").db; companyId: string },
  startDate?: Date,
  endDate?: Date
): Promise<AccountBalance[]> {
  const conditions = [
    eq(transactions.companyId, ctx.companyId),
    isNull(transactions.deletedAt),
    eq(transactions.status, "posted"),
  ];

  if (startDate) conditions.push(gte(transactions.date, startDate));
  if (endDate) conditions.push(lte(transactions.date, endDate));

  const rows = await ctx.db
    .select({
      accountId: accounts.id,
      accountName: accounts.name,
      accountCode: accounts.code,
      accountType: accounts.type,
      lineType: transactionLines.type,
      amount: transactionLines.amount,
    })
    .from(transactionLines)
    .innerJoin(
      transactions,
      eq(transactionLines.transactionId, transactions.id)
    )
    .innerJoin(accounts, eq(transactionLines.accountId, accounts.id))
    .where(and(...conditions));

  const balanceMap = new Map<string, AccountBalance>();

  for (const row of rows) {
    const key = row.accountId;
    if (!balanceMap.has(key)) {
      balanceMap.set(key, {
        accountId: row.accountId,
        accountName: row.accountName,
        accountCode: row.accountCode,
        accountType: row.accountType,
        balance: "0",
      });
    }

    const entry = balanceMap.get(key)!;
    const amount = new Decimal(row.amount);
    const current = new Decimal(entry.balance);

    // Normal balance rules:
    // Assets & Expenses: debit increases, credit decreases
    // Liabilities, Equity, Revenue: credit increases, debit decreases
    const isDebitNormal = ["asset", "expense"].includes(row.accountType);
    const isDebit = row.lineType === "debit";

    if (isDebitNormal) {
      entry.balance = isDebit
        ? current.plus(amount).toFixed(4)
        : current.minus(amount).toFixed(4);
    } else {
      entry.balance = isDebit
        ? current.minus(amount).toFixed(4)
        : current.plus(amount).toFixed(4);
    }
  }

  return Array.from(balanceMap.values()).sort((a, b) =>
    a.accountCode.localeCompare(b.accountCode)
  );
}

export const reportsRouter = router({
  profitAndLoss: protectedProcedure
    .input(dateRangeInput)
    .query(async ({ ctx, input }) => {
      const balances = await getAccountBalances(
        ctx,
        new Date(input.startDate),
        new Date(input.endDate)
      );

      const revenue = balances.filter((b) => b.accountType === "revenue");
      const expenses = balances.filter((b) => b.accountType === "expense");

      const totalRevenue = revenue.reduce(
        (sum, b) => sum.plus(b.balance),
        new Decimal(0)
      );
      const totalExpenses = expenses.reduce(
        (sum, b) => sum.plus(b.balance),
        new Decimal(0)
      );
      const netIncome = totalRevenue.minus(totalExpenses);

      return {
        revenue,
        expenses,
        totalRevenue: totalRevenue.toFixed(4),
        totalExpenses: totalExpenses.toFixed(4),
        netIncome: netIncome.toFixed(4),
      };
    }),

  balanceSheet: protectedProcedure
    .input(z.object({ asOfDate: z.string().datetime() }))
    .query(async ({ ctx, input }) => {
      const balances = await getAccountBalances(
        ctx,
        undefined,
        new Date(input.asOfDate)
      );

      const assets = balances.filter((b) => b.accountType === "asset");
      const liabilities = balances.filter(
        (b) => b.accountType === "liability"
      );
      const equity = balances.filter((b) => b.accountType === "equity");

      const totalAssets = assets.reduce(
        (sum, b) => sum.plus(b.balance),
        new Decimal(0)
      );
      const totalLiabilities = liabilities.reduce(
        (sum, b) => sum.plus(b.balance),
        new Decimal(0)
      );
      const totalEquity = equity.reduce(
        (sum, b) => sum.plus(b.balance),
        new Decimal(0)
      );

      // Net income (retained earnings for the period up to asOfDate)
      const revenueExpense = balances.filter(
        (b) => b.accountType === "revenue" || b.accountType === "expense"
      );
      const netIncome = revenueExpense.reduce((sum, b) => {
        return b.accountType === "revenue"
          ? sum.plus(b.balance)
          : sum.minus(b.balance);
      }, new Decimal(0));

      return {
        assets,
        liabilities,
        equity,
        totalAssets: totalAssets.toFixed(4),
        totalLiabilities: totalLiabilities.toFixed(4),
        totalEquity: totalEquity.plus(netIncome).toFixed(4),
        netIncome: netIncome.toFixed(4),
      };
    }),

  expenseBreakdown: protectedProcedure
    .input(dateRangeInput)
    .query(async ({ ctx, input }) => {
      const balances = await getAccountBalances(
        ctx,
        new Date(input.startDate),
        new Date(input.endDate)
      );

      const expenses = balances
        .filter((b) => b.accountType === "expense")
        .sort((a, b) => {
          const aVal = new Decimal(a.balance);
          const bVal = new Decimal(b.balance);
          return bVal.minus(aVal).toNumber();
        });

      const total = expenses.reduce(
        (sum, b) => sum.plus(b.balance),
        new Decimal(0)
      );

      return {
        expenses: expenses.map((e) => ({
          ...e,
          percentage: total.isZero()
            ? "0"
            : new Decimal(e.balance).div(total).times(100).toFixed(2),
        })),
        total: total.toFixed(4),
      };
    }),
});
