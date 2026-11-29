import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HolidayPromo } from "./HolidayPromo";
import { PROMO_DISMISSED_KEY, PROMO_QUIET_MS, shouldShowPromo } from "../promo";

const show = (onFindHotel = vi.fn()) => {
  render(
    <MemoryRouter>
      <HolidayPromo onFindHotel={onFindHotel} delayMs={0} />
    </MemoryRouter>,
  );
  act(() => {
    vi.runAllTimers();
  });
  return onFindHotel;
};

describe("holiday offer pop-up", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows the code to a first-time visitor", () => {
    show();
    expect(screen.getByRole("dialog", { name: "Your holiday stay just got cheaper" })).toBeTruthy();
    expect(screen.getByText("TRAVELMATE05")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Terms apply" }).getAttribute("href")).toBe("/terms-of-use");
  });

  it("closing hides it for a day", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const at = Number(window.localStorage.getItem(PROMO_DISMISSED_KEY));
    expect(shouldShowPromo(at + PROMO_QUIET_MS - 1)).toBe(false);
    expect(shouldShowPromo(at + PROMO_QUIET_MS)).toBe(true);
  });

  it("Escape closes it", () => {
    show();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.localStorage.getItem(PROMO_DISMISSED_KEY)).not.toBeNull();
  });

  it("Maybe later closes it", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Maybe later" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(window.localStorage.getItem(PROMO_DISMISSED_KEY)).not.toBeNull();
  });

  it("doesn't show again within the day", () => {
    window.localStorage.setItem(PROMO_DISMISSED_KEY, String(Date.now()));
    show();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Find my hotel closes it and goes to the search", () => {
    const onFindHotel = show();
    fireEvent.click(screen.getByRole("button", { name: "Find my hotel" }));
    expect(onFindHotel).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("copies the code", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    show();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(writeText).toHaveBeenCalledWith("TRAVELMATE05");
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
  });
});
