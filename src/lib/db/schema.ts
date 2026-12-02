/**
 * Drizzle schema (SPEC §5.2). All timestamps are timestamptz (UTC).
 * Every tenant-owned table carries store_id with ON DELETE CASCADE.
 *
 * No 'server-only' here: drizzle-kit and the test harness import this file
 * outside Next.js. It only declares tables; it opens no connection.
 */
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { RiskReason } from '../domain/scoring';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const createdAt = () => ts('created_at').notNull().defaultNow();
const updatedAt = () => ts('updated_at').notNull().defaultNow();

export const importFormat = pgEnum('import_format', ['shopify', 'generic']);
export const confirmationStatus = pgEnum('confirmation_status', ['unsent', 'sent', 'confirmed', 'cancelled']);
export const confirmationSource = pgEnum('confirmation_source', ['customer_link', 'seller_manual']);
export const fulfillmentStatus = pgEnum('fulfillment_status', ['pending', 'shipped', 'delivered', 'returned']);
export const riskLevel = pgEnum('risk_level', ['low', 'medium', 'high']);
export const orderEventType = pgEnum('order_event_type', [
  'imported',
  'scored',
  'link_generated',
  'link_viewed',
  'confirmed',
  'cancelled',
  'seller_confirmed',
  'seller_cancelled',
  'shipped',
  'delivered',
  'returned',
  'rescored',
]);
export const actorType = pgEnum('actor_type', ['seller', 'customer', 'system']);

export const stores = pgTable(
  'stores',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    messageTemplate: text('message_template').notNull(),
    confirmLinkTtlHours: integer('confirm_link_ttl_hours').notNull().default(72),
    avgShippingCostRs: integer('avg_shipping_cost_rs').notNull().default(250),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('stores_ttl_range', sql`${t.confirmLinkTtlHours} between 1 and 720`),
    check('stores_shipping_nonneg', sql`${t.avgShippingCostRs} >= 0`),
  ],
);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('users_email_unique').on(t.email), index('users_store_idx').on(t.storeId)],
);

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 hex of the session token. The raw token is never stored. */
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: ts('expires_at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    phoneE164: text('phone_e164').notNull(),
    lastNameSeen: text('last_name_seen'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('customers_store_phone_unique').on(t.storeId, t.phoneE164)],
);

export type ImportError = { row: number; externalOrderId?: string; messages: string[] };

export const importBatches = pgTable(
  'import_batches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    filename: text('filename').notNull(),
    format: importFormat('format').notNull(),
    totalRows: integer('total_rows').notNull().default(0),
    acceptedCount: integer('accepted_count').notNull().default(0),
    duplicateCount: integer('duplicate_count').notNull().default(0),
    rejectedCount: integer('rejected_count').notNull().default(0),
    /** Non-COD Shopify orders skipped (SPEC §9.1: counted, not errors). */
    skippedNonCodCount: integer('skipped_non_cod_count').notNull().default(0),
    errors: jsonb('errors').$type<ImportError[]>().notNull().default(sql`'[]'::jsonb`),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('import_batches_store_idx').on(t.storeId, t.createdAt.desc())],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    importBatchId: uuid('import_batch_id').references(() => importBatches.id, { onDelete: 'set null' }),
    externalOrderId: text('external_order_id').notNull(),
    customerName: text('customer_name').notNull(),
    phoneRaw: text('phone_raw').notNull(),
    phoneE164: text('phone_e164'),
    address: text('address').notNull(),
    city: text('city').notNull(),
    cityNormalized: text('city_normalized'),
    codAmountPaisa: bigint('cod_amount_paisa', { mode: 'number' }).notNull(),
    itemsSummary: text('items_summary').notNull().default(''),
    orderPlacedAt: ts('order_placed_at'),
    confirmationStatus: confirmationStatus('confirmation_status').notNull().default('unsent'),
    confirmationSource: confirmationSource('confirmation_source'),
    fulfillmentStatus: fulfillmentStatus('fulfillment_status').notNull().default('pending'),
    riskScore: integer('risk_score').notNull(),
    riskLevel: riskLevel('risk_level').notNull(),
    riskReasons: jsonb('risk_reasons').$type<RiskReason[]>().notNull(),
    scoringVersion: text('scoring_version').notNull(),
    scoredAt: ts('scored_at').notNull(),
    linkNonce: text('link_nonce'),
    linkExpiresAt: ts('link_expires_at'),
    linkFirstViewedAt: ts('link_first_viewed_at'),
    customerNote: text('customer_note'),
    cancelReason: text('cancel_reason'),
    decidedAt: ts('decided_at'),
    shippedAt: ts('shipped_at'),
    deliveredAt: ts('delivered_at'),
    returnedAt: ts('returned_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('orders_store_external_unique').on(t.storeId, t.externalOrderId),
    index('orders_store_created_idx').on(t.storeId, t.createdAt.desc()),
    index('orders_store_confirmation_idx').on(t.storeId, t.confirmationStatus),
    index('orders_store_risk_idx').on(t.storeId, t.riskLevel),
    index('orders_store_customer_idx').on(t.storeId, t.customerId),
    index('orders_store_phone_created_idx').on(t.storeId, t.phoneE164, t.createdAt),
    index('orders_store_batch_idx').on(t.storeId, t.importBatchId),
    check('orders_cod_nonneg', sql`${t.codAmountPaisa} >= 0`),
    check('orders_risk_range', sql`${t.riskScore} between 0 and 100`),
    check('orders_note_len', sql`char_length(${t.customerNote}) <= 200`),
  ],
);

export const orderEvents = pgTable(
  'order_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storeId: uuid('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: orderEventType('type').notNull(),
    actor: actorType('actor').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** Never raw phone/address. */
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
  },
  (t) => [index('order_events_order_created_idx').on(t.orderId, t.createdAt)],
);

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').notNull(),
    windowStart: ts('window_start').notNull(),
    count: integer('count').notNull(),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

export type Store = typeof stores.$inferSelect;
export type User = typeof users.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
export type OrderEvent = typeof orderEvents.$inferSelect;
export type ImportBatch = typeof importBatches.$inferSelect;
export type ConfirmationStatus = (typeof confirmationStatus.enumValues)[number];
export type FulfillmentStatus = (typeof fulfillmentStatus.enumValues)[number];
export type OrderEventType = (typeof orderEventType.enumValues)[number];
