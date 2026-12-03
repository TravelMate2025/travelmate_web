import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InfoProvider, type Partner } from "../features/account/api/info";
import { PartnersStrip } from "./PartnersStrip";
import { MIN_SLIDING, resetPartnersCache } from "./partnersList";

const partner = (id: number, patch: Partial<Partner> = {}): Partner => ({
  id,
  name: `Partner ${id}`,
  logo: `https://res.cloudinary.com/demo/partners/p${id}.png`,
  description: "",
  website: `https://partner${id}.example.com`,
  category: 1,
  is_active: true,
  ...patch,
});

const show = (list: Partner[]) => {
  vi.spyOn(InfoProvider, "getPartners").mockResolvedValue(list);
  return render(<PartnersStrip />);
};

describe("partners strip", () => {
  beforeEach(() => resetPartnersCache());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows nothing while there are no partners with a logo", async () => {
    const { container } = show([partner(1, { logo: null })]);
    await Promise.resolve();
    await Promise.resolve();
    expect(container.innerHTML).toBe("");
  });

  it("a few logos stand still, each linking to the partner's website", async () => {
    show([partner(1), partner(2, { website: null })]);
    const logo = await screen.findByAltText("Partner 1");
    expect(logo.closest("a")?.getAttribute("href")).toBe("https://partner1.example.com");
    expect(screen.getByAltText("Partner 2").closest("a")).toBeNull();
    expect(document.querySelector(".tm-partners-track")).toBeNull();
    expect(screen.getByRole("link", { name: "Become a partner →" }).getAttribute("href")).toBe("/partners");
  });

  it("enough logos slide; the repeated row is hidden from screen readers", async () => {
    show(Array.from({ length: MIN_SLIDING }, (_, i) => partner(i + 1)));
    await screen.findByAltText("Partner 1");
    expect(document.querySelectorAll(".tm-partners-track > li")).toHaveLength(MIN_SLIDING * 2);
    expect(screen.getAllByRole("img")).toHaveLength(MIN_SLIDING); // copies have empty alt
    expect(document.querySelectorAll('.tm-partners-track > li[aria-hidden="true"]')).toHaveLength(MIN_SLIDING);
  });

  it("asks the server once, however many footers render", async () => {
    const spy = vi.spyOn(InfoProvider, "getPartners").mockResolvedValue([partner(1)]);
    render(<><PartnersStrip /><PartnersStrip /></>);
    await screen.findAllByAltText("Partner 1");
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
