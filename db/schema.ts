import {sqliteTable, primaryKey, text, integer, index, uniqueIndex} from 'drizzle-orm/sqlite-core';
export const workspaces = sqliteTable('user_workspaces', {
  userId:text('user_id').primaryKey(), state:text('state_json').notNull(),
  revision:integer('revision').notNull().default(1),
  createdAt:text('created_at').notNull(), updatedAt:text('updated_at').notNull()
});
export const aiUsage = sqliteTable('ai_usage', {
  scope:text('scope').primaryKey(), count:integer('count').notNull().default(0), lastAt:integer('last_at').notNull()
});
export const aiReports = sqliteTable('ai_reports', {
  id:text('id').primaryKey(), userId:text('user_id').notNull(), task:text('task').notNull(),
  report:text('report_json').notNull(), createdAt:text('created_at').notNull()
}, t => [index('ai_reports_owner_date').on(t.userId,t.createdAt)]);
export const accountCredentials = sqliteTable('account_credentials', {
  userId:text('user_id').primaryKey(), username:text('username').notNull(),
  name:text('name').notNull(), phone:text('phone').notNull(),
  passwordHash:text('password_hash').notNull(), passwordSalt:text('password_salt').notNull(),
  createdAt:text('created_at').notNull()
},t=>[uniqueIndex('account_username_unique').on(t.username)]);
export const accountSessions = sqliteTable('account_sessions', {
  tokenHash:text('token_hash').primaryKey(), userId:text('user_id').notNull(),
  expiresAt:integer('expires_at').notNull(), createdAt:integer('created_at').notNull()
},t=>[index('account_sessions_user').on(t.userId),index('account_sessions_expiry').on(t.expiresAt)]);
export const authLimits = sqliteTable('auth_limits', {
  scope:text('scope').primaryKey(), count:integer('count').notNull(), expiresAt:integer('expires_at').notNull()
});
export const resumeFiles = sqliteTable('resume_files', {
  userId:text('user_id').primaryKey(), objectKey:text('object_key').notNull(),
  filename:text('filename').notNull(), size:integer('size').notNull(),
  uploadedAt:text('uploaded_at').notNull()
});
export const languageAttempts = sqliteTable('language_attempts', {
 id:text('id').primaryKey(),userId:text('user_id').notNull(),exam:text('exam').notNull(),
 pack:text('pack_json').notNull(),reports:text('reports_json').notNull().default('{}'),
 revision:integer('revision').notNull().default(1),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
},t=>[index('language_attempts_owner_date').on(t.userId,t.createdAt)]);
export const dashboardPreparations=sqliteTable('dashboard_preparations',{
 userId:text('user_id').primaryKey(),profileKey:text('profile_key').notNull(),step:integer('step').notNull().default(0),state:text('state_json').notNull().default('{}'),reportId:text('report_id'),error:text('error_json'),lockedUntil:integer('locked_until').notNull().default(0),updatedAt:integer('updated_at').notNull()
});
export const practiceAttempts=sqliteTable('practice_attempts',{
 id:text('id').primaryKey(),userId:text('user_id').notNull(),examId:text('exam_id').notNull(),snapshot:text('exam_snapshot'),sections:text('sections_json').notNull(),currentSection:integer('current_section').notNull().default(0),drafts:text('drafts_json').notNull().default('{}'),results:text('results_json').notNull().default('{}'),reports:text('reports_json').notNull().default('{}'),deadlineAt:integer('deadline_at').notNull(),revision:integer('revision').notNull().default(1),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
},t=>[index('practice_attempts_owner_date').on(t.userId,t.createdAt)]);
export const adminCredentials=sqliteTable('admin_credentials',{
 id:text('id').primaryKey(),username:text('username').notNull(),passwordHash:text('password_hash').notNull(),passwordSalt:text('password_salt').notNull(),createdAt:integer('created_at').notNull()
});
export const adminSessions=sqliteTable('admin_sessions',{
 tokenHash:text('token_hash').primaryKey(),adminId:text('admin_id').notNull(),expiresAt:integer('expires_at').notNull(),createdAt:integer('created_at').notNull()
},t=>[index('admin_session_expiry').on(t.expiresAt)]);
export const practiceLibrary=sqliteTable('practice_library',{
 id:text('id').primaryKey(),draft:text('draft_json').notNull(),published:text('published_json'),status:text('status').notNull().default('draft'),revision:integer('revision').notNull().default(1),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
});
export const practiceAssets=sqliteTable('practice_assets',{
 id:text('id').primaryKey(),exerciseId:text('exercise_id').notNull(),kind:text('kind').notNull(),objectKey:text('object_key').notNull(),filename:text('filename').notNull(),mimeType:text('mime_type').notNull(),size:integer('size').notNull(),active:integer('active').notNull().default(1),createdAt:text('created_at').notNull()
},t=>[index('practice_asset_exercise').on(t.exerciseId)]);
export const resourceLibrary=sqliteTable('resource_library',{
 id:text('id').primaryKey(),draft:text('draft_json').notNull(),published:text('published_json'),status:text('status').notNull().default('draft'),revision:integer('revision').notNull().default(1),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
});
export const resourceAssets=sqliteTable('resource_assets',{
 id:text('id').primaryKey(),resourceId:text('resource_id').notNull(),kind:text('kind').notNull(),objectKey:text('object_key').notNull(),filename:text('filename').notNull(),mimeType:text('mime_type').notNull(),size:integer('size').notNull(),active:integer('active').notNull().default(1),createdAt:text('created_at').notNull()
},t=>[index('resource_asset_resource').on(t.resourceId)]);

export const practiceRecordings=sqliteTable('practice_recordings',{
 attemptId:text('attempt_id').notNull().references(()=>practiceAttempts.id,{onDelete:'cascade'}),userId:text('user_id').notNull(),sectionId:text('section_id').notNull(),questionId:text('question_id').notNull(),objectKey:text('object_key').notNull(),mimeType:text('mime_type').notNull(),size:integer('size').notNull(),updatedAt:text('updated_at').notNull()
},t=>[primaryKey({columns:[t.attemptId,t.sectionId,t.questionId]}),index('practice_recordings_owner').on(t.userId,t.attemptId)]);

export const bookRecordings=sqliteTable('book_recordings',{
 userId:text('user_id').notNull().references(()=>workspaces.userId,{onDelete:'cascade'}),
 exerciseKey:text('exercise_key').notNull(),bookPage:integer('book_page').notNull(),
 objectKey:text('object_key').notNull(),mimeType:text('mime_type').notNull(),
 size:integer('size').notNull(),updatedAt:text('updated_at').notNull()
},t=>[primaryKey({columns:[t.userId,t.exerciseKey]}),index('book_recordings_owner_page').on(t.userId,t.bookPage)]);
