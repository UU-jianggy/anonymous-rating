import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { sdk } from "./sdk";
import { jwtVerify } from "jose";
import { ENV } from "./env";
import * as db from "../db";

const JWT_SECRET = new TextEncoder().encode(
  ENV.cookieSecret || "fallback-secret-key"
);

export type AdminJwtPayload = {
  adminId: number;
  username: string;
  role: string;
};

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
  /** 已验证的管理员 JWT payload（仅 admin 路由使用） */
  adminUser: AdminJwtPayload | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;
  let adminUser: AdminJwtPayload | null = null;

  // 1. 尝试 Manus OAuth session（H5/普通用户）
  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch {
    user = null;
  }

  // 2. 尝试管理员 JWT（来自 Authorization: Bearer <token> 或 x-admin-token header）
  try {
    const authHeader =
      opts.req.headers["authorization"] ||
      opts.req.headers["x-admin-token"];
    let token: string | undefined;

    if (typeof authHeader === "string") {
      // 支持 "Bearer <token>" 或直接是 "<token>"
      token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7)
        : authHeader;
    }

    if (token) {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      const adminId = payload.adminId as number;
      const username = payload.username as string;
      const role = payload.role as string;

      // 验证管理员还存在且仍活跃
      const admin = await db.getAdminByUsername(username);
      if (admin && admin.isActive && admin.id === adminId) {
        adminUser = { adminId, username, role };
      }
    }
  } catch {
    adminUser = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
    adminUser,
  };
}
