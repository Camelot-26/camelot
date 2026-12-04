import "server-only";

export type PrivateEventBudgetOption = {
  label: string;
  value: string;
};

export function getPrivateEventBudgetOptions(): PrivateEventBudgetOption[] {
  const raw = process.env.PRIVATE_EVENT_BUDGET_OPTIONS?.trim();
  if (!raw) return [];

  let configured: unknown;
  try {
    configured = JSON.parse(raw);
  } catch {
    throw new Error(
      "PRIVATE_EVENT_BUDGET_OPTIONS must be a JSON array of approved option labels.",
    );
  }
  if (
    !Array.isArray(configured) ||
    configured.length > 20 ||
    configured.some(
      (option) =>
        typeof option !== "string" ||
        !option.trim() ||
        option.trim().length > 100,
    )
  ) {
    throw new Error(
      "PRIVATE_EVENT_BUDGET_OPTIONS must contain up to 20 non-empty labels of 100 characters or fewer.",
    );
  }

  const labels = configured.map((option: string) =>
    option
      .normalize("NFC")
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .trim(),
  );
  if (new Set(labels).size !== labels.length) {
    throw new Error("PRIVATE_EVENT_BUDGET_OPTIONS must not contain duplicates.");
  }
  return labels.map((label) => ({ label, value: label }));
}
