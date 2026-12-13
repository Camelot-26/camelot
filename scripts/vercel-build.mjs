// Vercel build: generate the Prisma client, apply database migrations on production
// deploys only (previews never change the database), then build the site.
import { execSync } from "node:child_process";

const run = (command) => execSync(command, { stdio: "inherit" });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

run("npx prisma generate --config prisma7.config.ts");
if (process.env.VERCEL_ENV === "production") {
  console.log("Production deploy: applying database migrations.");
  // Neon's pooled connection sometimes times out waiting for Prisma's migration lock. Try again a few times.
  for (let attempt = 1; ; attempt += 1) {
    try {
      run("npx prisma migrate deploy --config prisma7.config.ts");
      break;
    } catch (error) {
      if (attempt === 3) throw error;
      console.log(`Migration attempt ${attempt} failed, trying again in ${attempt * 15} seconds.`);
      await wait(attempt * 15_000);
    }
  }
} else {
  console.log(`Skipping migrations for ${process.env.VERCEL_ENV ?? "local"} build.`);
}
run("npx next build");
