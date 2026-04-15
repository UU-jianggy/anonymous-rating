import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { getKeyPair } from "./e2eKeys";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  // 启动时预生成 RSA 密钥对（E2E 加密用）
  getKeyPair();

  const app = express();
  const server = createServer(app);

  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // ── E2E 公钥端点 ──────────────────────────────────────────────────────
  // GET /api/pubkey  →  返回 RSA 公钥 PEM，供客户端加密会话密钥
  app.get("/api/pubkey", (_req, res) => {
    const { publicKeyPem } = getKeyPair();
    res.json({
      publicKey: publicKeyPem,
      algorithm: "RSA-OAEP",
      keySize: 2048,
      aesMode: "AES-256-GCM",
    });
  });

  // ── OAuth callback ────────────────────────────────────────────────────
  registerOAuthRoutes(app);

  // ── tRPC API ──────────────────────────────────────────────────────────
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    console.log(`[E2E] Public key available at http://localhost:${port}/api/pubkey`);
  });
}

startServer().catch(console.error);
