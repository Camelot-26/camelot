import Link from "next/link";
import { getPrisma } from "@/lib/prisma";

type Params = Promise<Record<string, string | string[] | undefined>>;
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export async function ExternalBookingsList({ searchParams, providerCode }: { searchParams: Params; providerCode?: string }) {
  const params = await searchParams;
  const pageValue = Number(first(params.page) ?? 1);
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1;
  const pageSize = 25;
  const query = (first(params.q) ?? "").trim().slice(0, 100);
  const status = first(params.status);
  const integrationId = first(params.integration);
  const prisma = getPrisma();
  const where = {
    ...(status && ["PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED", "NO_SHOW", "UNKNOWN"].includes(status) ? { status: status as never } : {}),
    ...(integrationId ? { integrationCredentialId: integrationId } : {}),
    ...(providerCode ? { integrationCredential: { provider: { code: providerCode } } } : {}),
    ...(query ? { OR: [
      { providerReservationId: { contains: query, mode: "insensitive" as const } },
      { providerReference: { contains: query, mode: "insensitive" as const } },
      { guestName: { contains: query, mode: "insensitive" as const } },
    ] } : {}),
  };
  const [rows, total, configurations] = await Promise.all([
    prisma.externalReservation.findMany({ where, include: { integrationCredential: { include: { provider: true } } }, orderBy: { reservationAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.externalReservation.count({ where }),
    prisma.integrationCredential.findMany({ where: providerCode ? { provider: { code: providerCode } } : {}, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const base = providerCode === "SEVENROOMS" ? "/admin/integrations/bookings/sevenrooms" : providerCode === "OTHER" ? "/admin/integrations/bookings/other" : "/admin/integrations/bookings";
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const link = (targetPage: number) => {
    const queryString = new URLSearchParams({ ...(query ? { q: query } : {}), ...(status ? { status } : {}), ...(integrationId ? { integration: integrationId } : {}), page: String(targetPage) });
    return `${base}?${queryString}`;
  };
  return <section className="admin-integrations-page"><header className="admin-integrations-header"><div><p className="eyebrow">Third-party providers</p><h1>{providerCode === "SEVENROOMS" ? "SevenRooms Bookings" : providerCode === "OTHER" ? "Other Provider Bookings" : "All External Bookings"}</h1><p>External reservations are managed independently from Camelot bookings.</p></div></header>
    <nav aria-label="External booking providers" className="admin-section-tabs"><Link aria-current={!providerCode ? "page" : undefined} className={!providerCode ? "is-active" : undefined} href="/admin/integrations/bookings">All providers</Link><Link aria-current={providerCode === "SEVENROOMS" ? "page" : undefined} className={providerCode === "SEVENROOMS" ? "is-active" : undefined} href="/admin/integrations/bookings/sevenrooms">SevenRooms</Link><Link aria-current={providerCode === "OTHER" ? "page" : undefined} className={providerCode === "OTHER" ? "is-active" : undefined} href="/admin/integrations/bookings/other">Other providers</Link></nav>
    <section className="admin-integrations-panel"><form className="admin-bookings-filters" method="get"><input aria-label="Search external reservations" defaultValue={query} name="q" placeholder="Reference or guest name"/><select aria-label="Filter by status" defaultValue={status ?? ""} name="status"><option value="">All statuses</option>{["PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED", "NO_SHOW", "UNKNOWN"].map((value) => <option key={value}>{value}</option>)}</select><select aria-label="Filter by integration" defaultValue={integrationId ?? ""} name="integration"><option value="">All integrations</option>{configurations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button className="button button-dark">Search</button><span>{total} reservations</span></form>
    <div className="admin-directory-table-wrap"><table className="admin-directory-table"><thead><tr><th>Reservation</th><th>Provider</th><th>Guest</th><th>Date and time</th><th>Party</th><th>Status</th><th>Provider reference</th></tr></thead><tbody>
      {rows.map((item) => <tr key={item.id}><td><Link href={`/admin/integrations/bookings/${item.id}`}>{item.providerReservationId}</Link></td><td>{item.integrationCredential.provider.name} · {item.integrationCredential.name}</td><td>{item.guestName ?? "—"}</td><td>{item.reservationAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td><td>{item.partySize}</td><td>{item.status}</td><td>{item.providerReference ?? "—"}</td></tr>)}
      {!rows.length && <tr><td colSpan={7}>No external reservations found.</td></tr>}
    </tbody></table></div>
    <footer className="admin-directory-page-navigation"><span>Page {page} of {pageCount}</span><div><Link aria-disabled={page <= 1} className="button button-light" href={link(Math.max(1, page - 1))}>Previous</Link><Link aria-disabled={page * pageSize >= total} className="button button-light" href={link(page + 1)}>Next</Link></div></footer></section>
  </section>;
}
