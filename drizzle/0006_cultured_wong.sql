ALTER TABLE `trainings` ADD `archived` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `trainings_active_start` ON `trainings` (`archived`,`start_date`);--> statement-breakpoint
CREATE INDEX `trainings_active_program_start` ON `trainings` (`archived`,`program`,`start_date`);--> statement-breakpoint
CREATE INDEX `trainings_active_status_start` ON `trainings` (`archived`,`status`,`start_date`);--> statement-breakpoint
CREATE INDEX `trainings_active_creator_start` ON `trainings` (`archived`,`created_by`,`start_date`);--> statement-breakpoint
CREATE INDEX `responses_form_expiry` ON `responses` (`form_id`,`expires_at`);
