import { adminCan } from "@/lib/authorization";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminTasks, type TaskRow, type ChecklistRow } from "@/components/admin/admin-tasks";
import { getPrisma } from "@/lib/prisma";
import { STAFF_ROLES, syncAutoTasks, venueDateTime } from "@/lib/tasks";
import { venueToday, VENUE_TIME_ZONE } from "@/lib/tonight";

export const instant = false;

export default function AdminTasksPage() {
  return (
    <AdminPermissionBoundary permission="tasks.view">
      <TasksContent />
    </AdminPermissionBoundary>
  );
}

function when(value: Date) {
  return value.toLocaleString("en-US", { timeZone: VENUE_TIME_ZONE, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

async function TasksContent() {
  const now = new Date();
  await syncAutoTasks(now);
  const prisma = getPrisma();
  const today = venueToday(now);
  const startOfToday = venueDateTime(today.iso, "00:00");
  const endOfToday = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000);

  const [open, doneToday, templates] = await Promise.all([
    prisma.staffTask.findMany({ where: { status: "OPEN", dueAt: { lt: endOfToday } }, orderBy: { dueAt: "asc" }, take: 300 }),
    prisma.staffTask.findMany({ where: { status: { in: ["DONE", "CANCELLED"] }, completedAt: { gte: startOfToday } }, orderBy: { completedAt: "desc" }, take: 200 }),
    prisma.checklistTemplate.findMany({ orderBy: { sortOrder: "asc" }, include: { items: { orderBy: { sortOrder: "asc" } } } }),
  ]);

  const toRow = (task: (typeof open)[number]): TaskRow => ({
    id: task.id,
    title: task.title,
    details: task.details,
    kind: task.kind,
    role: task.role,
    due: when(task.dueAt),
    overdue: task.status === "OPEN" && task.dueAt < now,
    requiresPhoto: task.requiresPhoto,
    link: task.link,
    status: task.status,
    completedBy: task.completedByName,
    completedAt: task.completedAt ? when(task.completedAt) : null,
    note: task.completionNote,
    photoId: task.photoId,
  });

  const checklists: ChecklistRow[] = templates.map((template) => ({
    id: template.id,
    name: template.name,
    role: template.role,
    dueTime: template.dueTime,
    isActive: template.isActive,
    items: template.items.map((item) => ({ id: item.id, label: item.label, requiresPhoto: item.requiresPhoto })),
  }));

  return (
    <AdminTasks
      canManage={(await adminCan("tasks.manage"))[0]}
      open={open.map(toRow)}
      done={doneToday.map(toRow)}
      checklists={checklists}
      roles={[...STAFF_ROLES]}
      todayIso={today.iso}
    />
  );
}
