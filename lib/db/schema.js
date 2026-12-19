import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const storeConfig = pgTable("vness_store_config", {
  id: text("id").primaryKey(),
  products: jsonb("products").notNull(),
  site: jsonb("site").notNull(),
  catalogVersion: text("catalog_version").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const storeOrders = pgTable("vness_store_orders", {
  id: text("id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  customerUserId: text("customer_user_id"),
  customerEmail: text("customer_email").notNull(),
  status: text("status").notNull(),
  fulfillmentStatus: text("fulfillment_status").notNull(),
  orderData: jsonb("order_data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
