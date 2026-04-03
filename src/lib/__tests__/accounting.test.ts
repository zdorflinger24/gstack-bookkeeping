import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import {
  validateDoubleEntry,
  computeAccountBalance,
  formatCurrency,
  formatDate,
} from "../accounting";

// =============================================================================
// validateDoubleEntry
// =============================================================================

describe("validateDoubleEntry", () => {
  it("returns null for balanced debit/credit entries", () => {
    const result = validateDoubleEntry([
      { amount: "100.00", type: "debit" },
      { amount: "100.00", type: "credit" },
    ]);
    expect(result).toBeNull();
  });

  it("returns error when debits exceed credits", () => {
    const result = validateDoubleEntry([
      { amount: "150.00", type: "debit" },
      { amount: "100.00", type: "credit" },
    ]);
    expect(result).not.toBeNull();
    expect(result).toContain("Debits");
    expect(result).toContain("150.0000");
    expect(result).toContain("100.0000");
  });

  it("returns error when credits exceed debits", () => {
    const result = validateDoubleEntry([
      { amount: "50.00", type: "debit" },
      { amount: "100.00", type: "credit" },
    ]);
    expect(result).not.toBeNull();
  });

  it("handles multiple line entries correctly", () => {
    const result = validateDoubleEntry([
      { amount: "50.00", type: "debit" },
      { amount: "50.00", type: "debit" },
      { amount: "30.00", type: "credit" },
      { amount: "70.00", type: "credit" },
    ]);
    expect(result).toBeNull();
  });

  it("handles high-precision decimal amounts", () => {
    const result = validateDoubleEntry([
      { amount: "0.1234", type: "debit" },
      { amount: "0.1234", type: "credit" },
    ]);
    expect(result).toBeNull();
  });

  it("handles floating-point edge case: 0.1 + 0.2", () => {
    // This would fail with native JS math (0.1 + 0.2 !== 0.3)
    const result = validateDoubleEntry([
      { amount: "0.1", type: "debit" },
      { amount: "0.2", type: "debit" },
      { amount: "0.3", type: "credit" },
    ]);
    expect(result).toBeNull();
  });

  it("handles very large amounts", () => {
    const result = validateDoubleEntry([
      { amount: "999999999999.9999", type: "debit" },
      { amount: "999999999999.9999", type: "credit" },
    ]);
    expect(result).toBeNull();
  });

  it("handles very small amounts", () => {
    const result = validateDoubleEntry([
      { amount: "0.0001", type: "debit" },
      { amount: "0.0001", type: "credit" },
    ]);
    expect(result).toBeNull();
  });

  it("detects imbalance at fourth decimal place", () => {
    const result = validateDoubleEntry([
      { amount: "100.0001", type: "debit" },
      { amount: "100.0002", type: "credit" },
    ]);
    expect(result).not.toBeNull();
  });
});

// =============================================================================
// computeAccountBalance
// =============================================================================

describe("computeAccountBalance", () => {
  describe("debit-normal accounts (asset, expense)", () => {
    it("increases balance on debit for asset accounts", () => {
      const balance = computeAccountBalance("asset", [
        { amount: "500.00", type: "debit" },
      ]);
      expect(balance.equals(new Decimal("500.00"))).toBe(true);
    });

    it("decreases balance on credit for asset accounts", () => {
      const balance = computeAccountBalance("asset", [
        { amount: "500.00", type: "debit" },
        { amount: "200.00", type: "credit" },
      ]);
      expect(balance.equals(new Decimal("300.00"))).toBe(true);
    });

    it("increases balance on debit for expense accounts", () => {
      const balance = computeAccountBalance("expense", [
        { amount: "1000.00", type: "debit" },
        { amount: "250.00", type: "credit" },
      ]);
      expect(balance.equals(new Decimal("750.00"))).toBe(true);
    });

    it("can go negative (credit exceeds debit)", () => {
      const balance = computeAccountBalance("asset", [
        { amount: "100.00", type: "debit" },
        { amount: "300.00", type: "credit" },
      ]);
      expect(balance.equals(new Decimal("-200.00"))).toBe(true);
    });
  });

  describe("credit-normal accounts (liability, equity, revenue)", () => {
    it("increases balance on credit for liability accounts", () => {
      const balance = computeAccountBalance("liability", [
        { amount: "500.00", type: "credit" },
      ]);
      expect(balance.equals(new Decimal("500.00"))).toBe(true);
    });

    it("decreases balance on debit for liability accounts", () => {
      const balance = computeAccountBalance("liability", [
        { amount: "500.00", type: "credit" },
        { amount: "200.00", type: "debit" },
      ]);
      expect(balance.equals(new Decimal("300.00"))).toBe(true);
    });

    it("increases balance on credit for revenue accounts", () => {
      const balance = computeAccountBalance("revenue", [
        { amount: "10000.00", type: "credit" },
      ]);
      expect(balance.equals(new Decimal("10000.00"))).toBe(true);
    });

    it("increases balance on credit for equity accounts", () => {
      const balance = computeAccountBalance("equity", [
        { amount: "50000.00", type: "credit" },
        { amount: "5000.00", type: "debit" },
      ]);
      expect(balance.equals(new Decimal("45000.00"))).toBe(true);
    });
  });

  it("returns zero for empty lines", () => {
    const balance = computeAccountBalance("asset", []);
    expect(balance.equals(new Decimal(0))).toBe(true);
  });

  it("handles floating-point precision correctly", () => {
    const balance = computeAccountBalance("asset", [
      { amount: "0.1", type: "debit" },
      { amount: "0.2", type: "debit" },
    ]);
    // With Decimal.js this should be exactly 0.3, not 0.30000000000000004
    expect(balance.equals(new Decimal("0.3"))).toBe(true);
  });

  it("handles many small transactions", () => {
    const lines = Array.from({ length: 100 }, () => ({
      amount: "0.01",
      type: "debit" as const,
    }));
    const balance = computeAccountBalance("asset", lines);
    expect(balance.equals(new Decimal("1.00"))).toBe(true);
  });
});

// =============================================================================
// formatCurrency
// =============================================================================

describe("formatCurrency", () => {
  it("formats positive amounts", () => {
    expect(formatCurrency("1234.56")).toBe("$1,234.56");
  });

  it("formats negative amounts with leading minus", () => {
    expect(formatCurrency("-500.00")).toBe("-$500.00");
  });

  it("formats zero", () => {
    expect(formatCurrency("0")).toBe("$0.00");
  });

  it("formats small amounts", () => {
    expect(formatCurrency("0.01")).toBe("$0.01");
  });

  it("formats large amounts with commas", () => {
    expect(formatCurrency("1000000.00")).toBe("$1,000,000.00");
  });

  it("accepts Decimal instances", () => {
    expect(formatCurrency(new Decimal("999.99"))).toBe("$999.99");
  });

  it("rounds to 2 decimal places", () => {
    expect(formatCurrency("10.999")).toBe("$11.00");
  });
});

// =============================================================================
// formatDate
// =============================================================================

describe("formatDate", () => {
  it("formats a Date object", () => {
    // Use noon UTC to avoid timezone shift issues
    const date = new Date("2024-03-15T12:00:00Z");
    const result = formatDate(date);
    expect(result).toContain("2024");
    expect(result).toContain("15");
  });

  it("formats an ISO date string", () => {
    const result = formatDate("2024-06-15T12:00:00Z");
    expect(result).toContain("2024");
    expect(result).toContain("15");
  });

  it("handles different months correctly", () => {
    const result = formatDate("2024-12-25T12:00:00Z");
    expect(result).toContain("2024");
    expect(result).toContain("25");
  });
});

// =============================================================================
// Decimal.js precision (direct tests)
// =============================================================================

describe("Decimal.js monetary precision", () => {
  it("handles 0.1 + 0.2 correctly", () => {
    const result = new Decimal("0.1").plus("0.2");
    expect(result.equals(new Decimal("0.3"))).toBe(true);
  });

  it("handles subtraction without floating-point errors", () => {
    const result = new Decimal("10.00").minus("3.33").minus("3.33").minus("3.34");
    expect(result.equals(new Decimal("0"))).toBe(true);
  });

  it("handles division with specified precision", () => {
    const result = new Decimal("10").div("3").toFixed(4);
    expect(result).toBe("3.3333");
  });

  it("maintains precision through chained operations", () => {
    const result = new Decimal("100")
      .times("0.0825") // 8.25% tax
      .plus("100")
      .toFixed(4);
    expect(result).toBe("108.2500");
  });

  it("handles currency rounding correctly", () => {
    // $19.99 * 3 = $59.97
    const result = new Decimal("19.99").times(3);
    expect(result.toFixed(2)).toBe("59.97");
  });

  it("compares values correctly regardless of trailing zeros", () => {
    const a = new Decimal("100.00");
    const b = new Decimal("100");
    expect(a.equals(b)).toBe(true);
  });
});
