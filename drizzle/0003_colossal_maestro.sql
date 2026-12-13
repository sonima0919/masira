CREATE TABLE `language_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`exam` text NOT NULL,
	`pack_json` text NOT NULL,
	`reports_json` text DEFAULT '{}' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `language_attempts_owner_date` ON `language_attempts` (`user_id`,`created_at`);