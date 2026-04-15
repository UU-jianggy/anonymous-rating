import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { getLoginUrl } from "./const";
import "./index.css";

const queryClient = new QueryClient();

// ── 未授权时自动跳转 ─────────────────────────────────────────────────
const ADMIN_UNAUTHED_MSG = "请先登录管理后台 (10003)";

const redirectOnUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const msg = error.message;

  // Manus OAuth 未登录
  if (msg === UNAUTHED_ERR_MSG) {
    window.location.href = getLoginUrl();
    return;
  }

  // 管理员 JWT 过期或无效 → 跳回管理员登录页
  if (msg === ADMIN_UNAUTHED_MSG) {
    localStorage.removeItem("admin_token");
    localStorage.removeItem("admin_info");
    if (!window.location.pathname.startsWith("/admin/login")) {
      window.location.href = "/admin/login";
    }
  }
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectOnUnauthorized(error);
    console.error("[API Query Error]", error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectOnUnauthorized(error);
    console.error("[API Mutation Error]", error);
  }
});

// ── tRPC 客户端：自动携带管理员 JWT ─────────────────────────────────
const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      /**
       * 自动注入请求头:
       *   Authorization: Bearer <admin_token>  (如果 localStorage 有)
       */
      headers() {
        const token = localStorage.getItem("admin_token");
        return token
          ? { Authorization: `Bearer ${token}` }
          : {};
      },
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
