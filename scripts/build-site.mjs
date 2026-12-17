// Assembles the deployed site: landing/* at the root + the SPA under /app/.
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync } from "node:fs";

execSync("npm ci", { cwd: "app", stdio: "inherit" });
execSync("npm run build", { cwd: "app", stdio: "inherit" });

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
cpSync("landing", "dist", { recursive: true });
cpSync("app/dist", "dist/app", { recursive: true });
console.log("Site assembled in dist/");

// Bring the database up to date and add the demo data. A failure here is logged
// but does not block the deploy; check /api/health to see the database state.
for (const command of [
  "npx prisma migrate deploy --schema backend/prisma/schema.prisma",
  "npx --yes tsx@4.19.2 backend/prisma/seedDemo.ts",
]) {
  try {
    execSync(command, { stdio: "inherit", timeout: 120_000 });
  } catch {
    console.error(`Database step failed (see output above): ${command}`);
  }
}
