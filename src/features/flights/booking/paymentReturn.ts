// Flutterwave's result on the way back to /flights/payment-return. After its
// checkout it adds ?status=successful|cancelled|failed; after the bank's check
// on a saved-card payment it adds ?response={…JSON with status…} instead.
export const returnedStatus = (params: URLSearchParams): string | null => {
  const status = params.get("status");
  if (status) return status.toLowerCase();
  try {
    const response = JSON.parse(params.get("response") ?? "null") as { status?: string } | null;
    return response?.status ? response.status.toLowerCase() : null;
  } catch {
    return null;
  }
};

/** Flutterwave said plainly that nothing was paid. */
export const returnedUnpaid = (status: string | null) => status === "cancelled" || status === "failed";

export const PAID_STATUSES = ["PAID", "TICKETING", "TICKETED"];

/** How often, and how many times, to ask the server before saying the payment didn't go through. */
export const RECHECK_EVERY_MS = 3000;
export const RECHECKS = 4;
