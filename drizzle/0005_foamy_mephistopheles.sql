CREATE TABLE `practice_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`exam_id` text NOT NULL,
	`sections_json` text NOT NULL,
	`current_section` integer DEFAULT 0 NOT NULL,
	`drafts_json` text DEFAULT '{}' NOT NULL,
	`results_json` text DEFAULT '{}' NOT NULL,
	`reports_json` text DEFAULT '{}' NOT NULL,
	`deadline_at` integer NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `practice_attempts_owner_date` ON `practice_attempts` (`user_id`,`created_at`);