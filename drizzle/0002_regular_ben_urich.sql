CREATE TABLE `resume_files` (
	`user_id` text PRIMARY KEY NOT NULL,
	`object_key` text NOT NULL,
	`filename` text NOT NULL,
	`size` integer NOT NULL,
	`uploaded_at` text NOT NULL
);
