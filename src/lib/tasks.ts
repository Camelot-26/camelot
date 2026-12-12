import "server-only";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/lib/prisma";
import { venueToday, VENUE_TIME_ZONE } from "@/lib/tonight";
import { normalizePhone } from "@/lib/rewards";

export const STAFF_ROLES = ["GM", "Manager", "Host", "Server / Bar", "Kitchen", "Events", "Marketing"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

/** Converts a venue-local date (YYYY-MM-DD) and time (HH:MM) to a UTC Date. */
export function venueDateTime(isoDate: string, time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const guess = new Date(`${isoDate}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00Z`);
  // Find the venue's UTC offset at that moment and correct for it.
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: VENUE_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(guess);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asLocal = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"));
  return new Date(guess.getTime() - (asLocal - guess.getTime()));
}

const TWO_HOURS = 2 * 60 * 60 * 1000;

/**
 * Creates the tasks the system owns. Safe to run any number of times:
 * each task has a unique source key, so nothing is created twice.
 */
export async function syncAutoTasks(now = new Date()) {
  const prisma = getPrisma();
  const today = venueToday(now);
  const todayDate = new Date(`${today.iso}T00:00:00.000Z`);

  const [newEnquiries, dueFollowUps, bookings, templates] = await Promise.all([
    prisma.enquiry.findMany({
      where: { deletedAt: null, status: "NEW" },
      select: { id: true, enquiryNumber: true, customerName: true, subject: true, enquiryType: true, createdAt: true },
      take: 200,
    }),
    prisma.enquiry.findMany({
      where: {
        deletedAt: null,
        nextFollowUpAt: { lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) },
        status: { notIn: ["CONVERTED", "CLOSED", "LOST"] },
      },
      select: { id: true, enquiryNumber: true, customerName: true, subject: true, nextFollowUpAt: true },
      take: 200,
    }),
    prisma.booking.findMany({
      where: { bookingDate: todayDate, deletedAt: null, status: { in: ["PENDING", "CONFIRMED"] } },
      select: { id: true, bookingNumber: true, bookingTime: true, adults: true, children: true, customer: { select: { name: true, phone: true } } },
    }),
    prisma.checklistTemplate.findMany({ where: { isActive: true }, include: { items: { orderBy: { sortOrder: "asc" } } } }),
  ]);

  const phones = bookings.map((booking) => normalizePhone(booking.customer.phone ?? "")).filter((phone): phone is string => Boolean(phone));
  const regulars = new Set(
    (await prisma.guest.findMany({ where: { phone: { in: phones }, visitCount: { gt: 0 } }, select: { phone: true } })).map((guest) => guest.phone),
  );

  type NewTask = { title: string; details?: string; kind: string; role: StaffRole; dueAt: Date; sourceKey: string; link?: string; requiresPhoto?: boolean };
  const wanted: NewTask[] = [];

  for (const enquiry of newEnquiries) {
    wanted.push({
      title: `Reply to ${enquiry.customerName}: ${enquiry.subject}`,
      details: `New ${enquiry.enquiryType.replace(/_/g, " ")} enquiry ${enquiry.enquiryNumber}. Reply within 2 hours.`,
      kind: "enquiry-reply",
      role: enquiry.enquiryType === "private_event" ? "Events" : "Manager",
      dueAt: new Date(enquiry.createdAt.getTime() + TWO_HOURS),
      sourceKey: `enquiry-reply:${enquiry.id}`,
      link: "/admin/enquiries",
    });
  }
  for (const enquiry of dueFollowUps) {
    if (!enquiry.nextFollowUpAt) continue;
    wanted.push({
      title: `Follow up with ${enquiry.customerName}: ${enquiry.subject}`,
      details: `Enquiry ${enquiry.enquiryNumber}.`,
      kind: "enquiry-follow-up",
      role: "Events",
      dueAt: enquiry.nextFollowUpAt,
      sourceKey: `enquiry-follow-up:${enquiry.id}:${enquiry.nextFollowUpAt.toISOString()}`,
      link: "/admin/enquiries",
    });
  }
  for (const booking of bookings) {
    const phone = normalizePhone(booking.customer.phone ?? "");
    if (phone && regulars.has(phone)) continue;
    wanted.push({
      title: `Visit first-time table: ${booking.customer.name} at ${booking.bookingTime}`,
      details: `Party of ${booking.adults + booking.children}. Introduce yourself and give the 1st visit gift card at the end of the meal.`,
      kind: "first-visit",
      role: "Manager",
      dueAt: venueDateTime(today.iso, booking.bookingTime),
      sourceKey: `first-visit:${booking.id}`,
      link: "/admin/rewards",
    });
  }
  for (const template of templates) {
    for (const item of template.items) {
      wanted.push({
        title: `${template.name}: ${item.label}`,
        kind: "checklist",
        role: isStaffRole(template.role) ? template.role : "Manager",
        dueAt: venueDateTime(today.iso, template.dueTime),
        sourceKey: `checklist:${item.id}:${today.iso}`,
        requiresPhoto: item.requiresPhoto,
      });
    }
  }

  if (!wanted.length) return 0;
  const result = await prisma.staffTask.createMany({
    data: wanted.map((task) => ({ id: randomUUID(), requiresPhoto: false, ...task })),
    skipDuplicates: true,
  });
  return result.count;
}

/** Open tasks whose due time has passed. */
export async function countOverdueTasks(now = new Date()) {
  return getPrisma().staffTask.count({ where: { status: "OPEN", dueAt: { lt: now } } });
}
