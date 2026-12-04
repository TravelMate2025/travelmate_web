import "@testing-library/jest-dom/vitest";
import { beforeEach, vi } from "vitest";
import { InfoProvider } from "../features/account/api/info";
import { resetPartnersCache } from "../components/partnersList";

// Every page's footer shows the partners strip: no partners (and no network
// call) unless a test sets its own.
beforeEach(() => {
  resetPartnersCache();
  vi.spyOn(InfoProvider, "getPartners").mockResolvedValue([]);
});
