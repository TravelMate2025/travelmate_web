import { InfoProvider, type Partner } from "../features/account/api/info";

/** Below this many logos the strip stands still (a sliding row of two looks empty). */
export const MIN_SLIDING = 5;

// One request per visit: the strip sits above every page's footer.
let cached: Promise<Partner[]> | null = null;

/** Active partners from the dashboard (CMS → Legal → Partners), fetched once. */
export const loadPartners = (): Promise<Partner[]> => {
  cached ??= InfoProvider.getPartners().catch(() => {
    cached = null; // try again on the next page
    return [];
  });
  return cached;
};

/** Tests only: forget the cached list. */
export const resetPartnersCache = () => {
  cached = null;
};
