import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { hasAdminPermission } from "@/lib/admin-permissions";
import { filterGuests, getGuestDirectory, GUEST_FILTERS, type GuestFilter } from "@/lib/guest-directory";
import { getPrisma } from "@/lib/prisma";
import { venueToday } from "@/lib/tonight";

const cell = (value: unknown) => {
  const text = String(value ?? "");
  // Stop spreadsheet formulas being injected through guest names.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Guest list export: Owner and GM only, and every export is recorded. */
export async function GET(request: Request) {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") return new Response("Not found", { status: 404 });
  const prisma = getPrisma();
  const account = await prisma.user.findUnique({ where: { id: session.user.id }, select: { adminRoleId: true, banned: true, adminRole: { select: { permissions: true } } } });
  if (!account || account.banned || !hasAdminPermission(account.adminRole?.permissions ?? [], "guestExport.view", account.adminRoleId === null)) {
    return new Response("Not found", { status: 404 });
  }
  const url = new URL(request.url);
  const f = url.searchParams.get("f");
  const filter = (GUEST_FILTERS.some((item) => item.key === f) ? f : "all") as GuestFilter;
  const rows = filterGuests(await getGuestDirectory(), filter, url.searchParams.get("q") ?? "", venueToday().month);
  await prisma.guestExportLog.create({ data: { id: randomUUID(), userId: session.user.id, userName: session.user.name, rowCount: rows.length, filter } });
  const lines = [
    ["Name", "Email", "Mobile", "Came from", "Visits", "Special day", "Email opt-in", "Text opt-in"].map(cell).join(","),
    ...rows.map((guest) => [guest.name, guest.email, guest.phone ? `+${guest.phone}` : "", guest.sources.join("; "), guest.visits, guest.specialDay, guest.emailOptIn ? "yes" : "no", guest.smsOptIn ? "yes" : "no"].map(cell).join(",")),
  ];
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="camelot-guests-${venueToday().iso}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
