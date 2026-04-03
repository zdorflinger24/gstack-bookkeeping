import Decimal from "decimal.js";

export type LineEntry = {
  amount: string;
  type: "debit" | "credit";
};

export type AccountType = "asset" | "liability" | "equity" | "revenue" | "expense";

/**
 * Validates that total debits equal total credits in a set of transaction lines.
 * Returns null if balanced, or an error message string if not.
 */
export function validateDoubleEntry(lines: LineEntry[]): string | null {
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
    return `Debits (${totalDebits.toFixed(4)}) must equal credits (${totalCredits.toFixed(4)})`;
  }

  return null;
}

/**
 * Computes the normal balance for an account given its type and line entries.
 * Assets & Expenses: debit increases, credit decreases.
 * Liabilities, Equity, Revenue: credit increases, debit decreases.
 */
export function computeAccountBalance(
  accountType: AccountType,
  lines: LineEntry[]
): Decimal {
  let balance = new Decimal(0);
  const isDebitNormal = accountType === "asset" || accountType === "expense";

  for (const line of lines) {
    const amount = new Decimal(line.amount);
    const isDebit = line.type === "debit";

    if (isDebitNormal) {
      balance = isDebit ? balance.plus(amount) : balance.minus(amount);
    } else {
      balance = isDebit ? balance.minus(amount) : balance.plus(amount);
    }
  }

  return balance;
}

/**
 * Formats a Decimal amount as a currency string (USD).
 */
export function formatCurrency(amount: Decimal | string, currency = "USD"): string {
  const d = amount instanceof Decimal ? amount : new Decimal(amount);
  const absValue = d.abs();
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absValue.toNumber());

  return d.isNegative() ? `-${formatted}` : formatted;
}

/**
 * Formats a date for display.
 */
export function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
