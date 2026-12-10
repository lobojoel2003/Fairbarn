CREATE TYPE "public"."addon_source" AS ENUM('office', 'online');--> statement-breakpoint
CREATE TYPE "public"."addon_status" AS ENUM('pending', 'confirmed', 'void');--> statement-breakpoint
CREATE TYPE "public"."animal_status" AS ENUM('entered', 'weighed', 'out_of_limits', 'scratched', 'disqualified');--> statement-breakpoint
CREATE TYPE "public"."champion" AS ENUM('grand', 'reserve');--> statement-breakpoint
CREATE TYPE "public"."club_type" AS ENUM('4-H', 'FFA', 'Other');--> statement-breakpoint
CREATE TYPE "public"."lot_status" AS ENUM('pending', 'sold', 'no_sale');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'check', 'card', 'stripe', 'other');--> statement-breakpoint
CREATE TYPE "public"."price_basis" AS ENUM('per_lb', 'per_head');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('admin', 'office', 'scale', 'ring', 'sale');--> statement-breakpoint
CREATE TABLE "addons" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"lot_id" integer NOT NULL,
	"buyer_id" integer NOT NULL,
	"amount_cents" integer NOT NULL,
	"status" "addon_status" DEFAULT 'pending' NOT NULL,
	"source" "addon_source" DEFAULT 'office' NOT NULL,
	"message" text,
	"stripe_session_id" text,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "addons_stripe_session_id_unique" UNIQUE("stripe_session_id")
);
--> statement-breakpoint
CREATE TABLE "animals" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"exhibitor_id" integer NOT NULL,
	"species_id" integer NOT NULL,
	"class_id" integer,
	"ear_tag" text NOT NULL,
	"breed" text,
	"description" text,
	"status" "animal_status" DEFAULT 'entered' NOT NULL,
	"weight" double precision,
	"weighed_at" timestamp with time zone,
	"placing" integer,
	"champion" "champion",
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer,
	"user_id" integer,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" integer,
	"detail" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "buyers" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"bidder_number" integer,
	"name" text NOT NULL,
	"company" text,
	"address" text,
	"city" text,
	"state" text,
	"zip" text,
	"phone" text,
	"email" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"species_id" integer NOT NULL,
	"name" text NOT NULL,
	"min_weight" double precision,
	"max_weight" double precision,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"placings_updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "exhibitors" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"number" integer NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"club" text,
	"club_type" "club_type" DEFAULT '4-H' NOT NULL,
	"age" integer,
	"guardian" text,
	"address" text,
	"city" text,
	"state" text,
	"zip" text,
	"phone" text,
	"email" text,
	"check_number" text,
	"check_issued_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fairs" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"year" integer NOT NULL,
	"location" text,
	"sale_date" date,
	"commission_bps" integer DEFAULT 500 NOT NULL,
	"addon_commission_bps" integer DEFAULT 500 NOT NULL,
	"max_lots_per_exhibitor" integer DEFAULT 1 NOT NULL,
	"addons_open" boolean DEFAULT true NOT NULL,
	"payment_instructions" text,
	"letter_template" text,
	"statement_note" text,
	"is_active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lot_buyers" (
	"id" serial PRIMARY KEY NOT NULL,
	"lot_id" integer NOT NULL,
	"buyer_id" integer NOT NULL,
	"share_cents" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lots" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"animal_id" integer NOT NULL,
	"lot_number" integer NOT NULL,
	"status" "lot_status" DEFAULT 'pending' NOT NULL,
	"price_basis" "price_basis" DEFAULT 'per_lb' NOT NULL,
	"bid_cents" integer,
	"sale_weight" double precision,
	"gross_cents" integer,
	"sold_at" timestamp with time zone,
	CONSTRAINT "lots_animal_id_unique" UNIQUE("animal_id")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"buyer_id" integer NOT NULL,
	"amount_cents" integer NOT NULL,
	"method" "payment_method" NOT NULL,
	"reference" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" integer
);
--> statement-breakpoint
CREATE TABLE "sale_state" (
	"fair_id" integer PRIMARY KEY NOT NULL,
	"current_lot_id" integer,
	"current_bid_cents" integer,
	"message" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "species" (
	"id" serial PRIMARY KEY NOT NULL,
	"fair_id" integer NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"price_basis" "price_basis" DEFAULT 'per_lb' NOT NULL,
	"weight_step" double precision DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync_ops" (
	"op_id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"user_id" integer,
	"result" jsonb,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"role" "role" DEFAULT 'office' NOT NULL,
	"password_hash" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "weigh_ins" (
	"id" serial PRIMARY KEY NOT NULL,
	"animal_id" integer NOT NULL,
	"weight" double precision NOT NULL,
	"in_limits" boolean NOT NULL,
	"class_id" integer,
	"recorded_by" integer,
	"device" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "addons" ADD CONSTRAINT "addons_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "addons" ADD CONSTRAINT "addons_lot_id_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."lots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "addons" ADD CONSTRAINT "addons_buyer_id_buyers_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."buyers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animals" ADD CONSTRAINT "animals_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animals" ADD CONSTRAINT "animals_exhibitor_id_exhibitors_id_fk" FOREIGN KEY ("exhibitor_id") REFERENCES "public"."exhibitors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animals" ADD CONSTRAINT "animals_species_id_species_id_fk" FOREIGN KEY ("species_id") REFERENCES "public"."species"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "animals" ADD CONSTRAINT "animals_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "buyers" ADD CONSTRAINT "buyers_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_species_id_species_id_fk" FOREIGN KEY ("species_id") REFERENCES "public"."species"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exhibitors" ADD CONSTRAINT "exhibitors_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lot_buyers" ADD CONSTRAINT "lot_buyers_lot_id_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."lots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lot_buyers" ADD CONSTRAINT "lot_buyers_buyer_id_buyers_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."buyers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lots" ADD CONSTRAINT "lots_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lots" ADD CONSTRAINT "lots_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "public"."animals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_buyer_id_buyers_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."buyers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_state" ADD CONSTRAINT "sale_state_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_state" ADD CONSTRAINT "sale_state_current_lot_id_lots_id_fk" FOREIGN KEY ("current_lot_id") REFERENCES "public"."lots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "species" ADD CONSTRAINT "species_fair_id_fairs_id_fk" FOREIGN KEY ("fair_id") REFERENCES "public"."fairs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_ops" ADD CONSTRAINT "sync_ops_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weigh_ins" ADD CONSTRAINT "weigh_ins_animal_id_animals_id_fk" FOREIGN KEY ("animal_id") REFERENCES "public"."animals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weigh_ins" ADD CONSTRAINT "weigh_ins_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weigh_ins" ADD CONSTRAINT "weigh_ins_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "addons_lot_idx" ON "addons" USING btree ("lot_id");--> statement-breakpoint
CREATE INDEX "addons_buyer_idx" ON "addons" USING btree ("buyer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "animals_fair_tag_uq" ON "animals" USING btree ("fair_id","ear_tag");--> statement-breakpoint
CREATE INDEX "animals_exhibitor_idx" ON "animals" USING btree ("exhibitor_id");--> statement-breakpoint
CREATE INDEX "animals_class_idx" ON "animals" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "audit_fair_idx" ON "audit_log" USING btree ("fair_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "buyers_fair_bidder_uq" ON "buyers" USING btree ("fair_id","bidder_number") WHERE "buyers"."bidder_number" is not null;--> statement-breakpoint
CREATE INDEX "buyers_name_idx" ON "buyers" USING btree ("fair_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "classes_species_name_uq" ON "classes" USING btree ("species_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "exhibitors_fair_number_uq" ON "exhibitors" USING btree ("fair_id","number");--> statement-breakpoint
CREATE INDEX "exhibitors_name_idx" ON "exhibitors" USING btree ("fair_id","last_name","first_name");--> statement-breakpoint
CREATE UNIQUE INDEX "lot_buyers_lot_buyer_uq" ON "lot_buyers" USING btree ("lot_id","buyer_id");--> statement-breakpoint
CREATE INDEX "lot_buyers_buyer_idx" ON "lot_buyers" USING btree ("buyer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lots_fair_number_uq" ON "lots" USING btree ("fair_id","lot_number");--> statement-breakpoint
CREATE INDEX "payments_buyer_idx" ON "payments" USING btree ("buyer_id");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "species_fair_name_uq" ON "species" USING btree ("fair_id","name");--> statement-breakpoint
CREATE INDEX "weigh_ins_animal_idx" ON "weigh_ins" USING btree ("animal_id");