CREATE TABLE `dashboard_preparations` (
	`user_id` text PRIMARY KEY NOT NULL,
	`profile_key` text NOT NULL,
	`step` integer DEFAULT 0 NOT NULL,
	`state_json` text DEFAULT '{}' NOT NULL,
	`report_id` text,
	`error_json` text,
	`locked_until` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL
);
