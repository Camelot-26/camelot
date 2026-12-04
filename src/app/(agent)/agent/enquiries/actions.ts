"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { EnquiryStatus, Prisma } from "@/generated/prisma/client";
import { getActiveAgentEnquiryUser } from "@/lib/agent-enquiries";
import {
  agentEnquiryStatuses,
  type EnquiryStatusValue,
} from "@/lib/enquiry-constants";
import { parseCustomerEventRequest } from "@/lib/customer-event-requests";
import { privateEventRequestKind } from "@/lib/private-event-constants";
import { sendPrivateEventEmail } from "@/lib/private-event-notifications";
import { getPrisma } from "@/lib/prisma";

type AgentEnquiryActionResult =
  | { success: true; customerEmailSent?: boolean }
  | { success: false; message: string };

function isRequestError(error: unknown, code: string) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

function cleanMessage(value: string) {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export async function updateAssignedEnquiry(
  enquiryIdValue: unknown,
  statusValue: unknown,
  responseValue: unknown,
  internalNoteValue: unknown,
): Promise<AgentEnquiryActionResult> {
  const agent = await getActiveAgentEnquiryUser();
  if (!agent) {
    return { success: false, message: "Your Agent session is no longer active." };
  }
  if (
    typeof enquiryIdValue !== "string" ||
    !enquiryIdValue ||
    enquiryIdValue.length > 128 ||
    typeof statusValue !== "string" ||
    (responseValue !== undefined && typeof responseValue !== "string") ||
    (internalNoteValue !== undefined &&
      typeof internalNoteValue !== "string")
  ) {
    return { success: false, message: "Enter a valid enquiry update." };
  }
  const status = agentEnquiryStatuses.find((value) => value === statusValue);
  if (!status) {
    return { success: false, message: "Select a valid enquiry status." };
  }
  const response =
    typeof responseValue === "string" ? cleanMessage(responseValue) : "";
  const internalNote =
    typeof internalNoteValue === "string"
      ? cleanMessage(internalNoteValue)
      : "";
  if (response.length > 10000) {
    return {
      success: false,
      message: "Responses must be 10,000 characters or fewer.",
    };
  }
  if (internalNote.length > 4000) {
    return {
      success: false,
      message: "Internal notes must be 4,000 characters or fewer.",
    };
  }
  try {
    const outcome = await getPrisma().$transaction(
      async (transaction) => {
        const enquiry = await transaction.enquiry.findFirst({
          where: {
            id: enquiryIdValue,
            assignedAgentId: agent.id,
            deletedAt: null,
          },
          select: {
            status: true,
            description: true,
            customerEmail: true,
            enquiryNumber: true,
            internalNotes: true,
          },
        });
        if (!enquiry) return "NOT_ASSIGNED" as const;
        if (enquiry.status === EnquiryStatus.CONVERTED) {
          return "CONVERTED" as const;
        }
        if (
          enquiry.status === status &&
          !response &&
          enquiry.internalNotes === (internalNote || null)
        ) {
          return "NO_CHANGE" as const;
        }

        const updated = await transaction.enquiry.updateMany({
          where: {
            id: enquiryIdValue,
            assignedAgentId: agent.id,
            deletedAt: null,
          },
          data: {
            status,
            internalNotes: internalNote || null,
            updatedAt: new Date(),
          },
        });
        if (updated.count !== 1) return "NOT_ASSIGNED" as const;

        if (enquiry.status !== status) {
          await transaction.enquiryStatusHistory.create({
            data: {
              id: randomUUID(),
              enquiryId: enquiryIdValue,
              previousStatus: enquiry.status,
              newStatus: status as EnquiryStatusValue,
              changedById: agent.id,
            },
          });
          await transaction.enquiryActivity.create({
            data: {
              id: randomUUID(),
              enquiryId: enquiryIdValue,
              activityType: "STATUS_CHANGED",
              description: `Agent updated the enquiry status to ${status.toLowerCase().replaceAll("_", " ")}.`,
              createdById: agent.id,
            },
          });
        }

        if (response) {
          await transaction.enquiryActivity.create({
            data: {
              id: randomUUID(),
              enquiryId: enquiryIdValue,
              activityType: "ADMIN_RESPONSE",
              description: response,
              createdById: agent.id,
            },
          });
        }
        if (enquiry.internalNotes !== (internalNote || null)) {
          await transaction.enquiryActivity.create({
            data: {
              id: randomUUID(),
              enquiryId: enquiryIdValue,
              activityType: "INTERNAL_NOTE",
              description: internalNote
                ? `Internal note updated: ${internalNote}`
                : "Internal notes were cleared.",
              createdById: agent.id,
            },
          });
        }

        if (response && parseCustomerEventRequest(enquiry.description)) {
          const events = await transaction.event.findMany({
            where: { enquiryId: enquiryIdValue, deletedAt: null },
            select: { id: true },
          });
          await Promise.all(
            events.map((event) =>
              transaction.eventActivity.create({
                data: {
                  id: randomUUID(),
                  eventId: event.id,
                  activityType: "ADMIN_RESPONSE",
                  description: response,
                  createdById: agent.id,
                },
              }),
            ),
          );
        }
        return {
          state: "UPDATED" as const,
          customerEmail: enquiry.customerEmail,
          enquiryNumber: enquiry.enquiryNumber,
          isPrivateEventRequest:
            parseCustomerEventRequest(enquiry.description)?.requestKind ===
            privateEventRequestKind,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (outcome === "NOT_ASSIGNED") {
      return {
        success: false,
        message: "This enquiry is not assigned to you or is no longer available.",
      };
    }
    if (outcome === "CONVERTED") {
      return {
        success: false,
        message: "A converted enquiry can no longer be updated.",
      };
    }
    if (outcome === "NO_CHANGE") {
      return {
        success: false,
        message: "Choose a new status or enter a response before saving.",
      };
    }

    const customerEmailSent =
      typeof outcome !== "string" &&
      outcome.isPrivateEventRequest &&
      response &&
      outcome.customerEmail
        ? await sendPrivateEventEmail(
            outcome.customerEmail,
            `Update to private event enquiry ${outcome.enquiryNumber}`,
            [
              `Hello,`,
              "",
              `The Camelot team has responded to private event enquiry ${outcome.enquiryNumber}.`,
              "",
              response,
              "",
              "This enquiry is not a confirmed event or booking.",
              "Camelot Dining Entertainment",
            ].join("\n"),
          )
        : false;
    revalidatePath("/agent/enquiries");
    revalidatePath("/admin/enquiries");
    revalidatePath("/customer/enquiries");
    revalidatePath(`/customer/enquiries/${enquiryIdValue}`);
    revalidatePath("/customer/events");
    revalidatePath(`/customer/events/${enquiryIdValue}`);
    return { success: true, customerEmailSent };
  } catch (error) {
    if (isRequestError(error, "P2034")) {
      return {
        success: false,
        message: "This enquiry changed at the same time. Refresh and try again.",
      };
    }
    throw error;
  }
}
