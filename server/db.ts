import { eq, and, desc, sql, inArray, like, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser, users,
  departments, employees, groups, adminUsers,
  campaigns, campaignGroupMembers, campaignVoters,
  anonSessions, submissionBatches, impressionScores,
  hygieneScores, auditLogs, orgSyncLogs,
} from "../drizzle/schema";
import { ENV } from './_core/env';
import crypto from "crypto";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── User (OAuth) ───
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
    if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
    else if (user.openId === ENV.ownerOpenId) { values.role = 'admin'; updateSet.role = 'admin'; }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) { console.error("[Database] Failed to upsert user:", error); throw error; }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Helper: SHA-256 hash ───
export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

// ─── Admin Users ───
export async function getAdminByUsername(username: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(adminUsers).where(eq(adminUsers.username, username)).limit(1);
  return rows[0] ?? null;
}

export async function updateAdminLastLogin(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, id));
}

export async function listAdminUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(adminUsers).orderBy(desc(adminUsers.createdAt));
}

// ─── Departments ───
export async function listDepartments() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(departments).orderBy(departments.id);
}

export async function createDepartment(data: { dingtalkDeptId: string; name: string; parentDeptId?: number; deptPath?: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(departments).values(data).onDuplicateKeyUpdate({ set: { name: data.name, deptPath: data.deptPath } });
}

// ─── Employees ───
export async function listEmployees(opts?: { departmentId?: number; groupId?: number; search?: string; page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 20;
  const conditions = [];
  if (opts?.departmentId) conditions.push(eq(employees.departmentId, opts.departmentId));
  if (opts?.groupId) conditions.push(eq(employees.groupId, opts.groupId));
  if (opts?.search) conditions.push(or(like(employees.name, `%${opts.search}%`), like(employees.jobNo, `%${opts.search}%`)));
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [items, countResult] = await Promise.all([
    db.select().from(employees).where(where).orderBy(employees.id).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)` }).from(employees).where(where),
  ]);
  return { items, total: Number(countResult[0]?.count ?? 0) };
}

export async function getEmployeeById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(employees).where(eq(employees.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function updateEmployee(id: number, data: Partial<{ name: string; groupId: number | null; departmentId: number | null; employmentStatus: number }>) {
  const db = await getDb();
  if (!db) return;
  await db.update(employees).set(data).where(eq(employees.id, id));
}

// ─── Groups ───
export async function listGroups() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(groups).where(eq(groups.isActive, 1)).orderBy(groups.id);
}

export async function createGroup(data: { name: string; departmentId?: number; leaderEmployeeId?: number; remark?: string }) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(groups).values({ ...data, isActive: 1 });
  return result[0].insertId;
}

export async function updateGroup(id: number, data: Partial<{ name: string; departmentId: number; leaderEmployeeId: number; remark: string; isActive: number }>) {
  const db = await getDb();
  if (!db) return;
  await db.update(groups).set(data).where(eq(groups.id, id));
}

export async function getGroupById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(groups).where(eq(groups.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function assignGroupMembers(groupId: number, employeeIds: number[]) {
  const db = await getDb();
  if (!db) return;
  // Remove old members from this group
  await db.update(employees).set({ groupId: null }).where(eq(employees.groupId, groupId));
  // Assign new members
  if (employeeIds.length > 0) {
    for (const eid of employeeIds) {
      await db.update(employees).set({ groupId }).where(eq(employees.id, eid));
    }
  }
}

export async function getGroupMembers(groupId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(employees).where(eq(employees.groupId, groupId)).orderBy(employees.id);
}

// ─── Campaigns ───
export async function listCampaigns() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(campaigns).orderBy(desc(campaigns.createdAt));
}

export async function getCampaignById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createCampaign(data: {
  monthKey: string; name: string; allowScoreSelf?: number;
  minVisibleSubmitCount?: number; startAt: Date; endAt: Date;
  ruleJson?: string; createdBy?: number;
}) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.insert(campaigns).values({
    ...data,
    allowScoreSelf: data.allowScoreSelf ?? 1,
    minVisibleSubmitCount: data.minVisibleSubmitCount ?? 5,
    status: "draft",
  });
  return result[0].insertId;
}

export async function updateCampaignStatus(id: number, status: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(campaigns).set({ status }).where(eq(campaigns.id, id));
}

// ─── Campaign Group Members (Freeze Snapshot) ───
export async function freezeCampaignMembers(campaignId: number) {
  const db = await getDb();
  if (!db) return { groupCount: 0, memberCount: 0 };
  // Delete existing snapshot
  await db.delete(campaignGroupMembers).where(eq(campaignGroupMembers.campaignId, campaignId));
  // Get all active groups and their members
  const activeGroups = await db.select().from(groups).where(eq(groups.isActive, 1));
  let totalMembers = 0;
  for (const group of activeGroups) {
    const members = await db.select().from(employees)
      .where(and(eq(employees.groupId, group.id), eq(employees.employmentStatus, 1)));
    for (let i = 0; i < members.length; i++) {
      await db.insert(campaignGroupMembers).values({
        campaignId, groupId: group.id, employeeId: members[i].id,
        employeeName: members[i].name, sortNo: i + 1,
      });
      totalMembers++;
    }
  }
  return { groupCount: activeGroups.length, memberCount: totalMembers };
}

export async function getCampaignGroupMembers(campaignId: number, groupId?: number) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(campaignGroupMembers.campaignId, campaignId)];
  if (groupId) conditions.push(eq(campaignGroupMembers.groupId, groupId));
  return db.select().from(campaignGroupMembers).where(and(...conditions)).orderBy(campaignGroupMembers.sortNo);
}

// ─── Campaign Voters (Generate Entry Tokens) ───
export async function generateVoters(campaignId: number) {
  const db = await getDb();
  if (!db) return 0;
  // Delete existing voters for this campaign
  await db.delete(campaignVoters).where(eq(campaignVoters.campaignId, campaignId));
  // Get all snapshot members
  const members = await db.select().from(campaignGroupMembers)
    .where(eq(campaignGroupMembers.campaignId, campaignId));
  // Track unique employees (one voter per employee per campaign)
  const seen = new Set<number>();
  let count = 0;
  for (const m of members) {
    if (seen.has(m.employeeId)) continue;
    seen.add(m.employeeId);
    const plainToken = crypto.randomUUID();
    const tokenHash = sha256(plainToken);
    const employeeHash = sha256(`${campaignId}_${m.employeeId}`);
    await db.insert(campaignVoters).values({
      campaignId, employeeId: m.employeeId, groupId: m.groupId,
      employeeHash, entryTokenHash: tokenHash, status: "unused",
    });
    count++;
  }
  return count;
}

export async function listVoters(campaignId: number, opts?: { groupId?: number; status?: string; page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 20;
  const conditions = [eq(campaignVoters.campaignId, campaignId)];
  if (opts?.groupId) conditions.push(eq(campaignVoters.groupId, opts.groupId));
  if (opts?.status) conditions.push(eq(campaignVoters.status, opts.status));
  const where = and(...conditions);
  const [items, countResult] = await Promise.all([
    db.select().from(campaignVoters).where(where).orderBy(campaignVoters.id).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)` }).from(campaignVoters).where(where),
  ]);
  return { items, total: Number(countResult[0]?.count ?? 0) };
}

export async function getVoterById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(campaignVoters).where(eq(campaignVoters.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function resetVoterToken(id: number) {
  const db = await getDb();
  if (!db) return null;
  const plainToken = crypto.randomUUID();
  const tokenHash = sha256(plainToken);
  await db.update(campaignVoters).set({
    entryTokenHash: tokenHash, status: "unused", claimedAt: null, usedAt: null,
  }).where(eq(campaignVoters.id, id));
  return plainToken;
}

export async function expireVoterToken(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(campaignVoters).set({ status: "expired" }).where(eq(campaignVoters.id, id));
}

// ─── Anonymous Entry (H5) ───
export async function claimEntryToken(entryToken: string) {
  const db = await getDb();
  if (!db) return { error: "db_unavailable" };
  const tokenHash = sha256(entryToken);
  const voters = await db.select().from(campaignVoters).where(eq(campaignVoters.entryTokenHash, tokenHash)).limit(1);
  if (voters.length === 0) return { error: "invalid_token" };
  const voter = voters[0];
  if (voter.status === "used") return { error: "token_used" };
  if (voter.status === "expired") return { error: "token_expired" };
  // Check campaign status
  const camp = await db.select().from(campaigns).where(eq(campaigns.id, voter.campaignId)).limit(1);
  if (camp.length === 0) return { error: "campaign_not_found" };
  if (camp[0].status !== "active") return { error: "campaign_not_active" };
  // Create anonymous session
  const sessionToken = crypto.randomUUID();
  const sessionHash = sha256(sessionToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  await db.insert(anonSessions).values({
    campaignId: voter.campaignId, voterId: voter.id,
    sessionTokenHash: sessionHash, expiresAt,
  });
  // Mark voter as claimed
  await db.update(campaignVoters).set({ status: "claimed", claimedAt: new Date() })
    .where(eq(campaignVoters.id, voter.id));
  return {
    success: true, campaignId: voter.campaignId,
    sessionToken, expiresAt: expiresAt.toISOString(),
  };
}

// ─── Get Form Data (H5) ───
export async function getFormData(campaignId: number, sessionToken: string) {
  const db = await getDb();
  if (!db) return { error: "db_unavailable" };
  const sessionHash = sha256(sessionToken);
  const sessions = await db.select().from(anonSessions)
    .where(eq(anonSessions.sessionTokenHash, sessionHash)).limit(1);
  if (sessions.length === 0) return { error: "invalid_session" };
  const session = sessions[0];
  if (session.consumedAt) return { error: "session_consumed" };
  if (new Date(session.expiresAt) < new Date()) return { error: "session_expired" };
  // Get voter info
  const voter = await db.select().from(campaignVoters).where(eq(campaignVoters.id, session.voterId)).limit(1);
  if (voter.length === 0) return { error: "voter_not_found" };
  // Get campaign
  const camp = await db.select().from(campaigns).where(eq(campaigns.id, campaignId)).limit(1);
  if (camp.length === 0) return { error: "campaign_not_found" };
  // Get group members from snapshot
  const members = await db.select().from(campaignGroupMembers)
    .where(and(eq(campaignGroupMembers.campaignId, campaignId), eq(campaignGroupMembers.groupId, voter[0].groupId)))
    .orderBy(campaignGroupMembers.sortNo);
  const ruleJson = camp[0].ruleJson ? JSON.parse(camp[0].ruleJson) : {
    impression_score: { enabled: true, mode: "rank" },
    hygiene_score: { enabled: true, range_start: 1, range_end: 100 },
  };
  return {
    success: true,
    campaignId, campaignName: camp[0].name,
    groupId: voter[0].groupId,
    allowScoreSelf: camp[0].allowScoreSelf,
    members: members.map(m => ({ targetMemberId: m.id, employeeName: m.employeeName })),
    rules: {
      impression_score: { enabled: ruleJson.impression_score?.enabled ?? true, type: "rank", rangeStart: 1, rangeEnd: members.length },
      hygiene_score: { enabled: ruleJson.hygiene_score?.enabled ?? true, type: "integer", rangeStart: 1, rangeEnd: 100 },
    },
  };
}

// ─── Submit Scores (H5) ───
export async function submitScores(data: {
  campaignId: number; sessionToken: string; submitDurationSeconds?: number;
  impressionScores: { targetMemberId: number; rankScore: number }[];
  hygieneScores: { targetMemberId: number; score: number }[];
  ipHash?: string; uaHash?: string;
}) {
  const db = await getDb();
  if (!db) return { error: "db_unavailable" };
  const sessionHash = sha256(data.sessionToken);
  // 1. Validate session
  const sessions = await db.select().from(anonSessions)
    .where(eq(anonSessions.sessionTokenHash, sessionHash)).limit(1);
  if (sessions.length === 0) return { error: "invalid_session", code: 3003 };
  const session = sessions[0];
  if (session.consumedAt) return { error: "session_consumed", code: 3003 };
  if (new Date(session.expiresAt) < new Date()) return { error: "session_expired", code: 3003 };
  // 2. Validate voter
  const voter = await db.select().from(campaignVoters).where(eq(campaignVoters.id, session.voterId)).limit(1);
  if (voter.length === 0) return { error: "voter_not_found", code: 3001 };
  if (voter[0].status === "used") return { error: "already_submitted", code: 4004 };
  // 3. Validate campaign
  const camp = await db.select().from(campaigns).where(eq(campaigns.id, data.campaignId)).limit(1);
  if (camp.length === 0) return { error: "campaign_not_found", code: 2001 };
  if (camp[0].status !== "active") return { error: "campaign_not_active", code: 2003 };
  // 4. Validate members
  const members = await db.select().from(campaignGroupMembers)
    .where(and(eq(campaignGroupMembers.campaignId, data.campaignId), eq(campaignGroupMembers.groupId, voter[0].groupId)));
  const memberIds = new Set(members.map(m => m.id));
  const submittedImpressionIds = new Set(data.impressionScores.map(s => s.targetMemberId));
  const submittedHygieneIds = new Set(data.hygieneScores.map(s => s.targetMemberId));
  // Check all members are covered
  for (const mid of Array.from(memberIds)) {
    if (!submittedImpressionIds.has(mid)) return { error: "missing_member_impression", code: 4001 };
    if (!submittedHygieneIds.has(mid)) return { error: "missing_member_hygiene", code: 4001 };
  }
  // 5. Validate impression scores (complete non-repeating ranking)
  const ranks = data.impressionScores.map(s => s.rankScore).sort((a, b) => a - b);
  const expectedRanks = Array.from({ length: members.length }, (_, i) => i + 1);
  if (JSON.stringify(ranks) !== JSON.stringify(expectedRanks)) return { error: "invalid_impression_ranking", code: 4002 };
  // 6. Validate hygiene scores (1-100)
  for (const s of data.hygieneScores) {
    if (s.score < 1 || s.score > 100 || !Number.isInteger(s.score)) return { error: "invalid_hygiene_score", code: 4003 };
  }
  // 7. Write data in transaction-like manner
  const batchUuid = crypto.randomUUID();
  await db.insert(submissionBatches).values({
    batchUuid, campaignId: data.campaignId, groupId: voter[0].groupId,
    memberCount: members.length, ipHash: data.ipHash ?? null,
    uaHash: data.uaHash ?? null, submitDurationSeconds: data.submitDurationSeconds ?? null,
  });
  for (const s of data.impressionScores) {
    await db.insert(impressionScores).values({ batchUuid, targetMemberId: s.targetMemberId, rankScore: s.rankScore });
  }
  for (const s of data.hygieneScores) {
    await db.insert(hygieneScores).values({ batchUuid, targetMemberId: s.targetMemberId, score: s.score });
  }
  // 8. Mark voter as used
  await db.update(campaignVoters).set({ status: "used", usedAt: new Date() })
    .where(eq(campaignVoters.id, voter[0].id));
  // 9. Consume session
  await db.update(anonSessions).set({ consumedAt: new Date() })
    .where(eq(anonSessions.id, session.id));
  return { success: true, batchUuid, submittedAt: new Date().toISOString() };
}

// ─── Check Submit Status (H5) ───
export async function checkSubmitStatus(sessionToken: string) {
  const db = await getDb();
  if (!db) return { submitted: false };
  const sessionHash = sha256(sessionToken);
  const sessions = await db.select().from(anonSessions)
    .where(eq(anonSessions.sessionTokenHash, sessionHash)).limit(1);
  if (sessions.length === 0) return { submitted: false, error: "invalid_session" };
  return { submitted: !!sessions[0].consumedAt };
}

// ─── Reports ───
export async function getCampaignProgress(campaignId: number) {
  const db = await getDb();
  if (!db) return null;
  const totalVoters = await db.select({ count: sql<number>`count(*)` }).from(campaignVoters)
    .where(eq(campaignVoters.campaignId, campaignId));
  const submittedVoters = await db.select({ count: sql<number>`count(*)` }).from(campaignVoters)
    .where(and(eq(campaignVoters.campaignId, campaignId), eq(campaignVoters.status, "used")));
  // Group progress
  const groupProgress = await db.select({
    groupId: campaignVoters.groupId,
    totalVoters: sql<number>`count(*)`,
    submittedCount: sql<number>`SUM(CASE WHEN ${campaignVoters.status} = 'used' THEN 1 ELSE 0 END)`,
  }).from(campaignVoters)
    .where(eq(campaignVoters.campaignId, campaignId))
    .groupBy(campaignVoters.groupId);
  // Get group names
  const groupIds = groupProgress.map(g => g.groupId);
  const groupList = groupIds.length > 0
    ? await db.select().from(groups).where(inArray(groups.id, groupIds))
    : [];
  const groupMap = new Map(groupList.map(g => [g.id, g.name]));
  const total = Number(totalVoters[0]?.count ?? 0);
  const submitted = Number(submittedVoters[0]?.count ?? 0);
  return {
    campaignId, totalVoters: total, submittedCount: submitted,
    submittedRate: total > 0 ? Math.round((submitted / total) * 10000) / 100 : 0,
    groupProgress: groupProgress.map(g => ({
      groupId: g.groupId,
      groupName: groupMap.get(g.groupId) ?? "未知小组",
      totalVoters: Number(g.totalVoters),
      submittedCount: Number(g.submittedCount),
    })),
  };
}

export async function getCampaignSummary(campaignId: number) {
  const db = await getDb();
  if (!db) return null;
  const camp = await getCampaignById(campaignId);
  if (!camp) return null;
  // Get all groups in this campaign
  const groupsInCampaign = await db.selectDistinct({ groupId: campaignGroupMembers.groupId })
    .from(campaignGroupMembers).where(eq(campaignGroupMembers.campaignId, campaignId));
  const result: any[] = [];
  for (const { groupId } of groupsInCampaign) {
    const group = await getGroupById(groupId);
    // Count valid submissions
    const batchCount = await db.select({ count: sql<number>`count(*)` }).from(submissionBatches)
      .where(and(eq(submissionBatches.campaignId, campaignId), eq(submissionBatches.groupId, groupId)));
    const validCount = Number(batchCount[0]?.count ?? 0);
    if (validCount < camp.minVisibleSubmitCount) {
      result.push({ groupId, groupName: group?.name ?? "未知", validSubmitCount: validCount, hidden: true });
      continue;
    }
    // Get members
    const members = await db.select().from(campaignGroupMembers)
      .where(and(eq(campaignGroupMembers.campaignId, campaignId), eq(campaignGroupMembers.groupId, groupId)));
    // Get impression scores
    const batches = await db.select().from(submissionBatches)
      .where(and(eq(submissionBatches.campaignId, campaignId), eq(submissionBatches.groupId, groupId)));
    const batchUuids = batches.map(b => b.batchUuid);
    let impressionRank: any[] = [];
    let avgHygieneScore = 0;
    if (batchUuids.length > 0) {
      // Impression rank averages
      const impressionAvg = await db.select({
        targetMemberId: impressionScores.targetMemberId,
        avgRank: sql<number>`AVG(${impressionScores.rankScore})`,
      }).from(impressionScores)
        .where(inArray(impressionScores.batchUuid, batchUuids))
        .groupBy(impressionScores.targetMemberId);
      const memberMap = new Map(members.map(m => [m.id, m.employeeName]));
      impressionRank = impressionAvg.map(r => ({
        targetMemberId: r.targetMemberId,
        employeeName: memberMap.get(r.targetMemberId) ?? "未知",
        avgRank: Math.round(Number(r.avgRank) * 100) / 100,
      })).sort((a, b) => a.avgRank - b.avgRank);
      // Hygiene average
      const hygieneAvg = await db.select({
        avg: sql<number>`AVG(${hygieneScores.score})`,
      }).from(hygieneScores).where(inArray(hygieneScores.batchUuid, batchUuids));
      avgHygieneScore = Math.round(Number(hygieneAvg[0]?.avg ?? 0) * 100) / 100;
    }
    result.push({
      groupId, groupName: group?.name ?? "未知", validSubmitCount: validCount,
      hidden: false, avgHygieneScore, impressionRankResult: impressionRank,
    });
  }
  return { campaignId, groups: result };
}

export async function getGroupReport(campaignId: number, groupId: number) {
  const db = await getDb();
  if (!db) return null;
  const camp = await getCampaignById(campaignId);
  if (!camp) return null;
  const members = await db.select().from(campaignGroupMembers)
    .where(and(eq(campaignGroupMembers.campaignId, campaignId), eq(campaignGroupMembers.groupId, groupId)));
  const batches = await db.select().from(submissionBatches)
    .where(and(eq(submissionBatches.campaignId, campaignId), eq(submissionBatches.groupId, groupId)));
  const batchUuids = batches.map(b => b.batchUuid);
  if (batchUuids.length === 0) return { members: [], batches: 0 };
  const memberMap = new Map(members.map(m => [m.id, m.employeeName]));
  // Get per-member stats
  const impressionAvg = await db.select({
    targetMemberId: impressionScores.targetMemberId,
    avgRank: sql<number>`AVG(${impressionScores.rankScore})`,
  }).from(impressionScores).where(inArray(impressionScores.batchUuid, batchUuids))
    .groupBy(impressionScores.targetMemberId);
  const hygieneAvg = await db.select({
    targetMemberId: hygieneScores.targetMemberId,
    avgScore: sql<number>`AVG(${hygieneScores.score})`,
  }).from(hygieneScores).where(inArray(hygieneScores.batchUuid, batchUuids))
    .groupBy(hygieneScores.targetMemberId);
  const impressionMap = new Map(impressionAvg.map(r => [r.targetMemberId, Number(r.avgRank)]));
  const hygieneMap = new Map(hygieneAvg.map(r => [r.targetMemberId, Number(r.avgScore)]));
  const memberStats = members.map(m => ({
    memberId: m.id, employeeName: m.employeeName,
    avgImpressionRank: Math.round((impressionMap.get(m.id) ?? 0) * 100) / 100,
    avgHygieneScore: Math.round((hygieneMap.get(m.id) ?? 0) * 100) / 100,
  })).sort((a, b) => a.avgImpressionRank - b.avgImpressionRank);
  return { members: memberStats, batches: batchUuids.length };
}

// ─── Audit Logs ───
export async function createAuditLog(data: { operatorAdminId?: number; action: string; targetType?: string; targetId?: string; detail?: string; ip?: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(auditLogs).values(data);
}

export async function listAuditLogs(opts?: { action?: string; page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 20;
  const conditions = [];
  if (opts?.action) conditions.push(eq(auditLogs.action, opts.action));
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [items, countResult] = await Promise.all([
    db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)` }).from(auditLogs).where(where),
  ]);
  return { items, total: Number(countResult[0]?.count ?? 0) };
}

// ─── Org Sync Logs ───
export async function createOrgSyncLog(data: { syncType: string; status: string; totalCount: number; successCount: number; failedCount: number; message?: string }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(orgSyncLogs).values(data);
}

export async function listOrgSyncLogs(opts?: { page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 20;
  const [items, countResult] = await Promise.all([
    db.select().from(orgSyncLogs).orderBy(desc(orgSyncLogs.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ count: sql<number>`count(*)` }).from(orgSyncLogs),
  ]);
  return { items, total: Number(countResult[0]?.count ?? 0) };
}

// ─── Dashboard Stats ───
export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return null;
  const [deptCount, empCount, groupCount, campaignCount, activeCampaign] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(departments).where(eq(departments.isActive, 1)),
    db.select({ count: sql<number>`count(*)` }).from(employees).where(eq(employees.employmentStatus, 1)),
    db.select({ count: sql<number>`count(*)` }).from(groups).where(eq(groups.isActive, 1)),
    db.select({ count: sql<number>`count(*)` }).from(campaigns),
    db.select().from(campaigns).where(eq(campaigns.status, "active")).limit(1),
  ]);
  return {
    departmentCount: Number(deptCount[0]?.count ?? 0),
    employeeCount: Number(empCount[0]?.count ?? 0),
    groupCount: Number(groupCount[0]?.count ?? 0),
    campaignCount: Number(campaignCount[0]?.count ?? 0),
    activeCampaign: activeCampaign[0] ?? null,
  };
}

// ─── Monthly Trend ───
export async function getMonthlyTrend() {
  const db = await getDb();
  if (!db) return [];
  // Get all campaigns ordered by monthKey
  const allCampaigns = await db.select().from(campaigns).orderBy(campaigns.monthKey);
  const result: any[] = [];
  for (const camp of allCampaigns) {
    const voterCount = await db.select({ count: sql<number>`count(*)` }).from(campaignVoters)
      .where(eq(campaignVoters.campaignId, camp.id));
    const submittedCount = await db.select({ count: sql<number>`count(*)` }).from(campaignVoters)
      .where(and(eq(campaignVoters.campaignId, camp.id), eq(campaignVoters.status, "used")));
    const total = Number(voterCount[0]?.count ?? 0);
    const submitted = Number(submittedCount[0]?.count ?? 0);
    // Get avg hygiene score for this campaign
    const batches = await db.select().from(submissionBatches).where(eq(submissionBatches.campaignId, camp.id));
    const batchUuids = batches.map(b => b.batchUuid);
    let avgHygiene = 0;
    if (batchUuids.length > 0) {
      const hygieneAvg = await db.select({ avg: sql<number>`AVG(${hygieneScores.score})` })
        .from(hygieneScores).where(inArray(hygieneScores.batchUuid, batchUuids));
      avgHygiene = Math.round(Number(hygieneAvg[0]?.avg ?? 0) * 100) / 100;
    }
    result.push({
      monthKey: camp.monthKey,
      campaignName: camp.name,
      totalVoters: total,
      submittedCount: submitted,
      submittedRate: total > 0 ? Math.round((submitted / total) * 100) : 0,
      avgHygieneScore: avgHygiene,
    });
  }
  return result;
}
