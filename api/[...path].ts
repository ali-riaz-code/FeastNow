// Vercel serverless entry for the FeastNow API.
//
// The whole Express app (backend/src/app.ts) is mounted on a single catch-all
// function (api/[...path].ts). All /api/* requests hit this handler, which
// keeps the exact same routes and behaviour as the previous always-on server —
// only the hosting model changed (serverless instead of a long-running node
// process). No business logic is altered here.
import { PrismaClient } from "@prisma/client";
import { createApp } from "../backend/src/app";
import { createBrevoOtpEmailSender } from "../backend/src/lib/mailer";

// Reuse a single PrismaClient across warm invocations to avoid exhausting the
// database connection limit.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  throw new Error("Missing required environment variable: JWT_SECRET.");
}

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

const app = createApp({ prisma, jwtSecret, frontendOrigins, sendOtpEmail });

export default app;