/**
 * The holiday offer shown as a pop-up on the hotels page. The code is applied
 * by the hotel partner at their checkout (set up on their side), so this only
 * advertises it. To end the offer, set `active` to false and release.
 * (Later: managed from the backend.)
 */
export const HOLIDAY_PROMO = {
  active: true,
  code: "TRAVELMATE05",
  percent: 5,
} as const;

/** Where the last time the pop-up was closed is kept (per browser). */
export const PROMO_DISMISSED_KEY = "tm_holiday_promo_dismissed_at";

/** After it's closed, it stays away this long. */
export const PROMO_QUIET_MS = 24 * 60 * 60 * 1000;

const readDismissedAt = (): number | null => {
  try {
    const raw = window.localStorage.getItem(PROMO_DISMISSED_KEY);
    const at = raw ? Number(raw) : NaN;
    return Number.isFinite(at) ? at : null;
  } catch {
    return null;
  }
};

/** Show it unless the offer is off or it was closed less than a day ago. */
export const shouldShowPromo = (now: number = Date.now()): boolean => {
  if (!HOLIDAY_PROMO.active) return false;
  const at = readDismissedAt();
  return at === null || now - at >= PROMO_QUIET_MS || at > now;
};

/** Remember that it was closed (storage may be unavailable: then it can show again next visit). */
export const rememberPromoDismissed = (now: number = Date.now()): void => {
  try {
    window.localStorage.setItem(PROMO_DISMISSED_KEY, String(now));
  } catch {
    // private mode or blocked storage
  }
};
