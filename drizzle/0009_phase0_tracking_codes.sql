ALTER TABLE `activity_requests` ADD COLUMN `tracking_code` text;--> statement-breakpoint
CREATE UNIQUE INDEX `activity_requests_tracking_code_unique` ON `activity_requests` (`tracking_code`);--> statement-breakpoint
ALTER TABLE `public_feedback` ADD COLUMN `tracking_code` text;--> statement-breakpoint
CREATE UNIQUE INDEX `public_feedback_tracking_code_unique` ON `public_feedback` (`tracking_code`);
