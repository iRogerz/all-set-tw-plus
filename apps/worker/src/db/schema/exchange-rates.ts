import {
  integer,
  sqliteTable,
  text,
  real,
  primaryKey,
} from "drizzle-orm/sqlite-core";

// SQL migrations remain authoritative for schema shape and constraints.

export const exchangeRates = sqliteTable(
  "exchange_rates",
  {
    currency: text("currency").notNull(),
    rateToTwd: real("rate_to_twd").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.currency] })],
);

export const exchangeRateRefresh = sqliteTable("exchange_rate_refresh", {
  id: integer("id").primaryKey(),
  attemptedAt: text("attempted_at").notNull(),
  nextDailyAt: text("next_daily_at"),
  unavailable: text("unavailable").notNull().default(""),
});
