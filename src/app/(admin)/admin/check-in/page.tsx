import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminCheckIn } from "@/components/admin/admin-check-in";

export const instant = false;

/** The host stand: check a guest in when the bill is paid, see their points and mark offers used. */
export default function AdminCheckInPage() {
  return (
    <AdminPermissionBoundary permission="rewards.view">
      <section className="admin-events-page admin-menu-page admin-rewards-page">
        <header className="admin-events-header">
          <div>
            <p className="eyebrow">Host stand</p>
            <h1>Check-in</h1>
            <p>When the bill is paid: scan the guest&apos;s card or type their mobile, enter the bill total, and press Check in. Their points are added and any offer ready to use shows here.</p>
          </div>
        </header>
        <AdminCheckIn />
      </section>
    </AdminPermissionBoundary>
  );
}
