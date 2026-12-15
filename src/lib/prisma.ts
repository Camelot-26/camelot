import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
  prismaSchemaVersion?: string;
};

// Bump this when regenerating Prisma after a schema change; the dev global survives HMR.
const prismaSchemaVersion = "integrations-v1";

function normalizePostgresSslMode(connectionString: string) {
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get("sslmode")?.toLowerCase();

  if (
    sslMode === "prefer" ||
    sslMode === "require" ||
    sslMode === "verify-ca"
  ) {
    url.searchParams.set("sslmode", "verify-full");
  }

  return url.toString();
}

export function getPrisma() {
  const currentPrisma = globalForPrisma.prisma;
  const runtimePrisma = currentPrisma as unknown as {
    integrationCredential?: { findMany?: unknown };
    integrationProvider?: { findMany?: unknown };
  } | undefined;
  const hasIntegrationDelegates = Boolean(
    runtimePrisma?.integrationCredential?.findMany &&
    runtimePrisma.integrationProvider?.findMany,
  );
  if (
    globalForPrisma.prismaSchemaVersion === prismaSchemaVersion &&
    hasIntegrationDelegates &&
    currentPrisma?.booking &&
    currentPrisma.event &&
    currentPrisma.eventCategory &&
    currentPrisma.bookingCancellationRequest &&
    currentPrisma.menuCategory &&
    currentPrisma.menuItem &&
    currentPrisma.marketingSubscriber &&
    currentPrisma.openingListEntry &&
    currentPrisma.marketingAnnouncement &&
    currentPrisma.reservationSettings &&
    currentPrisma.venueInformation &&
    currentPrisma.notificationSettings &&
    currentPrisma.rewardCard &&
    currentPrisma.guest &&
    currentPrisma.twoFactor &&
    currentPrisma.guestVisit
  ) {
    return currentPrisma;
  }

  if (currentPrisma) {
    const stalePrisma = currentPrisma;
    delete globalForPrisma.prisma;
    delete globalForPrisma.prismaSchemaVersion;
    void stalePrisma
      .$disconnect()
      .catch((error) =>
        console.error("Could not disconnect a stale Prisma client.", error),
      );
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env and configure your PostgreSQL connection.",
    );
  }

  const adapter = new PrismaPg({
    connectionString: normalizePostgresSslMode(connectionString),
  });
  globalForPrisma.prisma = new PrismaClient({ adapter });
  globalForPrisma.prismaSchemaVersion = prismaSchemaVersion;
  return globalForPrisma.prisma;
}
