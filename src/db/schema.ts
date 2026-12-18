import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessAccounts = pgTable('business_accounts', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  accountCode: text('account_code').notNull(),
  name: text('name').notNull(),
  mask: text('mask').notNull(),
  accountNumber: text('account_number'),
  achRoutingNumber: text('ach_routing_number'),
  domesticWireRoutingNumber: text('domestic_wire_routing_number'),
  internationalSwiftCode: text('international_swift_code'),
  accountType: text('account_type').notNull(),
  balanceCents: integer('balance_cents').notNull(),
  availableCents: integer('available_cents').notNull(),
  detailLabel: text('detail_label').notNull(),
  detailValue: text('detail_value').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessTransactions = pgTable('business_transactions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  accountId: integer('account_id')
    .notNull()
    .references(() => businessAccounts.id, { onDelete: 'cascade' }),
  txDate: text('tx_date').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  amountCents: integer('amount_cents').notNull(),
  status: text('status').notNull().default('Posted'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessApplications = pgTable('business_applications', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  productType: text('product_type').notNull(),
  businessName: text('business_name').notNull(),
  entityType: text('entity_type').notNull(),
  contactEmail: text('contact_email').notNull(),
  offerCode: text('offer_code'),
  detailsJson: text('details_json'),
  referenceCode: text('reference_code').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  contactName: text('contact_name').notNull(),
  businessName: text('business_name').notNull(),
  contactEmail: text('contact_email').notNull(),
  topic: text('topic').notNull(),
  meetingMode: text('meeting_mode').notNull(),
  preferredDate: text('preferred_date').notNull(),
  preferredTime: text('preferred_time').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(businessAccounts),
  transactions: many(businessTransactions),
  applications: many(businessApplications),
  appointments: many(appointments),
}));

export const businessAccountsRelations = relations(businessAccounts, ({ one, many }) => ({
  owner: one(users, {
    fields: [businessAccounts.userUid],
    references: [users.uid],
  }),
  transactions: many(businessTransactions),
}));

export const businessTransactionsRelations = relations(businessTransactions, ({ one }) => ({
  owner: one(users, {
    fields: [businessTransactions.userUid],
    references: [users.uid],
  }),
  account: one(businessAccounts, {
    fields: [businessTransactions.accountId],
    references: [businessAccounts.id],
  }),
}));

export const businessApplicationsRelations = relations(businessApplications, ({ one }) => ({
  owner: one(users, {
    fields: [businessApplications.userUid],
    references: [users.uid],
  }),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  owner: one(users, {
    fields: [appointments.userUid],
    references: [users.uid],
  }),
}));
