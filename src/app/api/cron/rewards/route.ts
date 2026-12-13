import { runDailyRewards } from "@/lib/loyalty";

/**
 * Nightly Camelot Rewards run (Vercel Cron, see vercel.json): expires old points,
 * renews or drops levels, and gives birthday, anniversary, "we miss you",
 * Pendragon quarterly and Champion surprise offers. Only Vercel Cron can call it.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Not found", { status: 404 });
  }
  const result = await runDailyRewards();
  return Response.json({ ok: true, ...result });
}
