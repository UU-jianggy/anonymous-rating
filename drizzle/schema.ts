import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, char, tinyint, bigint, uniqueIndex, index } from "drizzle-orm/mysql-core";

// ─── Core user table (Manus OAuth) ───
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── 1. 部门表 departments ───
export const departments = mysqlTable("departments", {
  id: int("id").autoincrement().primaryKey(),
  dingtalkDeptId: varchar("dingtalk_dept_id", { length: 64 }).notNull().unique(),
  parentDeptId: int("parent_dept_id"),
  name: varchar("name", { length: 128 }).notNull(),
  deptPath: varchar("dept_path", { length: 512 }),
  isActive: tinyint("is_active").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ─── 2. 小组表 groups ───
export const groups = mysqlTable("groups", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull().unique(),
  departmentId: int("department_id"),
  leaderEmployeeId: int("leader_employee_id"),
  isActive: tinyint("is_active").notNull().default(1),
  remark: varchar("remark", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ─── 3. 员工表 employees ───
export const employees = mysqlTable("employees", {
  id: int("id").autoincrement().primaryKey(),
  dingtalkUserId: varchar("dingtalk_user_id", { length: 128 }).notNull().unique(),
  jobNo: varchar("job_no", { length: 64 }),
  name: varchar("name", { length: 128 }).notNull(),
  mobileMask: varchar("mobile_mask", { length: 32 }),
  email: varchar("email", { length: 128 }),
  departmentId: int("department_id"),
  groupId: int("group_id"),
  employmentStatus: tinyint("employment_status").notNull().default(1),
  joinedAt: timestamp("joined_at"),
  leftAt: timestamp("left_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ─── 4. 管理员表 admin_users ───
export const adminUsers = mysqlTable("admin_users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  realName: varchar("real_name", { length: 64 }),
  role: varchar("admin_role", { length: 32 }).notNull().default("admin"),
  isActive: tinyint("is_active").notNull().default(1),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ─── 5. 活动表 campaigns ───
export const campaigns = mysqlTable("campaigns", {
  id: int("id").autoincrement().primaryKey(),
  monthKey: char("month_key", { length: 7 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  status: varchar("status", { length: 16 }).notNull().default("draft"),
  allowScoreSelf: tinyint("allow_score_self").notNull().default(1),
  minVisibleSubmitCount: int("min_visible_submit_count").notNull().default(5),
  startAt: timestamp("start_at").notNull(),
  endAt: timestamp("end_at").notNull(),
  ruleJson: text("rule_json"),
  createdBy: int("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ─── 6. 活动成员快照表 campaign_group_members ───
export const campaignGroupMembers = mysqlTable("campaign_group_members", {
  id: int("id").autoincrement().primaryKey(),
  campaignId: int("campaign_id").notNull(),
  groupId: int("group_id").notNull(),
  employeeId: int("employee_id").notNull(),
  employeeName: varchar("employee_name", { length: 128 }).notNull(),
  sortNo: int("sort_no").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── 7. 参评资格表 campaign_voters ───
export const campaignVoters = mysqlTable("campaign_voters", {
  id: int("id").autoincrement().primaryKey(),
  campaignId: int("campaign_id").notNull(),
  employeeId: int("employee_id").notNull(),
  groupId: int("group_id").notNull(),
  employeeHash: char("employee_hash", { length: 64 }).notNull(),
  entryTokenHash: char("entry_token_hash", { length: 64 }).notNull().unique(),
  status: varchar("status", { length: 16 }).notNull().default("unused"),
  claimedAt: timestamp("claimed_at"),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});

// ─── 8. 匿名会话表 anon_sessions ───
export const anonSessions = mysqlTable("anon_sessions", {
  id: int("id").autoincrement().primaryKey(),
  campaignId: int("campaign_id").notNull(),
  voterId: int("voter_id").notNull(),
  sessionTokenHash: char("session_token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  consumedAt: timestamp("consumed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── 9. 提交批次表 submission_batches ───
export const submissionBatches = mysqlTable("submission_batches", {
  id: int("id").autoincrement().primaryKey(),
  batchUuid: char("batch_uuid", { length: 36 }).notNull().unique(),
  campaignId: int("campaign_id").notNull(),
  groupId: int("group_id").notNull(),
  memberCount: int("member_count").notNull(),
  ipHash: char("ip_hash", { length: 64 }),
  uaHash: char("ua_hash", { length: 64 }),
  riskLevel: varchar("risk_level", { length: 16 }).notNull().default("low"),
  submitDurationSeconds: int("submit_duration_seconds"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── 10. 印象分表 impression_scores ───
export const impressionScores = mysqlTable("impression_scores", {
  id: int("id").autoincrement().primaryKey(),
  batchUuid: char("batch_uuid", { length: 36 }).notNull(),
  targetMemberId: int("target_member_id").notNull(),
  rankScore: int("rank_score").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── 11. 卫生分表 hygiene_scores ───
export const hygieneScores = mysqlTable("hygiene_scores", {
  id: int("id").autoincrement().primaryKey(),
  batchUuid: char("batch_uuid", { length: 36 }).notNull(),
  targetMemberId: int("target_member_id").notNull(),
  score: int("score").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── 12. 审计日志表 audit_logs ───
export const auditLogs = mysqlTable("audit_logs", {
  id: int("id").autoincrement().primaryKey(),
  operatorAdminId: int("operator_admin_id"),
  action: varchar("action", { length: 64 }).notNull(),
  targetType: varchar("target_type", { length: 64 }),
  targetId: varchar("target_id", { length: 64 }),
  detail: text("detail"),
  ip: varchar("ip", { length: 64 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── 13. 组织同步日志表 org_sync_logs ───
export const orgSyncLogs = mysqlTable("org_sync_logs", {
  id: int("id").autoincrement().primaryKey(),
  syncType: varchar("sync_type", { length: 32 }).notNull(),
  status: varchar("sync_status", { length: 16 }).notNull(),
  totalCount: int("total_count").notNull().default(0),
  successCount: int("success_count").notNull().default(0),
  failedCount: int("failed_count").notNull().default(0),
  message: text("message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
