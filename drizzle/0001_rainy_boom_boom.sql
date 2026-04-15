CREATE TABLE `admin_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(64) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`real_name` varchar(64),
	`admin_role` varchar(32) NOT NULL DEFAULT 'admin',
	`is_active` tinyint NOT NULL DEFAULT 1,
	`last_login_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `admin_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `admin_users_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE TABLE `anon_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaign_id` int NOT NULL,
	`voter_id` int NOT NULL,
	`session_token_hash` char(64) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`consumed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `anon_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `anon_sessions_session_token_hash_unique` UNIQUE(`session_token_hash`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`operator_admin_id` int,
	`action` varchar(64) NOT NULL,
	`target_type` varchar(64),
	`target_id` varchar(64),
	`detail` text,
	`ip` varchar(64),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `campaign_group_members` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaign_id` int NOT NULL,
	`group_id` int NOT NULL,
	`employee_id` int NOT NULL,
	`employee_name` varchar(128) NOT NULL,
	`sort_no` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `campaign_group_members_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `campaign_voters` (
	`id` int AUTO_INCREMENT NOT NULL,
	`campaign_id` int NOT NULL,
	`employee_id` int NOT NULL,
	`group_id` int NOT NULL,
	`employee_hash` char(64) NOT NULL,
	`entry_token_hash` char(64) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'unused',
	`claimed_at` timestamp,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `campaign_voters_id` PRIMARY KEY(`id`),
	CONSTRAINT `campaign_voters_entry_token_hash_unique` UNIQUE(`entry_token_hash`)
);
--> statement-breakpoint
CREATE TABLE `campaigns` (
	`id` int AUTO_INCREMENT NOT NULL,
	`month_key` char(7) NOT NULL,
	`name` varchar(128) NOT NULL,
	`status` varchar(16) NOT NULL DEFAULT 'draft',
	`allow_score_self` tinyint NOT NULL DEFAULT 1,
	`min_visible_submit_count` int NOT NULL DEFAULT 5,
	`start_at` timestamp NOT NULL,
	`end_at` timestamp NOT NULL,
	`rule_json` text,
	`created_by` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `campaigns_id` PRIMARY KEY(`id`),
	CONSTRAINT `campaigns_month_key_unique` UNIQUE(`month_key`)
);
--> statement-breakpoint
CREATE TABLE `departments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dingtalk_dept_id` varchar(64) NOT NULL,
	`parent_dept_id` int,
	`name` varchar(128) NOT NULL,
	`dept_path` varchar(512),
	`is_active` tinyint NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `departments_id` PRIMARY KEY(`id`),
	CONSTRAINT `departments_dingtalk_dept_id_unique` UNIQUE(`dingtalk_dept_id`)
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dingtalk_user_id` varchar(128) NOT NULL,
	`job_no` varchar(64),
	`name` varchar(128) NOT NULL,
	`mobile_mask` varchar(32),
	`email` varchar(128),
	`department_id` int,
	`group_id` int,
	`employment_status` tinyint NOT NULL DEFAULT 1,
	`joined_at` timestamp,
	`left_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employees_id` PRIMARY KEY(`id`),
	CONSTRAINT `employees_dingtalk_user_id_unique` UNIQUE(`dingtalk_user_id`)
);
--> statement-breakpoint
CREATE TABLE `groups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(128) NOT NULL,
	`department_id` int,
	`leader_employee_id` int,
	`is_active` tinyint NOT NULL DEFAULT 1,
	`remark` varchar(255),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `groups_id` PRIMARY KEY(`id`),
	CONSTRAINT `groups_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `hygiene_scores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`batch_uuid` char(36) NOT NULL,
	`target_member_id` int NOT NULL,
	`score` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `hygiene_scores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `impression_scores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`batch_uuid` char(36) NOT NULL,
	`target_member_id` int NOT NULL,
	`rank_score` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `impression_scores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `org_sync_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sync_type` varchar(32) NOT NULL,
	`sync_status` varchar(16) NOT NULL,
	`total_count` int NOT NULL DEFAULT 0,
	`success_count` int NOT NULL DEFAULT 0,
	`failed_count` int NOT NULL DEFAULT 0,
	`message` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `org_sync_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `submission_batches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`batch_uuid` char(36) NOT NULL,
	`campaign_id` int NOT NULL,
	`group_id` int NOT NULL,
	`member_count` int NOT NULL,
	`ip_hash` char(64),
	`ua_hash` char(64),
	`risk_level` varchar(16) NOT NULL DEFAULT 'low',
	`submit_duration_seconds` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `submission_batches_id` PRIMARY KEY(`id`),
	CONSTRAINT `submission_batches_batch_uuid_unique` UNIQUE(`batch_uuid`)
);
