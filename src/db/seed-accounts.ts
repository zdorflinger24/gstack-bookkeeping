/** Default chart of accounts for a startup */
export const defaultAccounts = [
  // Assets (1xxx)
  { code: "1000", name: "Cash", type: "asset" as const },
  { code: "1010", name: "Checking Account", type: "asset" as const },
  { code: "1020", name: "Savings Account", type: "asset" as const },
  { code: "1100", name: "Accounts Receivable", type: "asset" as const },
  { code: "1200", name: "Prepaid Expenses", type: "asset" as const },

  // Liabilities (2xxx)
  { code: "2000", name: "Accounts Payable", type: "liability" as const },
  { code: "2100", name: "Credit Card", type: "liability" as const },
  { code: "2200", name: "Accrued Expenses", type: "liability" as const },
  { code: "2300", name: "Deferred Revenue", type: "liability" as const },

  // Equity (3xxx)
  { code: "3000", name: "Owner's Equity", type: "equity" as const },
  { code: "3100", name: "Retained Earnings", type: "equity" as const },
  { code: "3200", name: "Investment Capital", type: "equity" as const },

  // Revenue (4xxx)
  { code: "4000", name: "SaaS Revenue", type: "revenue" as const },
  { code: "4010", name: "Consulting Revenue", type: "revenue" as const },
  { code: "4020", name: "Other Revenue", type: "revenue" as const },

  // Expenses (5xxx)
  { code: "5000", name: "Payroll & Salaries", type: "expense" as const },
  { code: "5010", name: "Contractor Payments", type: "expense" as const },
  { code: "5020", name: "Cloud & Hosting", type: "expense" as const },
  { code: "5030", name: "Software & SaaS Tools", type: "expense" as const },
  { code: "5040", name: "Office & Workspace", type: "expense" as const },
  { code: "5050", name: "Marketing & Advertising", type: "expense" as const },
  { code: "5060", name: "Legal & Professional", type: "expense" as const },
  { code: "5070", name: "Travel & Meals", type: "expense" as const },
  { code: "5080", name: "Insurance", type: "expense" as const },
  { code: "5090", name: "Miscellaneous Expense", type: "expense" as const },
];
