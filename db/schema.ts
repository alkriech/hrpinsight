import { sqliteTable, text, integer, real, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
export const workspace = sqliteTable('workspace', { id: text('id').primaryKey(), name: text('name').notNull(), ownerId: text('owner_id').notNull(), retentionDays: integer('retention_days').notNull().default(365), privacyContact: text('privacy_contact').notNull().default(''), privacyNotice: text('privacy_notice').notNull().default('HRP Insight menggunakan data peserta untuk mengevaluasi dan memperbaiki kualitas pelatihan. Identitas peserta hanya dapat diakses oleh petugas yang berwenang.'), landingRequestUrl: text('landing_request_url').notNull().default(''), landingFeedbackUrl: text('landing_feedback_url').notNull().default(''), createdAt: text('created_at').notNull() });
export const members = sqliteTable('members', { id: text('id').primaryKey(), username: text('username').notNull(), passwordHash: text('password_hash').notNull(), mustChangePassword: integer('must_change_password').notNull().default(0), totpCipher: text('totp_cipher'), totpLastCounter: integer('totp_last_counter').notNull().default(0), name: text('name').notNull(), role: text('role', { enum: ['admin', 'staf_hrp', 'pimpinan'] }).notNull(), active: integer('active').notNull().default(1), createdAt: text('created_at').notNull() }, t => [uniqueIndex('members_username_unique').on(t.username)]);
export const trainings = sqliteTable('trainings', { id: text('id').primaryKey(), name: text('name').notNull(), program: text('program').notNull(), status: text('status').notNull().default('Rencana'), startDate: text('start_date').notNull().default(''), endDate: text('end_date').notNull().default(''), location: text('location').notNull().default(''), facilitator: text('facilitator').notNull().default(''), detailsJson: text('details_json').notNull().default('{}'), createdBy: text('created_by').notNull().references(() => members.id), version: integer('version').notNull().default(1), createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(), banner: text('banner'), archived: integer('archived').notNull().default(0) }, t => [index('trainings_created_by').on(t.createdBy), index('trainings_active_start').on(t.archived, t.startDate), index('trainings_active_program_start').on(t.archived, t.program, t.startDate), index('trainings_active_status_start').on(t.archived, t.status, t.startDate), index('trainings_active_creator_start').on(t.archived, t.createdBy, t.startDate)]);
export const trainingMembers = sqliteTable('training_members', { trainingId: text('training_id').notNull().references(() => trainings.id, { onDelete: 'cascade' }), memberId: text('member_id').notNull().references(() => members.id, { onDelete: 'cascade' }) }, t => [uniqueIndex('training_members_unique').on(t.trainingId, t.memberId), index('training_members_member').on(t.memberId)]);
export const forms = sqliteTable('forms', { id: text('id').primaryKey(), trainingId: text('training_id').notNull().references(() => trainings.id, { onDelete: 'cascade' }), title: text('title').notNull(), type: text('type').notNull(), description: text('description').notNull().default(''), questionsJson: text('questions_json').notNull().default('[]'), status: text('status').notNull().default('draft'), shareHash: text('share_hash').notNull(), shareCipher: text('share_cipher').notNull(), expiresAt: text('expires_at'), pairQuestionId: text('pair_question_id'), version: integer('version').notNull().default(1), revision: integer('revision').notNull().default(1), lockedAt: text('locked_at'), submittedBy: text('submitted_by').references(() => members.id), submittedAt: text('submitted_at'), reviewedBy: text('reviewed_by').references(() => members.id), reviewedAt: text('reviewed_at'), reviewNote: text('review_note').notNull().default(''), createdBy: text('created_by').notNull().references(() => members.id), createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull() }, t => [uniqueIndex('forms_share_hash_unique').on(t.shareHash), index('forms_training_id').on(t.trainingId)]);
export const reportQc = sqliteTable('report_qc', { trainingId: text('training_id').primaryKey().references(() => trainings.id, { onDelete: 'cascade' }), status: text('status', { enum: ['pending', 'approved', 'rejected'] }).notNull().default('pending'), note: text('note').notNull().default(''), requestedBy: text('requested_by').references(() => members.id), requestedAt: text('requested_at'), reviewedBy: text('reviewed_by').references(() => members.id), reviewedAt: text('reviewed_at'), updatedAt: text('updated_at').notNull() }, t => [index('report_qc_status').on(t.status)]);
export const responses = sqliteTable('responses', { id: text('id').primaryKey(), formId: text('form_id').notNull().references(() => forms.id, { onDelete: 'cascade' }), participantKey: text('participant_key').notNull(), pairingBasis: text('pairing_basis').notNull(), answersCipher: text('answers_cipher').notNull(), score: real('score'), maxScore: real('max_score'), requestId: text('request_id').notNull(), receipt: text('receipt').notNull(), consentAt: text('consent_at').notNull(), privacySnapshot: text('privacy_snapshot').notNull(), expiresAt: text('expires_at').notNull(), excluded: integer('excluded').notNull().default(0), exclusionReason: text('exclusion_reason'), submittedAt: text('submitted_at').notNull() }, t => [uniqueIndex('responses_form_participant_unique').on(t.formId, t.participantKey), uniqueIndex('responses_request_unique').on(t.formId, t.requestId), index('responses_expiry').on(t.expiresAt), index('responses_form_expiry').on(t.formId, t.expiresAt)]);
export const templates = sqliteTable('templates', { id: text('id').primaryKey(), title: text('title').notNull(), type: text('type').notNull(), description: text('description').notNull().default(''), questionsJson: text('questions_json').notNull(), version: integer('version').notNull().default(1), createdBy: text('created_by').notNull().references(() => members.id), createdAt: text('created_at').notNull() });
export const media = sqliteTable('media', { id: text('id').primaryKey(), formId: text('form_id').notNull().references(() => forms.id, { onDelete: 'cascade' }), key: text('key').notNull(), mime: text('mime').notNull(), size: integer('size').notNull(), createdAt: text('created_at').notNull() }, t => [index('media_form_id').on(t.formId)]);
export const audit = sqliteTable('audit', { id: text('id').primaryKey(), actorId: text('actor_id'), actorName: text('actor_name').notNull(), action: text('action').notNull(), targetId: text('target_id'), detail: text('detail').notNull().default(''), createdAt: text('created_at').notNull() }, t => [index('audit_created_at').on(t.createdAt)]);
export const rateLimits = sqliteTable('rate_limits', { key: text('key').primaryKey(), count: integer('count').notNull(), expiresAt: integer('expires_at').notNull() }, t => [index('rate_limits_expiry').on(t.expiresAt)]);
export const sessions = sqliteTable('sessions', { hash: text('hash').primaryKey(), memberId: text('member_id').notNull().references(() => members.id, { onDelete: 'cascade' }), createdAt: integer('created_at').notNull(), expiresAt: integer('expires_at').notNull(), lastSeen: integer('last_seen').notNull(), reauthAt: integer('reauth_at').notNull() }, t => [index('sessions_member').on(t.memberId), index('sessions_expiry').on(t.expiresAt)]);
export const activityRequests = sqliteTable('activity_requests', { id: text('id').primaryKey(), name: text('name').notNull(), unit: text('unit').notNull().default(''), position: text('position').notNull().default(''), contact: text('contact').notNull(), topic: text('topic').notNull(), participantCount: integer('participant_count'), preferredDate: text('preferred_date').notNull().default(''), reason: text('reason').notNull(), status: text('status', { enum: ['new', 'handled'] }).notNull().default('new'), handledBy: text('handled_by').references(() => members.id), handledAt: text('handled_at'), trackingCode: text('tracking_code'), createdAt: text('created_at').notNull() }, t => [index('activity_requests_status').on(t.status), index('activity_requests_created_at').on(t.createdAt), uniqueIndex('activity_requests_tracking_code_unique').on(t.trackingCode)]);
export const publicFeedback = sqliteTable('public_feedback', { id: text('id').primaryKey(), name: text('name').notNull().default(''), contact: text('contact').notNull().default(''), training: text('training').notNull().default(''), message: text('message').notNull(), status: text('status', { enum: ['new', 'handled'] }).notNull().default('new'), handledBy: text('handled_by').references(() => members.id), handledAt: text('handled_at'), trackingCode: text('tracking_code'), createdAt: text('created_at').notNull() }, t => [index('public_feedback_status').on(t.status), index('public_feedback_created_at').on(t.createdAt), uniqueIndex('public_feedback_tracking_code_unique').on(t.trackingCode)]);
export const help = sqliteTable('help', { id: text('id').primaryKey(), authorId: text('author_id').notNull().references(() => members.id), authorName: text('author_name').notNull(), category: text('category', { enum: ['bug', 'saran'] }).notNull(), message: text('message').notNull(), mediaJson: text('media_json'), status: text('status', { enum: ['baru', 'diproses', 'selesai', 'ditolak'] }).notNull().default('baru'), createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull() }, t => [index('help_author').on(t.authorId), index('help_status').on(t.status), index('help_created_at').on(t.createdAt)]);
export const blogCategories = sqliteTable('blog_categories', { id: text('id').primaryKey(), name: text('name').notNull(), slug: text('slug').notNull(), createdAt: text('created_at').notNull() }, t => [uniqueIndex('blog_categories_slug_unique').on(t.slug), uniqueIndex('blog_categories_name_unique').on(t.name)]);
export const blogTags = sqliteTable('blog_tags', { id: text('id').primaryKey(), name: text('name').notNull(), slug: text('slug').notNull(), createdAt: text('created_at').notNull() }, t => [uniqueIndex('blog_tags_slug_unique').on(t.slug), uniqueIndex('blog_tags_name_unique').on(t.name)]);
export const blogPosts = sqliteTable('blog_posts', { id: text('id').primaryKey(), slug: text('slug').notNull(), title: text('title').notNull(), excerpt: text('excerpt').notNull().default(''), contentMd: text('content_md').notNull().default(''), coverKey: text('cover_key'), coverMime: text('cover_mime'), coverMediaId: text('cover_media_id'), author: text('author').notNull().default('Tim HRP'), categoryId: text('category_id').references(() => blogCategories.id), status: text('status', { enum: ['draft', 'published', 'archived'] }).notNull().default('draft'), publishedAt: text('published_at'), createdBy: text('created_by').references(() => members.id), updatedBy: text('updated_by').references(() => members.id), createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(), deletedAt: text('deleted_at') }, t => [uniqueIndex('blog_posts_slug_unique').on(t.slug), index('blog_posts_public').on(t.status, t.publishedAt), index('blog_posts_category').on(t.categoryId), index('blog_posts_author').on(t.author)]);
export const blogPostTags = sqliteTable('blog_post_tags', { postId: text('post_id').notNull().references(() => blogPosts.id, { onDelete: 'cascade' }), tagId: text('tag_id').notNull().references(() => blogTags.id, { onDelete: 'cascade' }) }, t => [uniqueIndex('blog_post_tags_unique').on(t.postId, t.tagId), index('blog_post_tags_tag').on(t.tagId)]);
export const blogMedia = sqliteTable('blog_media', { id: text('id').primaryKey(), key: text('key').notNull(), mime: text('mime').notNull(), size: integer('size').notNull(), postId: text('post_id').references(() => blogPosts.id, { onDelete: 'set null' }), uploadedBy: text('uploaded_by').references(() => members.id), createdAt: text('created_at').notNull() }, t => [index('blog_media_post').on(t.postId)]);
export const requests = sqliteTable('requests', {
  id: text('id').primaryKey(),
  trackingCode: text('tracking_code').notNull(),
  statusToken: text('status_token').notNull(),
  status: text('status', { enum: ['DIAJUKAN', 'DITINJAU', 'DITERIMA', 'DITOLAK', 'DITUGASKAN', 'DIPROSES', 'SELESAI'] }).notNull().default('DIAJUKAN'),
  fullName: text('full_name').notNull(),
  institutionOrigin: text('institution_origin').notNull().default(''),
  whatsapp: text('whatsapp').notNull().default(''),
  email: text('email').notNull().default(''),
  position: text('position').notNull().default(''),
  institutionName: text('institution_name').notNull().default(''),
  generalPurpose: text('general_purpose').notNull().default(''),
  specificPurpose: text('specific_purpose').notNull().default(''),
  expectations: text('expectations').notNull().default(''),
  requestedActivity: text('requested_activity').notNull().default(''),
  preferredDate: text('preferred_date').notNull().default(''),
  audience: text('audience').notNull().default(''),
  participantCount: integer('participant_count'),
  serviceTypesJson: text('service_types_json').notNull().default('[]'),
  hrpContact: text('hrp_contact').notNull().default(''),
  signatureName: text('signature_name').notNull().default(''),
  hodeNote: text('hode_note').notNull().default(''),
  rejectionReason: text('rejection_reason').notNull().default(''),
  assignedStaffId: text('assigned_staff_id').references(() => members.id),
  assignedBy: text('assigned_by').references(() => members.id),
  assignedAt: text('assigned_at'),
  reviewedBy: text('reviewed_by').references(() => members.id),
  reviewedAt: text('reviewed_at'),
  completedAt: text('completed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, t => [uniqueIndex('requests_tracking_code_unique').on(t.trackingCode), uniqueIndex('requests_status_token_unique').on(t.statusToken), index('requests_status_created').on(t.status, t.createdAt), index('requests_assigned_staff').on(t.assignedStaffId, t.status)]);
export const requestFiles = sqliteTable('request_files', {
  id: text('id').primaryKey(),
  requestId: text('request_id').notNull().references(() => requests.id, { onDelete: 'cascade' }),
  kind: text('kind', { enum: ['attachment', 'signature'] }).notNull(),
  key: text('key').notNull(),
  filename: text('filename').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [index('request_files_request').on(t.requestId, t.kind)]);
export const requestEvents = sqliteTable('request_events', {
  id: text('id').primaryKey(),
  requestId: text('request_id').notNull().references(() => requests.id, { onDelete: 'cascade' }),
  actorId: text('actor_id').references(() => members.id),
  actorName: text('actor_name').notNull().default(''),
  fromStatus: text('from_status').notNull().default(''),
  toStatus: text('to_status').notNull().default(''),
  note: text('note').notNull().default(''),
  createdAt: text('created_at').notNull(),
}, t => [index('request_events_request').on(t.requestId, t.createdAt)]);
export const serviceItems = sqliteTable('service_items', {
  id: text('id').primaryKey(),
  requestId: text('request_id').notNull().references(() => requests.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  name: text('name').notNull(),
  status: text('status', { enum: ['PENDING', 'SENT', 'DONE'] }).notNull().default('PENDING'),
  pairKey: text('pair_key').notNull().default(''),
  formId: text('form_id').references(() => forms.id),
  linkUrl: text('link_url').notNull().default(''),
  linkSentAt: text('link_sent_at'),
  completedAt: text('completed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
}, t => [index('service_items_request').on(t.requestId, t.kind), index('service_items_pair').on(t.requestId, t.pairKey)]);
export const requestNotifications = sqliteTable('request_notifications', {
  id: text('id').primaryKey(),
  requestId: text('request_id').references(() => requests.id, { onDelete: 'cascade' }),
  channel: text('channel').notNull(),
  recipient: text('recipient').notNull().default(''),
  subject: text('subject').notNull().default(''),
  body: text('body').notNull().default(''),
  status: text('status').notNull().default('logged'),
  detail: text('detail').notNull().default(''),
  createdAt: text('created_at').notNull(),
}, t => [index('request_notifications_request').on(t.requestId, t.createdAt)]);
