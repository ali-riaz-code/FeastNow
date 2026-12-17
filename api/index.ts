// Vercel serverless entry for the FeastNow API.
//
// A single function (api/index.ts) handles every /api/* request via the
// "/api/:path*" rewrite in vercel.json (which preserves the original URL, so
// Express sees e.g. /api/auth/login). This keeps the exact same routes and
// behaviour as the previous always-on server — only the hosting model changed
// (serverless instead of a long-running node process). No business logic is
// altered here.
//
// The app is built lazily (on first request) and any startup error is returned
// as JSON instead of an opaque FUNCTION_INVOCATION_FAILED, so a misconfigured
// deployment is self-explanatory.
import type { IncomingMessage, ServerResponse } from "http";
import { createApp } from "../backend/src/app";
import { createBrevoOtpEmailSender } from "../backend/src/lib/mailer";

let cachedApp: ReturnType<typeof createApp> | null = null;

async function buildApp() {
  if (cachedApp) return cachedApp;

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error("Missing required environment variable: JWT_SECRET.");
  }

  // Dynamic import so a Prisma generation problem is caught and reported here
  // rather than crashing the whole function at module load.
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();

  const frontendOrigins = (process.env.FRONTEND_ORIGIN ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  // Email (Brevo) is only needed for signup OTPs, not for login. If it is not
  // configured we install a sender that fails loudly when used, so login keeps
  // working even if the email vars are missing.
  const brevoKey = process.env.BREVO_API_KEY;
  const emailFrom = process.env.EMAIL_FROM ?? "FeastNow <no-reply@feastnow.app>";
  const sendOtpEmail =
    brevoKey !== undefined && brevoKey !== ""
      ? createBrevoOtpEmailSender(brevoKey, emailFrom).send
      : async () => {
          throw new Error("Email (Brevo) is not configured on the server.");
        };

  cachedApp = createApp({ prisma, jwtSecret, frontendOrigins, sendOtpEmail });
  return cachedApp;
}

// "ok", or a Prisma error code (e.g. P1001 = can't reach the database, P2021/P2022
// = missing table/column). Codes only: error messages can contain the host name.
async function checkDatabase(): Promise<string> {
  try {
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();
    try {
      await prisma.user.findFirst();
      await prisma.otpChallenge.findFirst();
      await prisma.restaurantProfile.findFirst();
      await prisma.order.findFirst();
      await prisma.deliveryPartnerProfile.findFirst();
    } finally {
      await prisma.$disconnect();
    }
    return "ok";
  } catch (err) {
    const e = err as { code?: string; errorCode?: string; name?: string };
    return e.code ?? e.errorCode ?? e.name ?? "error";
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = req.url ?? "";

  // Lightweight, secret-free diagnostic so a broken deploy explains itself.
  // Matches /api/health, /health, and Vercel-rewritten paths like /api/index.
  if (url === "/api/health" || url === "/health" || url === "/api/index" || url.includes("/health")) {
    sendJson(res, 200, {
      ok: true,
      database: await checkDatabase(),
      env: {
        jwt: Boolean(process.env.JWT_SECRET),
        db: Boolean(process.env.DATABASE_URL),
        brevo: Boolean(process.env.BREVO_API_KEY),
      },
    });
    return;
  }

  try {
    const app = await buildApp();
    app(req, res);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : "Internal server error.",
    });
  }
}