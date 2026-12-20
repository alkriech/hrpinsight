CREATE TABLE `blog_categories` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `created_at` text NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX `blog_categories_slug_unique` ON `blog_categories` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `blog_categories_name_unique` ON `blog_categories` (`name`);--> statement-breakpoint
CREATE TABLE `blog_tags` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `slug` text NOT NULL,
  `created_at` text NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX `blog_tags_slug_unique` ON `blog_tags` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `blog_tags_name_unique` ON `blog_tags` (`name`);--> statement-breakpoint
CREATE TABLE `blog_posts` (
  `id` text PRIMARY KEY NOT NULL,
  `slug` text NOT NULL,
  `title` text NOT NULL,
  `excerpt` text DEFAULT '' NOT NULL,
  `content_md` text DEFAULT '' NOT NULL,
  `cover_key` text,
  `cover_mime` text,
  `cover_media_id` text,
  `author` text DEFAULT 'Tim HRP' NOT NULL,
  `category_id` text REFERENCES `blog_categories`(`id`),
  `status` text DEFAULT 'draft' NOT NULL,
  `published_at` text,
  `created_by` text REFERENCES `members`(`id`),
  `updated_by` text REFERENCES `members`(`id`),
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL,
  `deleted_at` text
);--> statement-breakpoint
CREATE UNIQUE INDEX `blog_posts_slug_unique` ON `blog_posts` (`slug`);--> statement-breakpoint
CREATE INDEX `blog_posts_public` ON `blog_posts` (`status`,`published_at`);--> statement-breakpoint
CREATE INDEX `blog_posts_category` ON `blog_posts` (`category_id`);--> statement-breakpoint
CREATE INDEX `blog_posts_author` ON `blog_posts` (`author`);--> statement-breakpoint
CREATE TABLE `blog_post_tags` (
  `post_id` text NOT NULL REFERENCES `blog_posts`(`id`) ON DELETE cascade,
  `tag_id` text NOT NULL REFERENCES `blog_tags`(`id`) ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `blog_post_tags_unique` ON `blog_post_tags` (`post_id`,`tag_id`);--> statement-breakpoint
CREATE INDEX `blog_post_tags_tag` ON `blog_post_tags` (`tag_id`);--> statement-breakpoint
CREATE TABLE `blog_media` (
  `id` text PRIMARY KEY NOT NULL,
  `key` text NOT NULL,
  `mime` text NOT NULL,
  `size` integer NOT NULL,
  `post_id` text REFERENCES `blog_posts`(`id`) ON DELETE set null,
  `uploaded_by` text REFERENCES `members`(`id`),
  `created_at` text NOT NULL
);--> statement-breakpoint
CREATE INDEX `blog_media_post` ON `blog_media` (`post_id`);
