// Vercel build: generate the Prisma client, apply database migrations on production
// deploys only (previews never change the database), then build the site.
import { execSync } from "node:child_process";

const run = (command) => execSync(command, { stdio: "inherit" });

run("npx prisma generate --config prisma7.config.ts");
if (process.env.VERCEL_ENV === "production") {
  console.log("Production deploy: applying database migrations.");
  run("npx prisma migrate deploy --config prisma7.config.ts");
} else {
  console.log(`Skipping migrations for ${process.env.VERCEL_ENV ?? "local"} build.`);
}
run("npx next build");
