CREATE TABLE `activity_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`unit` text DEFAULT '' NOT NULL,
	`position` text DEFAULT '' NOT NULL,
	`contact` text NOT NULL,
	`topic` text NOT NULL,
	`participant_count` integer,
	`preferred_date` text DEFAULT '' NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`handled_by` text,
	`handled_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`handled_by`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `activity_requests_status` ON `activity_requests` (`status`);--> statement-breakpoint
CREATE INDEX `activity_requests_created_at` ON `activity_requests` (`created_at`);--> statement-breakpoint
CREATE TABLE `public_feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`contact` text DEFAULT '' NOT NULL,
	`training` text DEFAULT '' NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'new' NOT NULL,
	`handled_by` text,
	`handled_at` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`handled_by`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `public_feedback_status` ON `public_feedback` (`status`);--> statement-breakpoint
CREATE INDEX `public_feedback_created_at` ON `public_feedback` (`created_at`);