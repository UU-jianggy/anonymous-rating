import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;

/** 公开接口：无需任何鉴权 */
export const publicProcedure = t.procedure;

// ── Manus OAuth 用户鉴权 ──────────────────────────────────────────────
const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  }),
);

// ── 管理员 JWT 鉴权（独立于 OAuth，供管理后台使用）────────────────────
const requireAdminJwt = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.adminUser) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "请先登录管理后台 (10003)",
    });
  }

  return next({
    ctx: {
      ...ctx,
      adminUser: ctx.adminUser,
    },
  });
});

/**
 * 管理后台专用 procedure
 * 需要请求头携带: Authorization: Bearer <admin_jwt>
 */
export const adminJwtProcedure = t.procedure.use(requireAdminJwt);
