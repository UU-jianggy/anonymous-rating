# 匿名月度评分系统

> 基于 React + tRPC + Drizzle ORM + MySQL 构建的匿名员工月度互评平台

## 功能概览

- 🏢 **组织架构管理** — 部门、小组、员工三级管理
- 📋 **评分活动管理** — 创建活动、冻结成员快照、生成一次性令牌
- 🔒 **匿名评分 H5 端** — 凭令牌进入、印象分拖拽排序 + 卫生分整数打分
- 📊 **结果报表** — 提交进度、小组汇总、月度趋势图
- 🔐 **端到端加密** — RSA-OAEP + AES-256-GCM 应用层 E2E 加密
- 📝 **审计日志** — 所有管理员操作自动记录

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | React 19 + Vite + TailwindCSS v4 + shadcn/ui |
| 状态/请求 | TanStack Query + tRPC v11 |
| 后端 | Express + tRPC + tsx |
| ORM | Drizzle ORM (MySQL) |
| 鉴权 | JWT (jose) HS256 |
| 加密 | RSA-OAEP 2048 + AES-256-GCM |
| 数据库 | MySQL 5.7+ |

## 快速开始

### 1. 安装依赖

```bash
pnpm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，填写 DATABASE_URL 和 JWT_SECRET
```

### 3. 初始化数据库

```bash
# 确保 MySQL 已运行，然后执行迁移
pnpm db:push
```

或手动导入 `drizzle/0001_rainy_boom_boom.sql`（MySQL 5.7 需将 `(now())` 替换为 `CURRENT_TIMESTAMP`）

### 4. 创建管理员账号

```sql
INSERT INTO admin_users (username, password_hash, real_name, admin_role, is_active)
VALUES ('admin', SHA2('your_password', 256), '超级管理员', 'super_admin', 1);
```

### 5. 启动开发服务器

```bash
pnpm dev
# 服务运行在 http://localhost:3000
```

## 安全说明

- 管理后台所有 API 需携带 `Authorization: Bearer <token>` 才可访问
- H5 匿名端使用一次性 sessionToken 鉴权，不存储任何个人身份信息
- 应用层 E2E 加密：服务端每次启动生成 RSA-2048 密钥对，客户端用 AES-256-GCM 加密请求数据
- 密码使用 SHA-256 哈希存储

## 目录结构

```
├── client/          # React 前端
│   └── src/
│       ├── pages/   # 页面组件
│       ├── lib/     # 工具库 (trpc, crypto)
│       └── components/
├── server/          # Express + tRPC 后端
│   ├── _core/       # 核心模块 (auth, context, e2e crypto)
│   ├── db.ts        # 数据库操作层
│   └── routers.ts   # tRPC 路由定义
├── drizzle/         # 数据库 Schema + 迁移文件
└── shared/          # 前后端共享类型/常量
```

## License

MIT
