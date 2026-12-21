// Flutterwave's result on the way back to /flights/payment-return. After its
// checkout it adds ?status=successful|cancelled|failed; after the bank's check
// on a saved-card payment it adds ?response={…JSON with status…} instead.
type FlutterwaveResponse = { status?: string; redirectUrl?: string };

const responseOf = (params: URLSearchParams): FlutterwaveResponse | null => {
  try {
    return JSON.parse(params.get("response") ?? "null") as FlutterwaveResponse | null;
  } catch {
    return null;
  }
};

export const returnedStatus = (params: URLSearchParams): string | null => {
  const status = params.get("status") ?? responseOf(params)?.status;
  return status ? status.toLowerCase() : null;
};

/** Our booking id. After the bank's check Flutterwave drops our ?bookingId=… from
 *  the address and keeps it only inside its response, as redirectUrl. */
export const returnedBookingId = (params: URLSearchParams): string | null => {
  const direct = params.get("bookingId");
  if (direct) return direct;
  const redirect = responseOf(params)?.redirectUrl;
  if (!redirect) return null;
  try {
    return new URL(redirect).searchParams.get("bookingId");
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
