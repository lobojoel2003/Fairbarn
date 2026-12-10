import { relations, sql } from 'drizzle-orm';
import {
	boolean,
	date,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	serial,
	text,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';

/* ------------------------------------------------------------------ enums */

export const roleEnum = pgEnum('role', ['admin', 'office', 'scale', 'ring', 'sale']);
export const clubTypeEnum = pgEnum('club_type', ['4-H', 'FFA', 'Other']);
export const priceBasisEnum = pgEnum('price_basis', ['per_lb', 'per_head']);
export const animalStatusEnum = pgEnum('animal_status', [
	'entered',
	'weighed',
	'out_of_limits',
	'scratched',
	'disqualified'
]);
export const championEnum = pgEnum('champion', ['grand', 'reserve']);
export const lotStatusEnum = pgEnum('lot_status', ['pending', 'sold', 'no_sale']);
export const addonStatusEnum = pgEnum('addon_status', ['pending', 'confirmed', 'void']);
export const addonSourceEnum = pgEnum('addon_source', ['office', 'online']);
export const paymentMethodEnum = pgEnum('payment_method', [
	'cash',
	'check',
	'card',
	'stripe',
	'other'
]);

const timestamps = {
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
};

/* ------------------------------------------------------------------ people */

export const users = pgTable('users', {
	id: serial('id').primaryKey(),
	email: text('email').notNull().unique(),
	name: text('name').notNull(),
	role: roleEnum('role').notNull().default('office'),
	passwordHash: text('password_hash').notNull(),
	active: boolean('active').notNull().default(true),
	lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
	...timestamps
});

export const sessions = pgTable(
	'sessions',
	{
		/** SHA-256 of the session token; the raw token only ever lives in the cookie. */
		id: text('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		userAgent: text('user_agent'),
		...timestamps
	},
	(t) => [index('sessions_user_idx').on(t.userId)]
);

/* ------------------------------------------------------------------ fair */

export const fairs = pgTable('fairs', {
	id: serial('id').primaryKey(),
	name: text('name').notNull(),
	year: integer('year').notNull(),
	location: text('location'),
	saleDate: date('sale_date'),
	/** Commission withheld from the sale price, in basis points (500 = 5%). */
	commissionBps: integer('commission_bps').notNull().default(500),
	/** Commission withheld from add-ons, in basis points. */
	addonCommissionBps: integer('addon_commission_bps').notNull().default(500),
	/** How many animals one exhibitor may sell (0 = no limit). */
	maxLotsPerExhibitor: integer('max_lots_per_exhibitor').notNull().default(1),
	addonsOpen: boolean('addons_open').notNull().default(true),
	/** Shown on the public add-on page and invoices, e.g. "Make checks payable to ...". */
	paymentInstructions: text('payment_instructions'),
	letterTemplate: text('letter_template'),
	statementNote: text('statement_note'),
	isActive: boolean('is_active').notNull().default(false),
	...timestamps
});

export const species = pgTable(
	'species',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		sortOrder: integer('sort_order').notNull().default(0),
		priceBasis: priceBasisEnum('price_basis').notNull().default('per_lb'),
		/** Scale resolution in pounds (1 for steers, 0.1 for rabbits). */
		weightStep: doublePrecision('weight_step').notNull().default(1)
	},
	(t) => [uniqueIndex('species_fair_name_uq').on(t.fairId, t.name)]
);

export const classes = pgTable(
	'classes',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		speciesId: integer('species_id')
			.notNull()
			.references(() => species.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		minWeight: doublePrecision('min_weight'),
		maxWeight: doublePrecision('max_weight'),
		sortOrder: integer('sort_order').notNull().default(0),
		/** Client time of the placing op that last wrote this class (offline last-write-wins). */
		placingsUpdatedAt: timestamp('placings_updated_at', { withTimezone: true })
	},
	(t) => [uniqueIndex('classes_species_name_uq').on(t.speciesId, t.name)]
);

export const exhibitors = pgTable(
	'exhibitors',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		firstName: text('first_name').notNull(),
		lastName: text('last_name').notNull(),
		club: text('club'),
		clubType: clubTypeEnum('club_type').notNull().default('4-H'),
		age: integer('age'),
		guardian: text('guardian'),
		address: text('address'),
		city: text('city'),
		state: text('state'),
		zip: text('zip'),
		phone: text('phone'),
		email: text('email'),
		checkNumber: text('check_number'),
		checkIssuedAt: timestamp('check_issued_at', { withTimezone: true }),
		...timestamps
	},
	(t) => [
		uniqueIndex('exhibitors_fair_number_uq').on(t.fairId, t.number),
		index('exhibitors_name_idx').on(t.fairId, t.lastName, t.firstName)
	]
);

export const animals = pgTable(
	'animals',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		exhibitorId: integer('exhibitor_id')
			.notNull()
			.references(() => exhibitors.id, { onDelete: 'cascade' }),
		speciesId: integer('species_id')
			.notNull()
			.references(() => species.id, { onDelete: 'restrict' }),
		classId: integer('class_id').references(() => classes.id, { onDelete: 'set null' }),
		earTag: text('ear_tag').notNull(),
		breed: text('breed'),
		description: text('description'),
		status: animalStatusEnum('status').notNull().default('entered'),
		weight: doublePrecision('weight'),
		weighedAt: timestamp('weighed_at', { withTimezone: true }),
		placing: integer('placing'),
		champion: championEnum('champion'),
		notes: text('notes'),
		...timestamps,
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('animals_fair_tag_uq').on(t.fairId, t.earTag),
		index('animals_exhibitor_idx').on(t.exhibitorId),
		index('animals_class_idx').on(t.classId)
	]
);

export const weighIns = pgTable(
	'weigh_ins',
	{
		id: serial('id').primaryKey(),
		animalId: integer('animal_id')
			.notNull()
			.references(() => animals.id, { onDelete: 'cascade' }),
		weight: doublePrecision('weight').notNull(),
		inLimits: boolean('in_limits').notNull(),
		classId: integer('class_id').references(() => classes.id, { onDelete: 'set null' }),
		recordedBy: integer('recorded_by').references(() => users.id, { onDelete: 'set null' }),
		device: text('device'),
		recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('weigh_ins_animal_idx').on(t.animalId)]
);

/* ------------------------------------------------------------------ sale */

export const buyers = pgTable(
	'buyers',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		/** Bidder number on the auction card; null for add-on-only contributors. */
		bidderNumber: integer('bidder_number'),
		name: text('name').notNull(),
		company: text('company'),
		address: text('address'),
		city: text('city'),
		state: text('state'),
		zip: text('zip'),
		phone: text('phone'),
		email: text('email'),
		notes: text('notes'),
		...timestamps
	},
	(t) => [
		uniqueIndex('buyers_fair_bidder_uq')
			.on(t.fairId, t.bidderNumber)
			.where(sql`${t.bidderNumber} is not null`),
		index('buyers_name_idx').on(t.fairId, t.name)
	]
);

export const lots = pgTable(
	'lots',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		animalId: integer('animal_id')
			.notNull()
			.unique()
			.references(() => animals.id, { onDelete: 'cascade' }),
		lotNumber: integer('lot_number').notNull(),
		status: lotStatusEnum('status').notNull().default('pending'),
		priceBasis: priceBasisEnum('price_basis').notNull().default('per_lb'),
		/** Winning bid in cents: per pound when price_basis is per_lb, else for the whole animal. */
		bidCents: integer('bid_cents'),
		/** Weight the sale was figured on (copied from the animal at the hammer). */
		saleWeight: doublePrecision('sale_weight'),
		grossCents: integer('gross_cents'),
		soldAt: timestamp('sold_at', { withTimezone: true })
	},
	(t) => [uniqueIndex('lots_fair_number_uq').on(t.fairId, t.lotNumber)]
);

/** Buyers on a lot. One row for a single buyer; several when businesses go in together. */
export const lotBuyers = pgTable(
	'lot_buyers',
	{
		id: serial('id').primaryKey(),
		lotId: integer('lot_id')
			.notNull()
			.references(() => lots.id, { onDelete: 'cascade' }),
		buyerId: integer('buyer_id')
			.notNull()
			.references(() => buyers.id, { onDelete: 'restrict' }),
		shareCents: integer('share_cents').notNull()
	},
	(t) => [
		uniqueIndex('lot_buyers_lot_buyer_uq').on(t.lotId, t.buyerId),
		index('lot_buyers_buyer_idx').on(t.buyerId)
	]
);

export const addons = pgTable(
	'addons',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		lotId: integer('lot_id')
			.notNull()
			.references(() => lots.id, { onDelete: 'cascade' }),
		buyerId: integer('buyer_id')
			.notNull()
			.references(() => buyers.id, { onDelete: 'restrict' }),
		amountCents: integer('amount_cents').notNull(),
		status: addonStatusEnum('status').notNull().default('pending'),
		source: addonSourceEnum('source').notNull().default('office'),
		message: text('message'),
		stripeSessionId: text('stripe_session_id').unique(),
		confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
		...timestamps
	},
	(t) => [index('addons_lot_idx').on(t.lotId), index('addons_buyer_idx').on(t.buyerId)]
);

export const payments = pgTable(
	'payments',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id')
			.notNull()
			.references(() => fairs.id, { onDelete: 'cascade' }),
		buyerId: integer('buyer_id')
			.notNull()
			.references(() => buyers.id, { onDelete: 'restrict' }),
		amountCents: integer('amount_cents').notNull(),
		method: paymentMethodEnum('method').notNull(),
		reference: text('reference'),
		receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
		createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' })
	},
	(t) => [index('payments_buyer_idx').on(t.buyerId)]
);

/** What the projector board shows right now. One row per fair. */
export const saleState = pgTable('sale_state', {
	fairId: integer('fair_id')
		.primaryKey()
		.references(() => fairs.id, { onDelete: 'cascade' }),
	currentLotId: integer('current_lot_id').references(() => lots.id, { onDelete: 'set null' }),
	currentBidCents: integer('current_bid_cents'),
	message: text('message'),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

/* ------------------------------------------------------------------ bookkeeping */

/** Offline operations already applied, so a retried sync never double-applies. */
export const syncOps = pgTable('sync_ops', {
	opId: uuid('op_id').primaryKey(),
	kind: text('kind').notNull(),
	userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
	result: jsonb('result'),
	appliedAt: timestamp('applied_at', { withTimezone: true }).notNull().defaultNow()
});

export const auditLog = pgTable(
	'audit_log',
	{
		id: serial('id').primaryKey(),
		fairId: integer('fair_id').references(() => fairs.id, { onDelete: 'cascade' }),
		userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
		action: text('action').notNull(),
		entity: text('entity').notNull(),
		entityId: integer('entity_id'),
		detail: jsonb('detail'),
		...timestamps
	},
	(t) => [index('audit_fair_idx').on(t.fairId, t.createdAt)]
);

/* ------------------------------------------------------------------ relations */

export const fairRelations = relations(fairs, ({ many }) => ({
	species: many(species),
	exhibitors: many(exhibitors)
}));

export const speciesRelations = relations(species, ({ one, many }) => ({
	fair: one(fairs, { fields: [species.fairId], references: [fairs.id] }),
	classes: many(classes)
}));

export const classRelations = relations(classes, ({ one, many }) => ({
	species: one(species, { fields: [classes.speciesId], references: [species.id] }),
	animals: many(animals)
}));

export const exhibitorRelations = relations(exhibitors, ({ many }) => ({
	animals: many(animals)
}));

export const animalRelations = relations(animals, ({ one, many }) => ({
	exhibitor: one(exhibitors, { fields: [animals.exhibitorId], references: [exhibitors.id] }),
	species: one(species, { fields: [animals.speciesId], references: [species.id] }),
	class: one(classes, { fields: [animals.classId], references: [classes.id] }),
	lot: one(lots, { fields: [animals.id], references: [lots.animalId] }),
	weighIns: many(weighIns)
}));

export const weighInRelations = relations(weighIns, ({ one }) => ({
	animal: one(animals, { fields: [weighIns.animalId], references: [animals.id] }),
	class: one(classes, { fields: [weighIns.classId], references: [classes.id] }),
	recorder: one(users, { fields: [weighIns.recordedBy], references: [users.id] })
}));

export const lotRelations = relations(lots, ({ one, many }) => ({
	animal: one(animals, { fields: [lots.animalId], references: [animals.id] }),
	buyers: many(lotBuyers),
	addons: many(addons)
}));

export const lotBuyerRelations = relations(lotBuyers, ({ one }) => ({
	lot: one(lots, { fields: [lotBuyers.lotId], references: [lots.id] }),
	buyer: one(buyers, { fields: [lotBuyers.buyerId], references: [buyers.id] })
}));

export const buyerRelations = relations(buyers, ({ many }) => ({
	purchases: many(lotBuyers),
	addons: many(addons),
	payments: many(payments)
}));

export const addonRelations = relations(addons, ({ one }) => ({
	lot: one(lots, { fields: [addons.lotId], references: [lots.id] }),
	buyer: one(buyers, { fields: [addons.buyerId], references: [buyers.id] })
}));

export const paymentRelations = relations(payments, ({ one }) => ({
	buyer: one(buyers, { fields: [payments.buyerId], references: [buyers.id] })
}));

export type User = typeof users.$inferSelect;
export type Fair = typeof fairs.$inferSelect;
export type Species = typeof species.$inferSelect;
export type FairClass = typeof classes.$inferSelect;
export type Exhibitor = typeof exhibitors.$inferSelect;
export type Animal = typeof animals.$inferSelect;
export type Buyer = typeof buyers.$inferSelect;
export type Lot = typeof lots.$inferSelect;
export type Addon = typeof addons.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Role = (typeof roleEnum.enumValues)[number];
