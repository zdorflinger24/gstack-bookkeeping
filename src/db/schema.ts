import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  timestamp,
  boolean,
  integer,
  jsonb,
  pgEnum,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const accountTypeEnum = pgEnum("account_type", [
  "asset",
  "liability",
  "equity",
  "revenue",
  "expense",
]);

export const transactionStatusEnum = pgEnum("transaction_status", [
  "posted",
  "void",
]);

export const lineTypeEnum = pgEnum("line_type", ["debit", "credit"]);

// Users
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: varchar("name", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Companies (tenants / books)
export const companies = pgTable("companies", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull().default("USD"),
  fiscalYearStart: varchar("fiscal_year_start", { length: 5 })
    .notNull()
    .default("01-01"), // MM-DD
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Accounts (chart of accounts)
export const accounts = pgTable(
  "accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    code: varchar("code", { length: 20 }).notNull(),
    type: accountTypeEnum("type").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    parentId: uuid("parent_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    companyIdx: index("accounts_company_id_idx").on(table.companyId),
    codeIdx: index("accounts_company_code_idx").on(table.companyId, table.code),
  })
);

// Transactions
export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    companyId: uuid("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    date: timestamp("date", { withTimezone: true }).notNull(),
    description: text("description").notNull(),
    status: transactionStatusEnum("status").notNull().default("posted"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }), // soft delete
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    companyIdx: index("transactions_company_id_idx").on(table.companyId),
    dateIdx: index("transactions_date_idx").on(table.companyId, table.date),
  })
);

// Transaction lines (double-entry)
export const transactionLines = pgTable(
  "transaction_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transactions.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 19, scale: 4 }).notNull(),
    type: lineTypeEnum("type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    transactionIdx: index("transaction_lines_tx_idx").on(table.transactionId),
    accountIdx: index("transaction_lines_account_idx").on(table.accountId),
  })
);

// Context Events (shared schema — future @gstack/context)
export const contextEvents = pgTable(
  "context_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(),
    category: text("category").notNull(),
    eventType: text("event_type").notNull(),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    payload: jsonb("payload").notNull(),
    aiMetadata: jsonb("ai_metadata"),
    relevanceScore: integer("relevance_score").default(100),
    ttlDays: integer("ttl_days").default(90),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    sourceIdx: index("ctx_events_source_idx").on(table.source),
    categoryIdx: index("ctx_events_category_idx").on(table.category),
    eventTypeIdx: index("ctx_events_event_type_idx").on(table.eventType),
    entityIdx: index("ctx_events_entity_idx").on(table.entityType, table.entityId),
    createdAtIdx: index("ctx_events_created_at_idx").on(table.createdAt),
    expiresAtIdx: index("ctx_events_expires_at_idx").on(table.expiresAt),
  })
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  companies: many(companies),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  user: one(users, { fields: [companies.userId], references: [users.id] }),
  accounts: many(accounts),
  transactions: many(transactions),
}));

export const accountsRelations = relations(accounts, ({ one, many }) => ({
  company: one(companies, {
    fields: [accounts.companyId],
    references: [companies.id],
  }),
  parent: one(accounts, {
    fields: [accounts.parentId],
    references: [accounts.id],
  }),
  transactionLines: many(transactionLines),
}));

export const transactionsRelations = relations(transactions, ({ one, many }) => ({
  company: one(companies, {
    fields: [transactions.companyId],
    references: [companies.id],
  }),
  lines: many(transactionLines),
}));

export const transactionLinesRelations = relations(
  transactionLines,
  ({ one }) => ({
    transaction: one(transactions, {
      fields: [transactionLines.transactionId],
      references: [transactions.id],
    }),
    account: one(accounts, {
      fields: [transactionLines.accountId],
      references: [accounts.id],
    }),
  })
);
