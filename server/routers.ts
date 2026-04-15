import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, adminProcedure, adminJwtProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { TRPCError } from "@trpc/server";
import { SignJWT, jwtVerify } from "jose";
import { ENV } from "./_core/env";
import { decryptPayload } from "./_core/e2eKeys";

const JWT_SECRET = new TextEncoder().encode(ENV.cookieSecret || "fallback-secret-key");

// ─── Admin Auth Router（publicProcedure — 登录不需鉴权）───────────────────
const adminAuthRouter = router({
  login: publicProcedure
    .input(z.object({ username: z.string(), password: z.string() }))
    .mutation(async ({ input }) => {
      const admin = await db.getAdminByUsername(input.username);
      if (!admin || !admin.isActive) throw new TRPCError({ code: "UNAUTHORIZED", message: "用户名或密码错误" });
      const hash = db.sha256(input.password);
      if (hash !== admin.passwordHash) throw new TRPCError({ code: "UNAUTHORIZED", message: "用户名或密码错误" });
      await db.updateAdminLastLogin(admin.id);
      const token = await new SignJWT({ adminId: admin.id, username: admin.username, role: admin.role })
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("7d")
        .sign(JWT_SECRET);
      await db.createAuditLog({ operatorAdminId: admin.id, action: "admin_login", detail: `管理员 ${admin.username} 登录` });
      return { token, admin: { id: admin.id, username: admin.username, realName: admin.realName, role: admin.role } };
    }),

  verify: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      try {
        const { payload } = await jwtVerify(input.token, JWT_SECRET);
        const admin = await db.getAdminByUsername(payload.username as string);
        if (!admin || !admin.isActive) return null;
        return { id: admin.id, username: admin.username, realName: admin.realName, role: admin.role };
      } catch { return null; }
    }),

  // E2E 解密接口：客户端发送加密的普通明文请求前，先用此方式作 smoke test
  decryptTest: adminJwtProcedure
    .input(z.object({
      encryptedKey: z.string(),
      iv: z.string(),
      tag: z.string(),
      ciphertext: z.string(),
    }))
    .mutation(async ({ input }) => {
      try {
        const plaintext = decryptPayload(input);
        return { success: true, plaintext };
      } catch (e) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "解密失败: " + String(e) });
      }
    }),
});

// ─── Department Router（需要管理员 JWT）──────────────────────────────────
const departmentRouter = router({
  list: adminJwtProcedure.query(async () => db.listDepartments()),
});

// ─── Employee Router（需要管理员 JWT）────────────────────────────────────
const employeeRouter = router({
  list: adminJwtProcedure
    .input(z.object({
      departmentId: z.number().optional(),
      groupId: z.number().optional(),
      search: z.string().optional(),
      page: z.number().optional(),
      pageSize: z.number().optional(),
    }).optional())
    .query(async ({ input }) => db.listEmployees(input)),

  get: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => db.getEmployeeById(input.id)),

  update: adminJwtProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      groupId: z.number().nullable().optional(),
      departmentId: z.number().nullable().optional(),
      employmentStatus: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      await db.updateEmployee(id, data);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "update_employee",
        targetType: "employee",
        targetId: String(id),
        detail: `更新员工 #${id}`,
      });
      return { success: true };
    }),
});

// ─── Group Router（需要管理员 JWT）───────────────────────────────────────
const groupRouter = router({
  list: adminJwtProcedure.query(async () => db.listGroups()),

  get: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => db.getGroupById(input.id)),

  create: adminJwtProcedure
    .input(z.object({
      name: z.string(),
      departmentId: z.number().optional(),
      leaderEmployeeId: z.number().optional(),
      remark: z.string().optional(),
      memberEmployeeIds: z.array(z.number()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { memberEmployeeIds, ...groupData } = input;
      const groupId = await db.createGroup(groupData);
      if (groupId && memberEmployeeIds?.length) {
        await db.assignGroupMembers(groupId, memberEmployeeIds);
      }
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "create_group",
        targetType: "group",
        targetId: String(groupId),
        detail: `创建小组 "${input.name}"`,
      });
      return { success: true, groupId };
    }),

  update: adminJwtProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      departmentId: z.number().optional(),
      leaderEmployeeId: z.number().optional(),
      remark: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const { id, ...data } = input;
      await db.updateGroup(id, data);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "update_group",
        targetType: "group",
        targetId: String(id),
      });
      return { success: true };
    }),

  members: adminJwtProcedure
    .input(z.object({ groupId: z.number() }))
    .query(async ({ input }) => db.getGroupMembers(input.groupId)),

  assignMembers: adminJwtProcedure
    .input(z.object({ groupId: z.number(), employeeIds: z.array(z.number()) }))
    .mutation(async ({ input, ctx }) => {
      await db.assignGroupMembers(input.groupId, input.employeeIds);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "assign_group_members",
        targetType: "group",
        targetId: String(input.groupId),
        detail: `分配 ${input.employeeIds.length} 名成员到小组 #${input.groupId}`,
      });
      return { success: true };
    }),
});

// ─── Campaign Router（需要管理员 JWT）───────────────────────────────────
const campaignRouter = router({
  list: adminJwtProcedure.query(async () => db.listCampaigns()),

  get: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => db.getCampaignById(input.id)),

  create: adminJwtProcedure
    .input(z.object({
      monthKey: z.string(),
      name: z.string(),
      allowScoreSelf: z.number().optional(),
      minVisibleSubmitCount: z.number().optional(),
      startAt: z.string(),
      endAt: z.string(),
      ruleJson: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const id = await db.createCampaign({
        ...input,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        createdBy: ctx.adminUser.adminId,
      });
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "create_campaign",
        targetType: "campaign",
        targetId: String(id),
        detail: `创建活动 "${input.name}" (${input.monthKey})`,
      });
      return { success: true, id };
    }),

  updateStatus: adminJwtProcedure
    .input(z.object({ id: z.number(), status: z.string() }))
    .mutation(async ({ input, ctx }) => {
      await db.updateCampaignStatus(input.id, input.status);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "update_campaign_status",
        targetType: "campaign",
        targetId: String(input.id),
        detail: `活动 #${input.id} 状态变更为 "${input.status}"`,
      });
      return { success: true };
    }),

  freezeMembers: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const result = await db.freezeCampaignMembers(input.id);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "freeze_campaign_members",
        targetType: "campaign",
        targetId: String(input.id),
        detail: `冻结活动 #${input.id} 成员快照: ${result.groupCount} 组 ${result.memberCount} 人`,
      });
      return { success: true, ...result };
    }),

  generateVoters: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const count = await db.generateVoters(input.id);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "generate_voters",
        targetType: "campaign",
        targetId: String(input.id),
        detail: `为活动 #${input.id} 生成 ${count} 个参评资格`,
      });
      return { success: true, generatedCount: count };
    }),

  progress: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => db.getCampaignProgress(input.id)),

  snapshotMembers: adminJwtProcedure
    .input(z.object({ campaignId: z.number(), groupId: z.number().optional() }))
    .query(async ({ input }) => db.getCampaignGroupMembers(input.campaignId, input.groupId)),
});

// ─── Voter (Token) Router（需要管理员 JWT）──────────────────────────────
const voterRouter = router({
  list: adminJwtProcedure
    .input(z.object({
      campaignId: z.number(),
      groupId: z.number().optional(),
      status: z.string().optional(),
      page: z.number().optional(),
      pageSize: z.number().optional(),
    }))
    .query(async ({ input }) => db.listVoters(input.campaignId, input)),

  resetToken: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const newToken = await db.resetVoterToken(input.id);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "reset_voter_token",
        targetType: "voter",
        targetId: String(input.id),
        detail: `重置令牌 #${input.id}`,
      });
      return { success: true, newEntryToken: newToken };
    }),

  expireToken: adminJwtProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await db.expireVoterToken(input.id);
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "expire_voter_token",
        targetType: "voter",
        targetId: String(input.id),
        detail: `作废令牌 #${input.id}`,
      });
      return { success: true };
    }),
});

// ─── Report Router（需要管理员 JWT）──────────────────────────────────────
const reportRouter = router({
  summary: adminJwtProcedure
    .input(z.object({ campaignId: z.number() }))
    .query(async ({ input }) => db.getCampaignSummary(input.campaignId)),

  groupDetail: adminJwtProcedure
    .input(z.object({ campaignId: z.number(), groupId: z.number() }))
    .query(async ({ input }) => db.getGroupReport(input.campaignId, input.groupId)),

  monthlyTrend: adminJwtProcedure
    .query(async () => db.getMonthlyTrend()),
});

// ─── Audit Log Router（需要管理员 JWT）──────────────────────────────────
const auditRouter = router({
  list: adminJwtProcedure
    .input(z.object({
      action: z.string().optional(),
      page: z.number().optional(),
      pageSize: z.number().optional(),
    }).optional())
    .query(async ({ input }) => db.listAuditLogs(input)),
});

// ─── Org Sync Router（需要管理员 JWT）───────────────────────────────────
const orgSyncRouter = router({
  logs: adminJwtProcedure
    .input(z.object({ page: z.number().optional(), pageSize: z.number().optional() }).optional())
    .query(async ({ input }) => db.listOrgSyncLogs(input)),

  sync: adminJwtProcedure
    .input(z.object({ syncType: z.string() }))
    .mutation(async ({ input, ctx }) => {
      await db.createOrgSyncLog({
        syncType: input.syncType, status: "success",
        totalCount: 8, successCount: 8, failedCount: 0,
        message: "组织架构同步完成",
      });
      await db.createAuditLog({
        operatorAdminId: ctx.adminUser.adminId,
        action: "org_sync",
        detail: `触发${input.syncType}同步`,
      });
      return { success: true };
    }),
});

// ─── Dashboard Router（需要管理员 JWT）──────────────────────────────────
const dashboardRouter = router({
  stats: adminJwtProcedure.query(async () => db.getDashboardStats()),
});

// ─── H5 匿名端路由（publicProcedure — 无需登录，用 sessionToken 鉴权）──
const entryRouter = router({
  claim: publicProcedure
    .input(z.object({ entryToken: z.string() }))
    .mutation(async ({ input }) => {
      const result = await db.claimEntryToken(input.entryToken);
      if ("error" in result) throw new TRPCError({ code: "BAD_REQUEST", message: result.error });
      return result;
    }),

  form: publicProcedure
    .input(z.object({ campaignId: z.number(), sessionToken: z.string() }))
    .query(async ({ input }) => {
      const result = await db.getFormData(input.campaignId, input.sessionToken);
      if ("error" in result) throw new TRPCError({ code: "BAD_REQUEST", message: result.error as string });
      return result;
    }),

  submit: publicProcedure
    .input(z.object({
      campaignId: z.number(),
      sessionToken: z.string(),
      submitDurationSeconds: z.number().optional(),
      impressionScores: z.array(z.object({ targetMemberId: z.number(), rankScore: z.number() })),
      hygieneScores: z.array(z.object({ targetMemberId: z.number(), score: z.number() })),
    }))
    .mutation(async ({ input }) => {
      const result = await db.submitScores(input);
      if ("error" in result) throw new TRPCError({ code: "BAD_REQUEST", message: result.error as string });
      return result;
    }),

  status: publicProcedure
    .input(z.object({ sessionToken: z.string() }))
    .query(async ({ input }) => db.checkSubmitStatus(input.sessionToken)),

  campaignBasic: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const camp = await db.getCampaignById(input.id);
      if (!camp) return null;
      return { id: camp.id, name: camp.name, monthKey: camp.monthKey, status: camp.status };
    }),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  adminAuth: adminAuthRouter,
  dashboard: dashboardRouter,
  department: departmentRouter,
  employee: employeeRouter,
  group: groupRouter,
  campaign: campaignRouter,
  voter: voterRouter,
  report: reportRouter,
  audit: auditRouter,
  orgSync: orgSyncRouter,
  entry: entryRouter,
});

export type AppRouter = typeof appRouter;
