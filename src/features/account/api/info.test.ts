import { beforeEach, describe, expect, it, vi } from "vitest";

import api from "../../../api/services/api";
import { InfoProvider } from "./info";

const partner = { id: 2, name: "Partner", logo: "https://x/p.png", description: "", website: null, category: 1, is_active: true };

describe("InfoProvider.getPartners", () => {
  beforeEach(() => {
    // src/test/setup.ts stubs getPartners for every other test; use the real one here
    vi.mocked(InfoProvider.getPartners).mockRestore();
    vi.spyOn(api, "get");
  });

  it("returns the list from the server's page ({count, results})", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { count: 1, next: null, previous: null, results: [partner] } } as never);
    await expect(InfoProvider.getPartners()).resolves.toEqual([partner]);
    expect(api.get).toHaveBeenCalledWith("/partners/", { params: {} });
  });

  it("passes the category and still accepts a plain list", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [partner] } as never);
    await expect(InfoProvider.getPartners("stay")).resolves.toEqual([partner]);
    expect(api.get).toHaveBeenCalledWith("/partners/", { params: { category: "stay" } });
  });

  it("anything else is an empty list", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { detail: "odd" } } as never);
    await expect(InfoProvider.getPartners()).resolves.toEqual([]);
  });
});
