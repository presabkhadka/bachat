CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_unique` ON `categories` (`name`);--> statement-breakpoint
CREATE TABLE `category_rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`match_prefix` text NOT NULL,
	`category_id` text NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `category_rules_match_prefix_unique` ON `category_rules` (`match_prefix`);--> statement-breakpoint
CREATE TABLE `raw_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`sender` text NOT NULL,
	`body` text NOT NULL,
	`received_at` integer NOT NULL,
	`dedup_key` text NOT NULL,
	`status` text NOT NULL,
	`parse_error` text,
	`parser_version` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `raw_messages_dedup_key_uq` ON `raw_messages` (`dedup_key`);--> statement-breakpoint
CREATE INDEX `raw_messages_status_idx` ON `raw_messages` (`status`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`direction` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`merchant_or_counterparty` text,
	`description` text,
	`category_id` text,
	`occurred_at` integer,
	`received_at` integer NOT NULL,
	`reference` text,
	`balance_after_minor` integer,
	`account_mask` text,
	`source_message_id` text NOT NULL,
	`user_edited` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`source_message_id`) REFERENCES `raw_messages`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "transactions_amount_positive" CHECK("transactions"."amount_minor" > 0),
	CONSTRAINT "transactions_direction_valid" CHECK("transactions"."direction" in ('income', 'expense'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_source_message_uq` ON `transactions` (`source_message_id`);--> statement-breakpoint
CREATE INDEX `transactions_occurred_at_idx` ON `transactions` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `transactions_category_idx` ON `transactions` (`category_id`);