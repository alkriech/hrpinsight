-- Phase 3: request workflow
CREATE TABLE `requests` (
	`id` text PRIMARY KEY NOT NULL,
	`tracking_code` text NOT NULL,
	`status_token` text NOT NULL,
	`status` text NOT NULL DEFAULT 'DIAJUKAN',
	`full_name` text NOT NULL,
	`institution_origin` text NOT NULL DEFAULT '',
	`whatsapp` text NOT NULL DEFAULT '',
	`email` text NOT NULL DEFAULT '',
	`position` text NOT NULL DEFAULT '',
	`institution_name` text NOT NULL DEFAULT '',
	`general_purpose` text NOT NULL DEFAULT '',
	`specific_purpose` text NOT NULL DEFAULT '',
	`expectations` text NOT NULL DEFAULT '',
	`requested_activity` text NOT NULL DEFAULT '',
	`preferred_date` text NOT NULL DEFAULT '',
	`audience` text NOT NULL DEFAULT '',
	`participant_count` integer,
	`service_types_json` text NOT NULL DEFAULT '[]',
	`hrp_contact` text NOT NULL DEFAULT '',
	`signature_name` text NOT NULL DEFAULT '',
	`hode_note` text NOT NULL DEFAULT '',
	`rejection_reason` text NOT NULL DEFAULT '',
	`assigned_staff_id` text REFERENCES `members`(`id`),
	`assigned_by` text REFERENCES `members`(`id`),
	`assigned_at` text,
	`reviewed_by` text REFERENCES `members`(`id`),
	`reviewed_at` text,
	`completed_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `requests_tracking_code_unique` ON `requests` (`tracking_code`);
--> statement-breakpoint
CREATE UNIQUE INDEX `requests_status_token_unique` ON `requests` (`status_token`);
--> statement-breakpoint
CREATE INDEX `requests_status_created` ON `requests` (`status`,`created_at`);
--> statement-breakpoint
CREATE INDEX `requests_assigned_staff` ON `requests` (`assigned_staff_id`,`status`);
--> statement-breakpoint
CREATE TABLE `request_files` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL REFERENCES `requests`(`id`) ON DELETE CASCADE,
	`kind` text NOT NULL,
	`key` text NOT NULL,
	`filename` text NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `request_files_request` ON `request_files` (`request_id`,`kind`);
--> statement-breakpoint
CREATE TABLE `request_events` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL REFERENCES `requests`(`id`) ON DELETE CASCADE,
	`actor_id` text REFERENCES `members`(`id`),
	`actor_name` text NOT NULL DEFAULT '',
	`from_status` text NOT NULL DEFAULT '',
	`to_status` text NOT NULL DEFAULT '',
	`note` text NOT NULL DEFAULT '',
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `request_events_request` ON `request_events` (`request_id`,`created_at`);
--> statement-breakpoint
CREATE TABLE `service_items` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL REFERENCES `requests`(`id`) ON DELETE CASCADE,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`status` text NOT NULL DEFAULT 'PENDING',
	`pair_key` text NOT NULL DEFAULT '',
	`form_id` text REFERENCES `forms`(`id`),
	`link_url` text NOT NULL DEFAULT '',
	`link_sent_at` text,
	`completed_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `service_items_request` ON `service_items` (`request_id`,`kind`);
--> statement-breakpoint
CREATE INDEX `service_items_pair` ON `service_items` (`request_id`,`pair_key`);
--> statement-breakpoint
CREATE TABLE `request_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text REFERENCES `requests`(`id`) ON DELETE CASCADE,
	`channel` text NOT NULL,
	`recipient` text NOT NULL DEFAULT '',
	`subject` text NOT NULL DEFAULT '',
	`body` text NOT NULL DEFAULT '',
	`status` text NOT NULL DEFAULT 'logged',
	`detail` text NOT NULL DEFAULT '',
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `request_notifications_request` ON `request_notifications` (`request_id`,`created_at`);
