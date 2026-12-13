CREATE TABLE `report_qc` (
	`training_id` text PRIMARY KEY NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`requested_by` text,
	`requested_at` text,
	`reviewed_by` text,
	`reviewed_at` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`training_id`) REFERENCES `trainings`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`requested_by`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewed_by`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `report_qc_status` ON `report_qc` (`status`);--> statement-breakpoint
ALTER TABLE `forms` ADD `submitted_by` text REFERENCES members(id);--> statement-breakpoint
ALTER TABLE `forms` ADD `submitted_at` text;--> statement-breakpoint
ALTER TABLE `forms` ADD `reviewed_by` text REFERENCES members(id);--> statement-breakpoint
ALTER TABLE `forms` ADD `reviewed_at` text;--> statement-breakpoint
ALTER TABLE `forms` ADD `review_note` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `members` SET `role`='staf_hrp' WHERE `role`='staff';--> statement-breakpoint
UPDATE `members` SET `role`='pimpinan' WHERE `role`='analyst';