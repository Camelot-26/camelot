export type ProviderOperation = "testConnection" | "listVenues" | "listReservations" | "createReservation" | "updateReservation" | "cancelReservation";

/** Provider operations are opt-in only when backed by authorized provider documentation. */
export type IntegrationAdapter = {
  providerCode: string;
  supportedOperations: readonly ProviderOperation[];
  testConnection?: (credentialId: string) => Promise<void>;
};

export const sevenRoomsAdapter: IntegrationAdapter = {
  providerCode: "SEVENROOMS",
  // No authorized SevenRooms API specification or permissions are present in this repository.
  // Keep provider calls disabled instead of guessing endpoints or authentication formats.
  supportedOperations: [],
};

export const integrationAdapters: Record<string, IntegrationAdapter> = {
  SEVENROOMS: sevenRoomsAdapter,
};
